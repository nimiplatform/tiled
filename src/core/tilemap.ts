import { getTileByGid, type TilesetId } from './tilesets';

export type EditorTool = 'stamp' | 'rect' | 'fill' | 'eraser' | 'eyedropper' | 'object';

export type TileLayerRole = 'ground' | 'props' | 'collision' | 'custom';

export type MapObjectKind =
  | 'player_spawn'
  | 'npc'
  | 'chest'
  | 'portal'
  | 'enemy'
  | 'campfire'
  | 'sign';

export interface MapObject {
  readonly id: number;
  readonly name: string;
  readonly type: MapObjectKind;
  readonly x: number;
  readonly y: number;
  readonly properties: Readonly<Record<string, string>>;
}

export interface TileLayer {
  readonly id: number;
  readonly name: string;
  readonly kind: 'tilelayer';
  readonly role: TileLayerRole;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly opacity: number;
  readonly data: readonly number[];
}

export interface ObjectLayer {
  readonly id: number;
  readonly name: string;
  readonly kind: 'objectgroup';
  readonly visible: boolean;
  readonly locked: boolean;
  readonly opacity: number;
  readonly objects: readonly MapObject[];
}

export type MapLayer = TileLayer | ObjectLayer;

export interface TiledMap {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly tilesetId: TilesetId;
  readonly width: number;
  readonly height: number;
  readonly tileSize: 16;
  readonly layers: readonly MapLayer[];
  readonly nextLayerId: number;
  readonly nextObjectId: number;
  readonly updatedAt: string;
}

export interface TiledWorkspaceState {
  readonly version: 1;
  readonly activeMapId: string;
  readonly maps: readonly TiledMap[];
}

export interface MapHistoryState {
  readonly past: readonly TiledMap[];
  readonly future: readonly TiledMap[];
}

export const MAX_HISTORY_STEPS = 30;
export const DEFAULT_TILE_SIZE = 16 as const;

export const OBJECT_KIND_LIST: readonly MapObjectKind[] = [
  'player_spawn',
  'npc',
  'chest',
  'portal',
  'enemy',
  'campfire',
  'sign',
];

export const OBJECT_KIND_META: Record<
  MapObjectKind,
  { readonly label: string; readonly badge: string; readonly color: string; readonly defaultName: string }
> = {
  player_spawn: {
    label: 'Player Spawn',
    badge: 'P',
    color: '#22c55e',
    defaultName: 'Hero Spawn',
  },
  npc: {
    label: 'NPC',
    badge: 'N',
    color: '#38bdf8',
    defaultName: 'Villager NPC',
  },
  chest: {
    label: 'Loot Chest',
    badge: '$',
    color: '#f59e0b',
    defaultName: 'Treasure Chest',
  },
  portal: {
    label: 'Portal / Exit',
    badge: 'O',
    color: '#a855f7',
    defaultName: 'Zone Portal',
  },
  enemy: {
    label: 'Enemy Spawn',
    badge: '!',
    color: '#ef4444',
    defaultName: 'Guard Patrol',
  },
  campfire: {
    label: 'Campfire',
    badge: 'F',
    color: '#fb923c',
    defaultName: 'Campfire Rest',
  },
  sign: {
    label: 'Signpost',
    badge: '?',
    color: '#e2e8f0',
    defaultName: 'Road Sign',
  },
};

export function isMapObjectKind(value: unknown): value is MapObjectKind {
  return (
    typeof value === 'string' &&
    (OBJECT_KIND_LIST as readonly string[]).includes(value)
  );
}

export function normalizeObjectKind(raw: unknown): MapObjectKind {
  if (isMapObjectKind(raw)) return raw;
  if (typeof raw === 'string') {
    const low = raw.trim().toLowerCase();
    if (low.includes('spawn') || low.includes('player') || low.includes('start') || low.includes('hero')) {
      return 'player_spawn';
    }
    if (low.includes('npc') || low.includes('merchant') || low.includes('villager') || low.includes('guard')) {
      return 'npc';
    }
    if (low.includes('chest') || low.includes('loot') || low.includes('treasure') || low.includes('key')) {
      return 'chest';
    }
    if (low.includes('portal') || low.includes('exit') || low.includes('warp') || low.includes('door') || low.includes('stair')) {
      return 'portal';
    }
    if (low.includes('enemy') || low.includes('boss') || low.includes('monster') || low.includes('mob')) {
      return 'enemy';
    }
    if (low.includes('camp') || low.includes('fire') || low.includes('brazier') || low.includes('torch')) {
      return 'campfire';
    }
    if (low.includes('sign') || low.includes('altar') || low.includes('note') || low.includes('lore')) {
      return 'sign';
    }
  }
  return 'npc';
}

export function clampMapDimension(value: number, min = 6, max = 48): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function makeMapId(prefix = 'map'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankMap(options: {
  readonly id?: string;
  readonly name: string;
  readonly description?: string;
  readonly tilesetId: TilesetId;
  readonly width: number;
  readonly height: number;
  readonly fillBaseGid?: number;
}): TiledMap {
  const width = clampMapDimension(options.width, 6, 48);
  const height = clampMapDimension(options.height, 6, 40);
  const count = width * height;
  const fillGid = options.fillBaseGid ?? 1;

  const groundData = new Array<number>(count).fill(fillGid);
  const emptyData = new Array<number>(count).fill(0);

  return {
    id: options.id ?? makeMapId('map'),
    name: options.name.trim() || 'Untitled Map',
    description: options.description?.trim() ?? '',
    tilesetId: options.tilesetId,
    width,
    height,
    tileSize: DEFAULT_TILE_SIZE,
    layers: [
      {
        id: 1,
        name: 'Ground',
        kind: 'tilelayer',
        role: 'ground',
        visible: true,
        locked: false,
        opacity: 1,
        data: groundData,
      },
      {
        id: 2,
        name: 'Props & Decor',
        kind: 'tilelayer',
        role: 'props',
        visible: true,
        locked: false,
        opacity: 1,
        data: [...emptyData],
      },
      {
        id: 3,
        name: 'Collision',
        kind: 'tilelayer',
        role: 'collision',
        visible: false,
        locked: false,
        opacity: 0.75,
        data: [...emptyData],
      },
      {
        id: 4,
        name: 'Objects/Entities',
        kind: 'objectgroup',
        visible: true,
        locked: false,
        opacity: 1,
        objects: [],
      },
    ],
    nextLayerId: 5,
    nextObjectId: 1,
    updatedAt: new Date().toISOString(),
  };
}

export function getTileAt(layer: TileLayer, width: number, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= width) return 0;
  const idx = y * width + x;
  if (idx < 0 || idx >= layer.data.length) return 0;
  return layer.data[idx] ?? 0;
}

export function getLayerById(map: TiledMap, layerId: number): MapLayer | undefined {
  return map.layers.find((layer) => layer.id === layerId);
}

export function getFirstTileLayer(map: TiledMap): TileLayer | undefined {
  return map.layers.find((layer): layer is TileLayer => layer.kind === 'tilelayer');
}

export function getFirstObjectLayer(map: TiledMap): ObjectLayer | undefined {
  return map.layers.find((layer): layer is ObjectLayer => layer.kind === 'objectgroup');
}

export function paintTile(
  map: TiledMap,
  layerId: number,
  x: number,
  y: number,
  gid: number,
): TiledMap {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return map;
  const layer = getLayerById(map, layerId);
  if (!layer || layer.kind !== 'tilelayer' || layer.locked) return map;

  const idx = y * map.width + x;
  const normalizedGid = layer.role === 'collision' ? (gid > 0 ? 1 : 0) : Math.max(0, Math.floor(gid));
  if (layer.data[idx] === normalizedGid) return map;

  const nextData = [...layer.data];
  nextData[idx] = normalizedGid;

  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((item) =>
      item.id === layerId && item.kind === 'tilelayer' ? { ...item, data: nextData } : item,
    ),
  };
}

export function paintTilesBatch(
  map: TiledMap,
  layerId: number,
  cells: readonly { readonly x: number; readonly y: number }[],
  gid: number,
): TiledMap {
  if (cells.length === 0) return map;
  const layer = getLayerById(map, layerId);
  if (!layer || layer.kind !== 'tilelayer' || layer.locked) return map;

  const normalizedGid = layer.role === 'collision' ? (gid > 0 ? 1 : 0) : Math.max(0, Math.floor(gid));
  let changed = false;
  const nextData = [...layer.data];

  for (const cell of cells) {
    if (cell.x < 0 || cell.y < 0 || cell.x >= map.width || cell.y >= map.height) continue;
    const idx = cell.y * map.width + cell.x;
    if (nextData[idx] !== normalizedGid) {
      nextData[idx] = normalizedGid;
      changed = true;
    }
  }

  if (!changed) return map;
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((item) =>
      item.id === layerId && item.kind === 'tilelayer' ? { ...item, data: nextData } : item,
    ),
  };
}

export function rectFillTiles(
  map: TiledMap,
  layerId: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  gid: number,
): TiledMap {
  const minX = Math.max(0, Math.min(x0, x1));
  const maxX = Math.min(map.width - 1, Math.max(x0, x1));
  const minY = Math.max(0, Math.min(y0, y1));
  const maxY = Math.min(map.height - 1, Math.max(y0, y1));
  if (minX > maxX || minY > maxY) return map;

  const cells: { x: number; y: number }[] = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      cells.push({ x, y });
    }
  }
  return paintTilesBatch(map, layerId, cells, gid);
}

export function floodFillTiles(
  map: TiledMap,
  layerId: number,
  startX: number,
  startY: number,
  replacementGid: number,
): TiledMap {
  if (startX < 0 || startY < 0 || startX >= map.width || startY >= map.height) return map;
  const layer = getLayerById(map, layerId);
  if (!layer || layer.kind !== 'tilelayer' || layer.locked) return map;

  const nextGid =
    layer.role === 'collision' ? (replacementGid > 0 ? 1 : 0) : Math.max(0, Math.floor(replacementGid));
  const startIdx = startY * map.width + startX;
  const targetGid = layer.data[startIdx] ?? 0;
  if (targetGid === nextGid) return map;

  const nextData = [...layer.data];
  const visited = new Uint8Array(map.width * map.height);
  const queue: number[] = [startIdx];
  visited[startIdx] = 1;

  while (queue.length > 0) {
    const idx = queue.shift()!;
    nextData[idx] = nextGid;

    const cx = idx % map.width;
    const cy = Math.floor(idx / map.width);

    const neighbors: readonly [number, number][] = [
      [cx - 1, cy],
      [cx + 1, cy],
      [cx, cy - 1],
      [cx, cy + 1],
    ];

    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      const nIdx = ny * map.width + nx;
      if (visited[nIdx] === 1) continue;
      if ((nextData[nIdx] ?? 0) === targetGid) {
        visited[nIdx] = 1;
        queue.push(nIdx);
      }
    }
  }

  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((item) =>
      item.id === layerId && item.kind === 'tilelayer' ? { ...item, data: nextData } : item,
    ),
  };
}

export function eraseTile(map: TiledMap, layerId: number, x: number, y: number): TiledMap {
  const layer = getLayerById(map, layerId);
  if (!layer || layer.locked) return map;
  if (layer.kind === 'tilelayer') {
    return paintTile(map, layerId, x, y, 0);
  }
  const existing = layer.objects.find((obj) => obj.x === x && obj.y === y);
  if (!existing) return map;
  return removeObject(map, layerId, existing.id);
}

export function pickTileAt(
  map: TiledMap,
  preferredLayerId: number,
  x: number,
  y: number,
): { readonly gid: number; readonly layerId: number } | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;

  const preferred = getLayerById(map, preferredLayerId);
  if (preferred && preferred.kind === 'tilelayer' && preferred.role !== 'collision') {
    const gid = getTileAt(preferred, map.width, x, y);
    if (gid > 0) {
      return { gid, layerId: preferred.id };
    }
  }

  for (let i = map.layers.length - 1; i >= 0; i -= 1) {
    const layer = map.layers[i];
    if (!layer || layer.kind !== 'tilelayer' || !layer.visible || layer.role === 'collision') {
      continue;
    }
    const gid = getTileAt(layer, map.width, x, y);
    if (gid > 0) {
      return { gid, layerId: layer.id };
    }
  }

  return null;
}

export function findObjectAt(map: TiledMap, layerId: number, x: number, y: number): MapObject | undefined {
  const layer = getLayerById(map, layerId);
  if (layer && layer.kind === 'objectgroup') {
    const hit = layer.objects.find((obj) => obj.x === x && obj.y === y);
    if (hit) return hit;
  }
  for (let i = map.layers.length - 1; i >= 0; i -= 1) {
    const candidate = map.layers[i];
    if (candidate && candidate.kind === 'objectgroup' && candidate.visible) {
      const hit = candidate.objects.find((obj) => obj.x === x && obj.y === y);
      if (hit) return hit;
    }
  }
  return undefined;
}

export function addObject(
  map: TiledMap,
  layerId: number,
  input: {
    readonly name?: string;
    readonly type: MapObjectKind;
    readonly x: number;
    readonly y: number;
    readonly properties?: Readonly<Record<string, string>>;
  },
): { readonly map: TiledMap; readonly object: MapObject } {
  const clampedX = Math.max(0, Math.min(map.width - 1, Math.floor(input.x)));
  const clampedY = Math.max(0, Math.min(map.height - 1, Math.floor(input.y)));
  const targetLayer =
    (getLayerById(map, layerId)?.kind === 'objectgroup' ? getLayerById(map, layerId) : undefined) ??
    getFirstObjectLayer(map);

  if (!targetLayer || targetLayer.kind !== 'objectgroup' || targetLayer.locked) {
    const fallbackObj: MapObject = {
      id: map.nextObjectId,
      name: input.name?.trim() || OBJECT_KIND_META[input.type].defaultName,
      type: input.type,
      x: clampedX,
      y: clampedY,
      properties: input.properties ? { ...input.properties } : {},
    };
    return { map, object: fallbackObj };
  }

  const newObj: MapObject = {
    id: map.nextObjectId,
    name: input.name?.trim() || OBJECT_KIND_META[input.type].defaultName,
    type: input.type,
    x: clampedX,
    y: clampedY,
    properties: input.properties ? { ...input.properties } : {},
  };

  const nextMap: TiledMap = {
    ...map,
    nextObjectId: map.nextObjectId + 1,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) =>
      layer.id === targetLayer.id && layer.kind === 'objectgroup'
        ? { ...layer, objects: [...layer.objects, newObj] }
        : layer,
    ),
  };

  return { map: nextMap, object: newObj };
}

export function updateObject(
  map: TiledMap,
  layerId: number,
  objectId: number,
  patch: {
    readonly name?: string;
    readonly type?: MapObjectKind;
    readonly x?: number;
    readonly y?: number;
    readonly properties?: Readonly<Record<string, string>>;
  },
): TiledMap {
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) => {
      if (layer.kind !== 'objectgroup' || layer.locked) return layer;
      if (layerId > 0 && layer.id !== layerId) return layer;
      const exists = layer.objects.some((o) => o.id === objectId);
      if (!exists) return layer;
      return {
        ...layer,
        objects: layer.objects.map((o) => {
          if (o.id !== objectId) return o;
          return {
            ...o,
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.type !== undefined ? { type: patch.type } : {}),
            ...(patch.x !== undefined ? { x: Math.max(0, Math.min(map.width - 1, Math.floor(patch.x))) } : {}),
            ...(patch.y !== undefined ? { y: Math.max(0, Math.min(map.height - 1, Math.floor(patch.y))) } : {}),
            ...(patch.properties !== undefined ? { properties: { ...patch.properties } } : {}),
          };
        }),
      };
    }),
  };
}

export function removeObject(map: TiledMap, layerId: number, objectId: number): TiledMap {
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) => {
      if (layer.kind !== 'objectgroup' || layer.locked) return layer;
      if (layerId > 0 && layer.id !== layerId) return layer;
      return {
        ...layer,
        objects: layer.objects.filter((o) => o.id !== objectId),
      };
    }),
  };
}

export function addLayer(
  map: TiledMap,
  kind: 'tilelayer' | 'objectgroup',
  name?: string,
): { readonly map: TiledMap; readonly layer: MapLayer } {
  const id = map.nextLayerId;
  const layer: MapLayer =
    kind === 'tilelayer'
      ? {
          id,
          name: name?.trim() || `Tile Layer ${id}`,
          kind: 'tilelayer',
          role: 'custom',
          visible: true,
          locked: false,
          opacity: 1,
          data: new Array<number>(map.width * map.height).fill(0),
        }
      : {
          id,
          name: name?.trim() || `Objects ${id}`,
          kind: 'objectgroup',
          visible: true,
          locked: false,
          opacity: 1,
          objects: [],
        };

  const nextMap: TiledMap = {
    ...map,
    nextLayerId: id + 1,
    updatedAt: new Date().toISOString(),
    layers: [...map.layers, layer],
  };

  return { map: nextMap, layer };
}

export function removeLayer(map: TiledMap, layerId: number): TiledMap {
  if (map.layers.length <= 1) return map;
  const nextLayers = map.layers.filter((layer) => layer.id !== layerId);
  if (nextLayers.length === map.layers.length) return map;
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: nextLayers,
  };
}

export function reorderLayer(
  map: TiledMap,
  layerId: number,
  direction: 'up' | 'down',
): TiledMap {
  const index = map.layers.findIndex((layer) => layer.id === layerId);
  if (index < 0) return map;
  // In bottom-to-top render order, "up" means higher z-index (index + 1), "down" means lower z-index (index - 1)
  const targetIndex = direction === 'up' ? index + 1 : index - 1;
  if (targetIndex < 0 || targetIndex >= map.layers.length) return map;

  const nextLayers = [...map.layers];
  const [moved] = nextLayers.splice(index, 1);
  if (!moved) return map;
  nextLayers.splice(targetIndex, 0, moved);

  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: nextLayers,
  };
}

export function toggleLayerVisibility(map: TiledMap, layerId: number): TiledMap {
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) =>
      layer.id === layerId ? { ...layer, visible: !layer.visible } : layer,
    ),
  };
}

export function toggleLayerLock(map: TiledMap, layerId: number): TiledMap {
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) =>
      layer.id === layerId ? { ...layer, locked: !layer.locked } : layer,
    ),
  };
}

export function setLayerOpacity(map: TiledMap, layerId: number, opacity: number): TiledMap {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(opacity) ? opacity : 1));
  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) =>
      layer.id === layerId ? { ...layer, opacity: clamped } : layer,
    ),
  };
}

export function resizeMap(map: TiledMap, rawWidth: number, rawHeight: number): TiledMap {
  const newWidth = clampMapDimension(rawWidth, 6, 48);
  const newHeight = clampMapDimension(rawHeight, 6, 40);
  if (newWidth === map.width && newHeight === map.height) return map;

  const nextLayers: MapLayer[] = map.layers.map((layer) => {
    if (layer.kind === 'objectgroup') {
      return {
        ...layer,
        objects: layer.objects
          .filter((obj) => obj.x < newWidth && obj.y < newHeight)
          .map((obj) => ({ ...obj })),
      };
    }

    const defaultFill = layer.role === 'ground' ? 1 : 0;
    const nextData = new Array<number>(newWidth * newHeight).fill(defaultFill);
    const copyW = Math.min(map.width, newWidth);
    const copyH = Math.min(map.height, newHeight);
    for (let y = 0; y < copyH; y += 1) {
      for (let x = 0; x < copyW; x += 1) {
        nextData[y * newWidth + x] = layer.data[y * map.width + x] ?? defaultFill;
      }
    }
    return {
      ...layer,
      data: nextData,
    };
  });

  return {
    ...map,
    width: newWidth,
    height: newHeight,
    updatedAt: new Date().toISOString(),
    layers: nextLayers,
  };
}

/**
 * Automatically derives the Collision layer mask from solid tiles on visible/base tile layers
 * while keeping walkable bridges and doors passable.
 */
export function rebuildCollisionLayer(map: TiledMap): TiledMap {
  const collisionLayer = map.layers.find(
    (layer): layer is TileLayer => layer.kind === 'tilelayer' && layer.role === 'collision',
  );
  if (!collisionLayer) return map;

  const groundLayers = map.layers.filter(
    (layer): layer is TileLayer => layer.kind === 'tilelayer' && layer.role !== 'collision',
  );
  const count = map.width * map.height;
  const nextCollision = new Array<number>(count).fill(0);

  for (let i = 0; i < count; i += 1) {
    let solid = false;
    for (const layer of groundLayers) {
      const gid = layer.data[i] ?? 0;
      if (gid <= 0) continue;
      const tile = getTileByGid(map.tilesetId, gid);
      if (!tile) continue;
      // Bridges and doors explicitly override underlying water/walls to remain passable
      if (tile.key === 'bridge' || tile.key === 'door' || tile.key === 'stairs') {
        solid = false;
      } else if (tile.solid) {
        solid = true;
      }
    }
    nextCollision[i] = solid ? 1 : 0;
  }

  return {
    ...map,
    updatedAt: new Date().toISOString(),
    layers: map.layers.map((layer) =>
      layer.id === collisionLayer.id && layer.kind === 'tilelayer'
        ? { ...layer, data: nextCollision }
        : layer,
    ),
  };
}

export function countMapObjects(map: TiledMap): number {
  return map.layers.reduce(
    (sum, layer) => (layer.kind === 'objectgroup' ? sum + layer.objects.length : sum),
    0,
  );
}

export function createEmptyHistory(): MapHistoryState {
  return { past: [], future: [] };
}

export function pushMapHistory(
  history: MapHistoryState,
  previousSnapshot: TiledMap,
  maxSteps = MAX_HISTORY_STEPS,
): MapHistoryState {
  const nextPast = [...history.past, previousSnapshot];
  const trimmedPast = nextPast.length > maxSteps ? nextPast.slice(nextPast.length - maxSteps) : nextPast;
  return {
    past: trimmedPast,
    future: [],
  };
}

export function undoMapHistory(
  history: MapHistoryState,
  current: TiledMap,
): { readonly map: TiledMap; readonly history: MapHistoryState } {
  if (history.past.length === 0) {
    return { map: current, history };
  }
  const previous = history.past[history.past.length - 1]!;
  const nextPast = history.past.slice(0, -1);
  const nextFuture = [current, ...history.future].slice(0, MAX_HISTORY_STEPS);
  return {
    map: previous,
    history: { past: nextPast, future: nextFuture },
  };
}

export function redoMapHistory(
  history: MapHistoryState,
  current: TiledMap,
): { readonly map: TiledMap; readonly history: MapHistoryState } {
  if (history.future.length === 0) {
    return { map: current, history };
  }
  const next = history.future[0]!;
  const nextFuture = history.future.slice(1);
  const nextPast = [...history.past, current].slice(-MAX_HISTORY_STEPS);
  return {
    map: next,
    history: { past: nextPast, future: nextFuture },
  };
}
