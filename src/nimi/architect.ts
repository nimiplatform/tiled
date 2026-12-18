import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import {
  addObject,
  clampMapDimension,
  createBlankMap,
  normalizeObjectKind,
  paintTile,
  rebuildCollisionLayer,
  rectFillTiles,
  type MapObjectKind,
  type TiledMap,
} from '@/core/tilemap';
import {
  getTileByGid,
  isTilesetId,
  resolveTileGidByKey,
  type TilesetId,
} from '@/core/tilesets';
import {
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  requireNimiRuntime,
  type NimiRequireRuntimeBlockedResult,
  type RequireRuntimeFn,
} from './runtime';

export const LEVEL_ARCHITECT_SLOT_ID = 'level_architect';
export const LEVEL_ARCHITECT_MAX_TOKENS = 2800;

export const SAMPLE_ARCHITECT_PROMPT =
  'Design a 20×14 riverside RPG camp map with a winding dirt road, wooden bridge across a river, stone watchtower, treasure chest, and 3 NPC/spawn objects';

export type AiLevelFeature =
  | {
      readonly kind: 'river' | 'lava_chasm';
      readonly axis: 'vertical' | 'horizontal';
      readonly position: number;
      readonly width?: number;
      readonly meander?: number;
      readonly bridgeAt?: number;
    }
  | {
      readonly kind: 'road' | 'path';
      readonly from: readonly [number, number];
      readonly to: readonly [number, number];
      readonly width?: number;
      readonly tile?: string;
    }
  | {
      readonly kind: 'clearing' | 'rect' | 'room';
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly tile?: string;
      readonly wallTile?: string;
      readonly doorSide?: 'north' | 'south' | 'east' | 'west';
    }
  | {
      readonly kind: 'building' | 'watchtower';
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
      readonly roofTile?: string;
      readonly wallTile?: string;
      readonly hasDoor?: boolean;
    }
  | {
      readonly kind: 'scatter';
      readonly tile: string;
      readonly count: number;
      readonly layer?: 'ground' | 'props';
      readonly zone?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
    }
  | {
      readonly kind: 'tile';
      readonly x: number;
      readonly y: number;
      readonly tile: string;
      readonly layer?: 'ground' | 'props';
    };

export interface AiLevelObjectSpec {
  readonly name: string;
  readonly type: MapObjectKind;
  readonly x: number;
  readonly y: number;
  readonly properties?: Readonly<Record<string, string>>;
}

export interface AiLevelPlan {
  readonly mapName: string;
  readonly description: string;
  readonly tileset: TilesetId;
  readonly width: number;
  readonly height: number;
  readonly baseTile?: string;
  readonly features: readonly AiLevelFeature[];
  readonly groundGrid?: readonly (readonly (string | number)[])[];
  readonly propsGrid?: readonly (readonly (string | number)[])[];
  readonly objects: readonly AiLevelObjectSpec[];
}

export type ArchitectStreamOutcome =
  | {
      readonly status: 'completed';
      readonly plan: AiLevelPlan;
      readonly compiledMap: TiledMap;
      readonly rawText: string;
    }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

/**
 * Extracts a JSON object from fenced ```json ... ``` blocks or balanced JSON braces.
 */
export function extractJsonObjectFromText(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/giu;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const candidate = match[1]?.trim();
    if (candidate && candidate.startsWith('{')) {
      return candidate;
    }
  }

  const start = trimmed.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return trimmed.slice(start, i + 1).trim();
      }
    }
  }

  const lastBrace = trimmed.lastIndexOf('}');
  if (lastBrace > start) {
    return trimmed.slice(start, lastBrace + 1).trim();
  }
  return null;
}

function parseLooseJson(jsonText: string): unknown {
  try {
    return JSON.parse(jsonText);
  } catch {
    const noTrailing = jsonText.replace(/,\s*([}\]])/gu, '$1');
    return JSON.parse(noTrailing);
  }
}

function normalizeTileset(raw: unknown): TilesetId {
  if (isTilesetId(raw)) return raw;
  if (typeof raw === 'string') {
    const low = raw.trim().toLowerCase();
    if (low.includes('dungeon') || low.includes('crypt') || low.includes('cavern') || low.includes('castle')) {
      return 'dungeon';
    }
  }
  return 'overworld';
}

function parsePointTuple(raw: unknown, fallbackX: number, fallbackY: number): readonly [number, number] {
  if (Array.isArray(raw) && raw.length >= 2) {
    const x = Number(raw[0]);
    const y = Number(raw[1]);
    return [Number.isFinite(x) ? Math.round(x) : fallbackX, Number.isFinite(y) ? Math.round(y) : fallbackY];
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const x = Number(rec.x);
    const y = Number(rec.y);
    return [Number.isFinite(x) ? Math.round(x) : fallbackX, Number.isFinite(y) ? Math.round(y) : fallbackY];
  }
  return [fallbackX, fallbackY];
}

function parseGrid(raw: unknown): readonly (readonly (string | number)[])[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const rows: (string | number)[][] = [];
  for (const row of raw) {
    if (Array.isArray(row)) {
      rows.push(
        row.map((cell) =>
          typeof cell === 'number' || typeof cell === 'string' ? cell : 0,
        ),
      );
    } else if (typeof row === 'string' && row.trim()) {
      rows.push(
        row
          .split(/[,\s]+/u)
          .map((token) => token.trim())
          .filter(Boolean),
      );
    }
  }
  return rows.length > 0 ? rows : undefined;
}

function parseFeatures(raw: unknown): readonly AiLevelFeature[] {
  if (!Array.isArray(raw)) return [];
  const features: AiLevelFeature[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const f = item as Record<string, unknown>;
    const kind = typeof f.kind === 'string'
      ? f.kind.trim().toLowerCase()
      : typeof f.type === 'string'
        ? f.type.trim().toLowerCase()
        : '';

    if (kind === 'river' || kind === 'lava_chasm' || kind === 'lava') {
      const axis = f.axis === 'horizontal' ? 'horizontal' : 'vertical';
      const pos = Number(f.position ?? f.x ?? f.y ?? 10);
      features.push({
        kind: kind === 'lava' ? 'lava_chasm' : (kind as 'river' | 'lava_chasm'),
        axis,
        position: Number.isFinite(pos) ? Math.round(pos) : 10,
        ...(typeof f.width === 'number' && Number.isFinite(f.width) ? { width: Math.max(1, Math.min(5, Math.round(f.width))) } : {}),
        ...(typeof f.meander === 'number' && Number.isFinite(f.meander) ? { meander: Math.max(0, Math.min(3, Math.round(f.meander))) } : {}),
        ...(typeof f.bridgeAt === 'number' && Number.isFinite(f.bridgeAt) ? { bridgeAt: Math.round(f.bridgeAt) } : {}),
      });
    } else if (kind === 'road' || kind === 'path') {
      features.push({
        kind,
        from: parsePointTuple(f.from, 0, 7),
        to: parsePointTuple(f.to, 19, 7),
        ...(typeof f.width === 'number' && Number.isFinite(f.width) ? { width: Math.max(1, Math.min(3, Math.round(f.width))) } : {}),
        ...(typeof f.tile === 'string' && f.tile.trim() ? { tile: f.tile.trim() } : {}),
      });
    } else if (kind === 'clearing' || kind === 'rect' || kind === 'room') {
      const x = Math.round(Number(f.x ?? 2));
      const y = Math.round(Number(f.y ?? 2));
      const w = Math.max(1, Math.round(Number(f.w ?? f.width ?? 4)));
      const h = Math.max(1, Math.round(Number(f.h ?? f.height ?? 4)));
      const doorSide =
        f.doorSide === 'north' || f.doorSide === 'south' || f.doorSide === 'east' || f.doorSide === 'west'
          ? f.doorSide
          : undefined;
      features.push({
        kind,
        x: Number.isFinite(x) ? x : 2,
        y: Number.isFinite(y) ? y : 2,
        w: Number.isFinite(w) ? w : 4,
        h: Number.isFinite(h) ? h : 4,
        ...(typeof f.tile === 'string' && f.tile.trim() ? { tile: f.tile.trim() } : {}),
        ...(typeof f.wallTile === 'string' && f.wallTile.trim() ? { wallTile: f.wallTile.trim() } : {}),
        ...(doorSide ? { doorSide } : {}),
      });
    } else if (kind === 'building' || kind === 'watchtower' || kind === 'tower' || kind === 'house') {
      const x = Math.round(Number(f.x ?? 14));
      const y = Math.round(Number(f.y ?? 2));
      const w = Math.max(2, Math.round(Number(f.w ?? f.width ?? 3)));
      const h = Math.max(2, Math.round(Number(f.h ?? f.height ?? 3)));
      features.push({
        kind: kind === 'watchtower' || kind === 'tower' ? 'watchtower' : 'building',
        x: Number.isFinite(x) ? x : 14,
        y: Number.isFinite(y) ? y : 2,
        w: Number.isFinite(w) ? w : 3,
        h: Number.isFinite(h) ? h : 3,
        ...(typeof f.roofTile === 'string' && f.roofTile.trim() ? { roofTile: f.roofTile.trim() } : {}),
        ...(typeof f.wallTile === 'string' && f.wallTile.trim() ? { wallTile: f.wallTile.trim() } : {}),
        hasDoor: f.hasDoor !== false,
      });
    } else if (kind === 'scatter') {
      const tile = typeof f.tile === 'string' && f.tile.trim() ? f.tile.trim() : 'tree';
      const count = Math.max(1, Math.min(40, Math.round(Number(f.count ?? 8))));
      const zoneRaw = f.zone && typeof f.zone === 'object' && !Array.isArray(f.zone)
        ? (f.zone as Record<string, unknown>)
        : null;
      features.push({
        kind: 'scatter',
        tile,
        count: Number.isFinite(count) ? count : 8,
        ...(f.layer === 'ground' || f.layer === 'props' ? { layer: f.layer } : {}),
        ...(zoneRaw
          ? {
              zone: {
                x: Math.round(Number(zoneRaw.x ?? 0)) || 0,
                y: Math.round(Number(zoneRaw.y ?? 0)) || 0,
                w: Math.max(1, Math.round(Number(zoneRaw.w ?? zoneRaw.width ?? 6)) || 6),
                h: Math.max(1, Math.round(Number(zoneRaw.h ?? zoneRaw.height ?? 6)) || 6),
              },
            }
          : {}),
      });
    } else if (kind === 'tile' || kind === 'prop') {
      const tile = typeof f.tile === 'string' && f.tile.trim() ? f.tile.trim() : 'chest';
      const x = Math.round(Number(f.x ?? 0));
      const y = Math.round(Number(f.y ?? 0));
      features.push({
        kind: 'tile',
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
        tile,
        ...(f.layer === 'ground' || f.layer === 'props' ? { layer: f.layer } : {}),
      });
    }
  }

  return features;
}

function parseObjects(raw: unknown, width: number, height: number): readonly AiLevelObjectSpec[] {
  if (!Array.isArray(raw)) return [];
  const objects: AiLevelObjectSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const o = item as Record<string, unknown>;
    const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim() : 'Entity';
    const type = normalizeObjectKind(o.type ?? o.kind ?? o.role);
    const x = Math.max(0, Math.min(width - 1, Math.round(Number(o.x ?? 1)) || 0));
    const y = Math.max(0, Math.min(height - 1, Math.round(Number(o.y ?? 1)) || 0));
    const props: Record<string, string> = {};
    if (o.properties && typeof o.properties === 'object' && !Array.isArray(o.properties)) {
      for (const [k, v] of Object.entries(o.properties as Record<string, unknown>)) {
        if (k.trim() && v !== undefined && v !== null) {
          props[k.trim()] = String(v);
        }
      }
    }
    if (typeof o.dialogue === 'string' && o.dialogue.trim() && !props.dialogue) {
      props.dialogue = o.dialogue.trim();
    }
    if (typeof o.loot === 'string' && o.loot.trim() && !props.loot) {
      props.loot = o.loot.trim();
    }
    objects.push({
      name,
      type,
      x,
      y,
      ...(Object.keys(props).length > 0 ? { properties: props } : {}),
    });
  }
  return objects;
}

/**
 * Validates and normalizes AI Level Architect JSON into a clean `AiLevelPlan`.
 */
export function parseAiLevelPlan(
  rawText: string,
):
  | { readonly ok: true; readonly plan: AiLevelPlan }
  | { readonly ok: false; readonly error: string } {
  const jsonText = extractJsonObjectFromText(rawText);
  if (!jsonText) {
    return {
      ok: false,
      error: 'Could not find a structured JSON level plan in the AI response. Please retry.',
    };
  }

  let parsed: unknown;
  try {
    parsed = parseLooseJson(jsonText);
  } catch {
    return {
      ok: false,
      error: 'The AI level plan contained malformed JSON. Please retry to generate a clean map.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Unexpected level format: expected a JSON object.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const mapName =
    typeof obj.mapName === 'string' && obj.mapName.trim()
      ? obj.mapName.trim()
      : typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim()
        : '';

  if (!mapName) {
    return {
      ok: false,
      error: 'The AI level response was missing `mapName`.',
    };
  }

  const tileset = normalizeTileset(obj.tileset ?? obj.tilesetId);
  const width = clampMapDimension(Number(obj.width ?? 20), 8, 40);
  const height = clampMapDimension(Number(obj.height ?? 14), 8, 32);
  const description =
    typeof obj.description === 'string' ? obj.description.trim() : '';
  const baseTile =
    typeof obj.baseTile === 'string' && obj.baseTile.trim() ? obj.baseTile.trim() : undefined;

  const features = parseFeatures(obj.features ?? obj.regions);
  const groundGrid = parseGrid(obj.groundGrid);
  const propsGrid = parseGrid(obj.propsGrid);
  const objects = parseObjects(obj.objects, width, height);

  if (features.length === 0 && !groundGrid && objects.length === 0) {
    return {
      ok: false,
      error: 'The AI level response did not contain any terrain features, tile grids, or objects.',
    };
  }

  return {
    ok: true,
    plan: {
      mapName,
      description,
      tileset,
      width,
      height,
      ...(baseTile ? { baseTile } : {}),
      features,
      ...(groundGrid ? { groundGrid } : {}),
      ...(propsGrid ? { propsGrid } : {}),
      objects,
    },
  };
}

function deterministicHash(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/**
 * Deterministically compiles an `AiLevelPlan` (high-level semantic features and/or
 * explicit tile grids) onto a crisp, playable 4-layer `TiledMap`.
 */
export function compileAiLevelPlan(plan: AiLevelPlan): TiledMap {
  const defaultBaseKey = plan.tileset === 'dungeon' ? 'brick_wall' : 'grass';
  const baseGid =
    (plan.baseTile ? resolveTileGidByKey(plan.tileset, plan.baseTile) : 0) ||
    resolveTileGidByKey(plan.tileset, defaultBaseKey) ||
    1;

  let map = createBlankMap({
    name: plan.mapName,
    description: plan.description,
    tilesetId: plan.tileset,
    width: plan.width,
    height: plan.height,
    fillBaseGid: baseGid,
  });

  const groundId = 1;
  const propsId = 2;
  const objectsId = 4;

  // 1. Apply explicit 2D groundGrid if provided
  if (plan.groundGrid) {
    for (let y = 0; y < Math.min(map.height, plan.groundGrid.length); y += 1) {
      const row = plan.groundGrid[y]!;
      for (let x = 0; x < Math.min(map.width, row.length); x += 1) {
        const gid = resolveTileGidByKey(plan.tileset, row[x]!);
        if (gid > 0) {
          map = paintTile(map, groundId, x, y, gid);
        }
      }
    }
  }

  // 2. Apply explicit 2D propsGrid if provided
  if (plan.propsGrid) {
    for (let y = 0; y < Math.min(map.height, plan.propsGrid.length); y += 1) {
      const row = plan.propsGrid[y]!;
      for (let x = 0; x < Math.min(map.width, row.length); x += 1) {
        const gid = resolveTileGidByKey(plan.tileset, row[x]!);
        if (gid > 0) {
          map = paintTile(map, propsId, x, y, gid);
        }
      }
    }
  }

  // Track water/lava cells so roads automatically lay bridges when crossing
  const liquidGid = resolveTileGidByKey(plan.tileset, plan.tileset === 'dungeon' ? 'lava' : 'water');
  const bridgeGid = resolveTileGidByKey(plan.tileset, 'bridge');

  // 3. Compile high-level semantic features deterministically
  let scatterSeed = plan.mapName.length * 131 + plan.width * 17 + plan.height * 31;

  for (const feature of plan.features) {
    if (feature.kind === 'river' || feature.kind === 'lava_chasm') {
      const tileGid =
        resolveTileGidByKey(plan.tileset, feature.kind === 'lava_chasm' ? 'lava' : 'water') ||
        liquidGid;
      const w = feature.width ?? 2;
      const meander = feature.meander ?? 1;

      if (feature.axis === 'vertical') {
        for (let y = 0; y < map.height; y += 1) {
          const drift = meander > 0 ? Math.round(Math.sin((y / map.height) * Math.PI * 2) * meander) : 0;
          const xStart = Math.max(1, Math.min(map.width - w - 1, feature.position + drift));
          map = rectFillTiles(map, groundId, xStart, y, xStart + w - 1, y, tileGid);
          if (feature.bridgeAt !== undefined && Math.abs(y - feature.bridgeAt) === 0 && bridgeGid > 0) {
            map = rectFillTiles(map, groundId, xStart, y, xStart + w - 1, y, bridgeGid);
          }
        }
      } else {
        for (let x = 0; x < map.width; x += 1) {
          const drift = meander > 0 ? Math.round(Math.sin((x / map.width) * Math.PI * 2) * meander) : 0;
          const yStart = Math.max(1, Math.min(map.height - w - 1, feature.position + drift));
          map = rectFillTiles(map, groundId, x, yStart, x, yStart + w - 1, tileGid);
          if (feature.bridgeAt !== undefined && Math.abs(x - feature.bridgeAt) === 0 && bridgeGid > 0) {
            map = rectFillTiles(map, groundId, x, yStart, x, yStart + w - 1, bridgeGid);
          }
        }
      }
    } else if (feature.kind === 'clearing' || feature.kind === 'rect' || feature.kind === 'room') {
      const floorKey = feature.tile ?? (plan.tileset === 'dungeon' ? 'slate_floor' : 'path');
      const floorGid = resolveTileGidByKey(plan.tileset, floorKey) || 1;
      const x0 = Math.max(0, Math.min(map.width - 1, feature.x));
      const y0 = Math.max(0, Math.min(map.height - 1, feature.y));
      const x1 = Math.max(x0, Math.min(map.width - 1, feature.x + feature.w - 1));
      const y1 = Math.max(y0, Math.min(map.height - 1, feature.y + feature.h - 1));

      if (feature.kind === 'room' || feature.wallTile) {
        const wallKey = feature.wallTile ?? (plan.tileset === 'dungeon' ? 'brick_wall' : 'stone_wall');
        const wallGid = resolveTileGidByKey(plan.tileset, wallKey);
        if (wallGid > 0) {
          map = rectFillTiles(map, groundId, x0, y0, x1, y1, wallGid);
        }
        if (x1 - x0 >= 2 && y1 - y0 >= 2) {
          map = rectFillTiles(map, groundId, x0 + 1, y0 + 1, x1 - 1, y1 - 1, floorGid);
        } else {
          map = rectFillTiles(map, groundId, x0, y0, x1, y1, floorGid);
        }

        if (feature.doorSide) {
          const midX = Math.floor((x0 + x1) / 2);
          const midY = Math.floor((y0 + y1) / 2);
          const doorX = feature.doorSide === 'west' ? x0 : feature.doorSide === 'east' ? x1 : midX;
          const doorY = feature.doorSide === 'north' ? y0 : feature.doorSide === 'south' ? y1 : midY;
          map = paintTile(map, groundId, doorX, doorY, floorGid);
          const doorGid = resolveTileGidByKey(plan.tileset, plan.tileset === 'dungeon' ? 'gate' : 'door');
          if (doorGid > 0) {
            map = paintTile(map, propsId, doorX, doorY, doorGid);
          }
        }
      } else {
        map = rectFillTiles(map, groundId, x0, y0, x1, y1, floorGid);
      }
    } else if (feature.kind === 'building' || feature.kind === 'watchtower') {
      const x0 = Math.max(0, Math.min(map.width - 2, feature.x));
      const y0 = Math.max(0, Math.min(map.height - 2, feature.y));
      const x1 = Math.max(x0 + 1, Math.min(map.width - 1, feature.x + feature.w - 1));
      const y1 = Math.max(y0 + 1, Math.min(map.height - 1, feature.y + feature.h - 1));

      const wallGid =
        resolveTileGidByKey(
          plan.tileset,
          feature.wallTile ?? (plan.tileset === 'dungeon' ? 'brick_wall' : 'stone_wall'),
        ) || 1;
      const roofGid =
        resolveTileGidByKey(
          plan.tileset,
          feature.roofTile ?? (plan.tileset === 'dungeon' ? 'brick_wall' : 'house_roof'),
        ) || wallGid;

      const roofRows = Math.max(1, Math.floor((y1 - y0 + 1) / 2));
      map = rectFillTiles(map, groundId, x0, y0, x1, y0 + roofRows - 1, roofGid);
      map = rectFillTiles(map, groundId, x0, y0 + roofRows, x1, y1, wallGid);

      if (feature.hasDoor !== false) {
        const doorX = Math.floor((x0 + x1) / 2);
        const doorGid = resolveTileGidByKey(plan.tileset, plan.tileset === 'dungeon' ? 'gate' : 'door');
        if (doorGid > 0) {
          map = paintTile(map, propsId, doorX, y1, doorGid);
        }
        // Clear tile directly in front of door with path/floor
        if (y1 + 1 < map.height) {
          const stepGid = resolveTileGidByKey(plan.tileset, plan.tileset === 'dungeon' ? 'slate_floor' : 'path');
          if (stepGid > 0) {
            map = paintTile(map, groundId, doorX, y1 + 1, stepGid);
          }
        }
      }
    } else if (feature.kind === 'road' || feature.kind === 'path') {
      const roadGid =
        resolveTileGidByKey(
          plan.tileset,
          feature.tile ?? (plan.tileset === 'dungeon' ? 'slate_floor' : 'path'),
        ) || 2;
      const [fx, fy] = feature.from;
      const [tx, ty] = feature.to;
      let cx = Math.max(0, Math.min(map.width - 1, fx));
      let cy = Math.max(0, Math.min(map.height - 1, fy));
      const targetX = Math.max(0, Math.min(map.width - 1, tx));
      const targetY = Math.max(0, Math.min(map.height - 1, ty));

      const paintRoadCell = (px: number, py: number) => {
        const groundLayer = map.layers[0];
        const currentGid =
          groundLayer && groundLayer.kind === 'tilelayer'
            ? groundLayer.data[py * map.width + px] ?? 0
            : 0;
        const paintGid =
          (currentGid === liquidGid || currentGid === bridgeGid) && bridgeGid > 0
            ? bridgeGid
            : roadGid;
        map = paintTile(map, groundId, px, py, paintGid);
        // Clear obstructive trees/props along the road
        map = paintTile(map, propsId, px, py, 0);
      };

      // Manhattan winding walk with gentle midpoint bend
      const midX = Math.floor((cx + targetX) / 2);
      paintRoadCell(cx, cy);
      while (cx !== midX) {
        cx += cx < midX ? 1 : -1;
        paintRoadCell(cx, cy);
      }
      while (cy !== targetY) {
        cy += cy < targetY ? 1 : -1;
        paintRoadCell(cx, cy);
      }
      while (cx !== targetX) {
        cx += cx < targetX ? 1 : -1;
        paintRoadCell(cx, cy);
      }
    } else if (feature.kind === 'tile') {
      const gid = resolveTileGidByKey(plan.tileset, feature.tile);
      if (gid > 0) {
        const tileDef = getTileByGid(plan.tileset, gid);
        const targetLayerId =
          feature.layer === 'ground'
            ? groundId
            : feature.layer === 'props'
              ? propsId
              : tileDef?.defaultLayer === 'props'
                ? propsId
                : groundId;
        map = paintTile(map, targetLayerId, feature.x, feature.y, gid);
      }
    } else if (feature.kind === 'scatter') {
      const gid = resolveTileGidByKey(plan.tileset, feature.tile);
      if (gid > 0) {
        const tileDef = getTileByGid(plan.tileset, gid);
        const targetLayerId =
          feature.layer === 'ground'
            ? groundId
            : feature.layer === 'props'
              ? propsId
              : tileDef?.defaultLayer === 'props'
                ? propsId
                : groundId;

        const zx = feature.zone ? Math.max(0, feature.zone.x) : 0;
        const zy = feature.zone ? Math.max(0, feature.zone.y) : 0;
        const zw = feature.zone ? Math.max(1, Math.min(map.width - zx, feature.zone.w)) : map.width;
        const zh = feature.zone ? Math.max(1, Math.min(map.height - zy, feature.zone.h)) : map.height;

        let placed = 0;
        let attempts = 0;
        while (placed < feature.count && attempts < feature.count * 8) {
          scatterSeed += 1;
          attempts += 1;
          const h = deterministicHash(scatterSeed);
          const px = zx + (h % zw);
          const py = zy + (Math.floor(h / 97) % zh);
          const groundLayer = map.layers[0];
          const propsLayer = map.layers[1];
          const existingGround =
            groundLayer && groundLayer.kind === 'tilelayer'
              ? groundLayer.data[py * map.width + px] ?? 0
              : 0;
          const existingProp =
            propsLayer && propsLayer.kind === 'tilelayer'
              ? propsLayer.data[py * map.width + px] ?? 0
              : 0;

          // Avoid scattering props on top of water/lava/bridges/existing props
          if (targetLayerId === propsId) {
            if (existingProp !== 0) continue;
            if (existingGround === liquidGid || existingGround === bridgeGid) continue;
          }
          map = paintTile(map, targetLayerId, px, py, gid);
          placed += 1;
        }
      }
    }
  }

  // 4. Add RPG Objects / Entities
  for (const obj of plan.objects) {
    map = addObject(map, objectsId, {
      name: obj.name,
      type: obj.type,
      x: obj.x,
      y: obj.y,
      properties: obj.properties,
    }).map;
  }

  // 5. Auto-compute accurate collision mask
  return rebuildCollisionLayer(map);
}

export function buildLevelArchitectMessages(options: {
  readonly prompt: string;
  readonly activeTilesetId: TilesetId;
  readonly existingMapNames: readonly string[];
}): readonly NimiLocalAppTextMessage[] {
  const schemaExample: AiLevelPlan = {
    mapName: 'Riverside Outpost Camp',
    description: '20x14 riverside RPG camp with winding dirt road, wooden bridge, stone watchtower, chest, and 3 NPCs.',
    tileset: 'overworld',
    width: 20,
    height: 14,
    baseTile: 'grass',
    features: [
      { kind: 'river', axis: 'vertical', position: 10, width: 2, meander: 1, bridgeAt: 7 },
      { kind: 'road', from: [0, 7], to: [19, 7] },
      { kind: 'clearing', x: 3, y: 4, w: 5, h: 4, tile: 'path' },
      { kind: 'watchtower', x: 14, y: 2, w: 3, h: 3, hasDoor: true },
      { kind: 'tile', x: 16, y: 10, tile: 'chest', layer: 'props' },
      { kind: 'tile', x: 5, y: 6, tile: 'torch', layer: 'props' },
      { kind: 'scatter', tile: 'tree', count: 14, layer: 'props' },
      { kind: 'scatter', tile: 'flowers', count: 8, layer: 'props' },
    ],
    objects: [
      { name: 'Hero Spawn', type: 'player_spawn', x: 1, y: 7, properties: { facing: 'east' } },
      { name: 'Camp Quartermaster', type: 'npc', x: 4, y: 5, properties: { dialogue: 'Rest by the fire before crossing the bridge.' } },
      { name: 'Watchtower Scout', type: 'npc', x: 15, y: 6, properties: { dialogue: 'The eastern road is clear.' } },
    ],
  };

  return [
    {
      role: 'system',
      text: [
        'You are Tiled AI Level & Map Architect, a senior 2D RPG level designer.',
        'Compile the user brief into a clean, playable structured JSON level plan.',
        'Available tilesets & tile keys:',
        '- "overworld": grass, path, water, bridge, stone_wall, tree, house_roof, door, chest, torch, flowers, cliff',
        '- "dungeon": slate_floor, brick_wall, spikes, lava, gate, key, altar, pillar, torch, chest, bridge, stairs',
        'Available feature kinds in `features[]`:',
        '- {"kind":"river"|"lava_chasm","axis":"vertical"|"horizontal","position":10,"width":2,"meander":1,"bridgeAt":7}',
        '- {"kind":"road"|"path","from":[x1,y1],"to":[x2,y2]}',
        '- {"kind":"clearing"|"rect"|"room","x":3,"y":4,"w":5,"h":4,"tile":"path","wallTile":"brick_wall","doorSide":"south"}',
        '- {"kind":"building"|"watchtower","x":14,"y":2,"w":3,"h":3,"hasDoor":true}',
        '- {"kind":"tile","x":16,"y":10,"tile":"chest","layer":"props"}',
        '- {"kind":"scatter","tile":"tree","count":14,"layer":"props"}',
        'Available object types in `objects[]`: player_spawn, npc, chest, portal, enemy, campfire, sign.',
        'Rules:',
        '- Prefer `features[]` + `objects[]` so layouts stay crisp and playable (width 12..32, height 10..24).',
        '- Output ONLY a single fenced ```json code block matching this exact schema:',
        JSON.stringify(schemaExample),
      ].join('\n'),
    },
    {
      role: 'user',
      text: [
        `Active tileset preference: ${options.activeTilesetId}`,
        `Existing maps in project: ${options.existingMapNames.join(', ') || 'None'}`,
        '',
        `Level design brief:\n${options.prompt.trim()}`,
      ].join('\n'),
    },
  ];
}

export async function generateLevelWithAi(options: {
  readonly prompt: string;
  readonly activeTilesetId: TilesetId;
  readonly existingMapNames: readonly string[];
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<ArchitectStreamOutcome> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  const runtime = await requireFn({
    feature: 'AI Level Architect',
    slotId: LEVEL_ARCHITECT_SLOT_ID,
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required', blocked: runtime };
  }

  const { scope } = runtime;
  if (scope.signal.aborted || options.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let cancelStreamFn: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void cancelStreamFn?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  options.signal?.addEventListener('abort', triggerCancel, { once: true });
  scope.signal.addEventListener('abort', triggerCancel, { once: true });

  let accumulated = '';
  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: LEVEL_ARCHITECT_SLOT_ID },
      messages: [
        ...buildLevelArchitectMessages({
          prompt: options.prompt,
          activeTilesetId: options.activeTilesetId,
          existingMapNames: options.existingMapNames,
        }),
      ],
      maxTokens: LEVEL_ARCHITECT_MAX_TOKENS,
      temperature: 0.3,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    cancelStreamFn = () => stream.cancel();

    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || options.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta' && event.text) {
        accumulated += event.text;
        options.onDelta?.(event.text, accumulated);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI level generation failed'}${hint}`,
          partialText: accumulated,
        };
      } else if (event.type === 'completed') {
        break;
      }
    }

    if (cancelled) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const parsed = parseAiLevelPlan(accumulated);
    if (!parsed.ok) {
      return {
        status: 'failed',
        message: parsed.error,
        partialText: accumulated,
      };
    }

    const compiledMap = compileAiLevelPlan(parsed.plan);
    return {
      status: 'completed',
      plan: parsed.plan,
      compiledMap,
      rawText: accumulated,
    };
  } catch (error) {
    if (cancelled || scope.signal.aborted || options.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', triggerCancel);
    scope.signal.removeEventListener('abort', triggerCancel);
  }
}
