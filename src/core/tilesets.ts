export type TilesetId = 'overworld' | 'dungeon';

export type TileCategory = 'terrain' | 'structure' | 'prop' | 'hazard';

export interface TileDef {
  readonly gid: number;
  readonly key: string;
  readonly name: string;
  readonly category: TileCategory;
  readonly solid: boolean;
  readonly baseColor: string;
  readonly accentColor: string;
  readonly defaultLayer: 'ground' | 'props';
  readonly description: string;
}

export interface TilesetDef {
  readonly id: TilesetId;
  readonly name: string;
  readonly subtitle: string;
  readonly tileSize: 16;
  readonly columns: 4;
  readonly tiles: readonly TileDef[];
}

export const OVERWORLD_TILESET: TilesetDef = {
  id: 'overworld',
  name: 'Overworld RPG Terrain',
  subtitle: '16×16 outdoor RPG terrain, village structures & props',
  tileSize: 16,
  columns: 4,
  tiles: [
    {
      gid: 1,
      key: 'grass',
      name: 'Grass',
      category: 'terrain',
      solid: false,
      baseColor: '#4f9d54',
      accentColor: '#6ec467',
      defaultLayer: 'ground',
      description: 'Lush meadow grass turf',
    },
    {
      gid: 2,
      key: 'path',
      name: 'Dirt Path',
      category: 'terrain',
      solid: false,
      baseColor: '#c79c63',
      accentColor: '#e0bc84',
      defaultLayer: 'ground',
      description: 'Walkable village dirt road',
    },
    {
      gid: 3,
      key: 'water',
      name: 'Water',
      category: 'terrain',
      solid: true,
      baseColor: '#2d72b8',
      accentColor: '#6eb8f0',
      defaultLayer: 'ground',
      description: 'Deep river or lake water',
    },
    {
      gid: 4,
      key: 'bridge',
      name: 'Bridge',
      category: 'structure',
      solid: false,
      baseColor: '#9c6638',
      accentColor: '#c98e54',
      defaultLayer: 'ground',
      description: 'Wooden plank river crossing',
    },
    {
      gid: 5,
      key: 'stone_wall',
      name: 'Stone Wall',
      category: 'structure',
      solid: true,
      baseColor: '#76808f',
      accentColor: '#a3aebf',
      defaultLayer: 'ground',
      description: 'Fortified masonry wall',
    },
    {
      gid: 6,
      key: 'tree',
      name: 'Tree',
      category: 'prop',
      solid: true,
      baseColor: '#256c3b',
      accentColor: '#3f9952',
      defaultLayer: 'props',
      description: 'Layered forest canopy',
    },
    {
      gid: 7,
      key: 'house_roof',
      name: 'House Roof',
      category: 'structure',
      solid: true,
      baseColor: '#b5493a',
      accentColor: '#d96c57',
      defaultLayer: 'ground',
      description: 'Terracotta cottage roof shingles',
    },
    {
      gid: 8,
      key: 'door',
      name: 'Door',
      category: 'structure',
      solid: false,
      baseColor: '#7a4b2a',
      accentColor: '#d8b25c',
      defaultLayer: 'props',
      description: 'Arched wooden entrance doorway',
    },
    {
      gid: 9,
      key: 'chest',
      name: 'Chest',
      category: 'prop',
      solid: false,
      baseColor: '#8d5324',
      accentColor: '#f5c542',
      defaultLayer: 'props',
      description: 'Gold-banded treasure chest',
    },
    {
      gid: 10,
      key: 'torch',
      name: 'Torch',
      category: 'prop',
      solid: false,
      baseColor: '#5c4033',
      accentColor: '#ff9d2e',
      defaultLayer: 'props',
      description: 'Lit wooden brazier torch',
    },
    {
      gid: 11,
      key: 'flowers',
      name: 'Flowers',
      category: 'prop',
      solid: false,
      baseColor: '#56a35a',
      accentColor: '#f472b6',
      defaultLayer: 'props',
      description: 'Wildflower meadow blossoms',
    },
    {
      gid: 12,
      key: 'cliff',
      name: 'Cliff',
      category: 'terrain',
      solid: true,
      baseColor: '#69584c',
      accentColor: '#917a69',
      defaultLayer: 'ground',
      description: 'Steep rocky highland cliff',
    },
  ],
};

export const DUNGEON_TILESET: TilesetDef = {
  id: 'dungeon',
  name: 'Dungeon Cavern',
  subtitle: '16×16 underground crypt masonry, traps & relics',
  tileSize: 16,
  columns: 4,
  tiles: [
    {
      gid: 1,
      key: 'slate_floor',
      name: 'Slate Floor',
      category: 'terrain',
      solid: false,
      baseColor: '#3f4554',
      accentColor: '#596175',
      defaultLayer: 'ground',
      description: 'Worn dungeon flagstone floor',
    },
    {
      gid: 2,
      key: 'brick_wall',
      name: 'Brick Wall',
      category: 'structure',
      solid: true,
      baseColor: '#252936',
      accentColor: '#485069',
      defaultLayer: 'ground',
      description: 'Heavy mossy dungeon brickwork',
    },
    {
      gid: 3,
      key: 'spikes',
      name: 'Spikes',
      category: 'hazard',
      solid: false,
      baseColor: '#4b5263',
      accentColor: '#cbd5e1',
      defaultLayer: 'props',
      description: 'Iron floor spike trap',
    },
    {
      gid: 4,
      key: 'lava',
      name: 'Lava',
      category: 'hazard',
      solid: true,
      baseColor: '#d94814',
      accentColor: '#ffbe3d',
      defaultLayer: 'ground',
      description: 'Glowing molten magma pit',
    },
    {
      gid: 5,
      key: 'gate',
      name: 'Iron Gate',
      category: 'structure',
      solid: true,
      baseColor: '#374151',
      accentColor: '#9ca3af',
      defaultLayer: 'props',
      description: 'Wrought-iron portcullis gate',
    },
    {
      gid: 6,
      key: 'key',
      name: 'Golden Key',
      category: 'prop',
      solid: false,
      baseColor: '#3f4554',
      accentColor: '#facc15',
      defaultLayer: 'props',
      description: 'Ornate dungeon skeleton key',
    },
    {
      gid: 7,
      key: 'altar',
      name: 'Altar',
      category: 'prop',
      solid: true,
      baseColor: '#4b5563',
      accentColor: '#818cf8',
      defaultLayer: 'props',
      description: 'Runic crystal altar pedestal',
    },
    {
      gid: 8,
      key: 'pillar',
      name: 'Pillar',
      category: 'structure',
      solid: true,
      baseColor: '#646d82',
      accentColor: '#94a0b8',
      defaultLayer: 'props',
      description: 'Carved stone temple column',
    },
    {
      gid: 9,
      key: 'torch',
      name: 'Wall Torch',
      category: 'prop',
      solid: false,
      baseColor: '#3b2f2f',
      accentColor: '#fb923c',
      defaultLayer: 'props',
      description: 'Flickering dungeon brazier',
    },
    {
      gid: 10,
      key: 'chest',
      name: 'Loot Chest',
      category: 'prop',
      solid: false,
      baseColor: '#5c4033',
      accentColor: '#fbbf24',
      defaultLayer: 'props',
      description: 'Ironbound vault treasure chest',
    },
    {
      gid: 11,
      key: 'bridge',
      name: 'Causeway',
      category: 'structure',
      solid: false,
      baseColor: '#6b7280',
      accentColor: '#9ca3af',
      defaultLayer: 'ground',
      description: 'Stone bridge spanning lava chasms',
    },
    {
      gid: 12,
      key: 'stairs',
      name: 'Stairs',
      category: 'structure',
      solid: false,
      baseColor: '#4b5563',
      accentColor: '#9ca3af',
      defaultLayer: 'props',
      description: 'Descending crypt stairwell',
    },
  ],
};

export const TILESETS: Record<TilesetId, TilesetDef> = {
  overworld: OVERWORLD_TILESET,
  dungeon: DUNGEON_TILESET,
};

export const TILESET_LIST: readonly TilesetDef[] = [OVERWORLD_TILESET, DUNGEON_TILESET];

export function isTilesetId(value: unknown): value is TilesetId {
  return value === 'overworld' || value === 'dungeon';
}

export function getTileset(id: TilesetId): TilesetDef {
  return TILESETS[id] ?? OVERWORLD_TILESET;
}

export function getTileByGid(tilesetId: TilesetId, gid: number): TileDef | undefined {
  if (!Number.isInteger(gid) || gid <= 0) return undefined;
  return getTileset(tilesetId).tiles.find((t) => t.gid === gid);
}

const KEY_ALIASES: Record<TilesetId, Record<string, string>> = {
  overworld: {
    grass: 'grass',
    meadow: 'grass',
    turf: 'grass',
    lawn: 'grass',
    clearing: 'grass',
    ground: 'grass',
    path: 'path',
    dirt: 'path',
    road: 'path',
    trail: 'path',
    sand: 'path',
    camp: 'path',
    water: 'water',
    river: 'water',
    lake: 'water',
    sea: 'water',
    pond: 'water',
    bridge: 'bridge',
    dock: 'bridge',
    pier: 'bridge',
    planks: 'bridge',
    stone_wall: 'stone_wall',
    wall: 'stone_wall',
    stone: 'stone_wall',
    watchtower: 'stone_wall',
    tower: 'stone_wall',
    brick: 'stone_wall',
    tree: 'tree',
    forest: 'tree',
    pine: 'tree',
    bush: 'tree',
    house_roof: 'house_roof',
    roof: 'house_roof',
    house: 'house_roof',
    cottage: 'house_roof',
    tent: 'house_roof',
    door: 'door',
    gate: 'door',
    entrance: 'door',
    chest: 'chest',
    treasure: 'chest',
    loot: 'chest',
    torch: 'torch',
    campfire: 'torch',
    fire: 'torch',
    lantern: 'torch',
    flowers: 'flowers',
    flower: 'flowers',
    blossom: 'flowers',
    cliff: 'cliff',
    rock: 'cliff',
    mountain: 'cliff',
    ridge: 'cliff',
  },
  dungeon: {
    slate_floor: 'slate_floor',
    slate: 'slate_floor',
    floor: 'slate_floor',
    stone_floor: 'slate_floor',
    ground: 'slate_floor',
    path: 'slate_floor',
    brick_wall: 'brick_wall',
    wall: 'brick_wall',
    brick: 'brick_wall',
    stone_wall: 'brick_wall',
    rock: 'brick_wall',
    spikes: 'spikes',
    spike: 'spikes',
    trap: 'spikes',
    lava: 'lava',
    magma: 'lava',
    fire: 'lava',
    water: 'lava',
    gate: 'gate',
    door: 'gate',
    portcullis: 'gate',
    bars: 'gate',
    key: 'key',
    altar: 'altar',
    shrine: 'altar',
    crystal: 'altar',
    pillar: 'pillar',
    pillars: 'pillar',
    column: 'pillar',
    torch: 'torch',
    brazier: 'torch',
    chest: 'chest',
    treasure: 'chest',
    loot: 'chest',
    bridge: 'bridge',
    causeway: 'bridge',
    stairs: 'stairs',
    stair: 'stairs',
    exit: 'stairs',
  },
};

export function resolveTileGidByKey(tilesetId: TilesetId, keyOrGid: string | number): number {
  const tileset = getTileset(tilesetId);
  if (typeof keyOrGid === 'number') {
    if (keyOrGid === 0) return 0;
    const matched = tileset.tiles.find((t) => t.gid === Math.floor(keyOrGid));
    return matched ? matched.gid : 0;
  }

  const normalized = keyOrGid.trim().toLowerCase().replace(/[\s-]+/gu, '_');
  if (!normalized || normalized === 'empty' || normalized === 'none' || normalized === 'air') {
    return 0;
  }

  const numeric = Number(normalized);
  if (Number.isInteger(numeric) && numeric >= 0) {
    return resolveTileGidByKey(tilesetId, numeric);
  }

  const mappedKey = KEY_ALIASES[tilesetId][normalized] ?? normalized;
  const tile = tileset.tiles.find((t) => t.key === mappedKey);
  return tile ? tile.gid : 0;
}

/**
 * Helper to paint crisp pixel-art sub-blocks on a 16x16 virtual pixel grid.
 */
function pxRect(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  size: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  const unit = size / 16;
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.floor(dx + x * unit),
    Math.floor(dy + y * unit),
    Math.max(1, Math.ceil(w * unit)),
    Math.max(1, Math.ceil(h * unit)),
  );
}

/**
 * Draws a crisp procedural 16x16 pixel-art tile onto a 2D canvas context.
 */
export function drawTileToContext(
  ctx: CanvasRenderingContext2D,
  tilesetId: TilesetId,
  gid: number,
  dx: number,
  dy: number,
  size: number,
): void {
  if (gid <= 0) return;
  const tile = getTileByGid(tilesetId, gid);
  if (!tile) return;

  const r = (x: number, y: number, w: number, h: number, color: string) =>
    pxRect(ctx, dx, dy, size, x, y, w, h, color);

  if (tilesetId === 'overworld') {
    switch (tile.key) {
      case 'grass': {
        r(0, 0, 16, 16, '#4d9c52');
        r(1, 2, 2, 1, '#66bd62');
        r(3, 3, 1, 2, '#3d8242');
        r(9, 1, 2, 1, '#66bd62');
        r(10, 2, 1, 2, '#3d8242');
        r(5, 7, 2, 1, '#6ec968');
        r(13, 6, 1, 2, '#3d8242');
        r(2, 12, 2, 1, '#66bd62');
        r(8, 11, 1, 2, '#3d8242');
        r(12, 13, 2, 1, '#6ec968');
        r(6, 14, 1, 1, '#3d8242');
        return;
      }
      case 'path': {
        r(0, 0, 16, 16, '#c79b61');
        r(0, 0, 16, 1, '#b58850');
        r(0, 15, 16, 1, '#ae8047');
        r(2, 3, 2, 2, '#dfb980');
        r(10, 2, 3, 2, '#b3854d');
        r(6, 7, 3, 2, '#e2be88');
        r(12, 9, 2, 2, '#a87a42');
        r(3, 11, 2, 2, '#b0824a');
        r(8, 12, 2, 1, '#e2be88');
        r(13, 5, 1, 1, '#8c6233');
        r(4, 6, 1, 1, '#8c6233');
        return;
      }
      case 'water': {
        r(0, 0, 16, 16, '#286eb5');
        r(0, 0, 16, 2, '#225f9e');
        r(2, 3, 5, 1, '#5fb0f2');
        r(10, 4, 4, 1, '#4d9ee3');
        r(1, 8, 4, 1, '#79c6ff');
        r(7, 9, 6, 1, '#4d9ee3');
        r(3, 13, 5, 1, '#5fb0f2');
        r(11, 12, 3, 1, '#79c6ff');
        r(6, 6, 2, 1, '#1e548c');
        r(12, 14, 3, 1, '#1e548c');
        return;
      }
      case 'bridge': {
        r(0, 0, 16, 16, '#286eb5');
        r(0, 1, 16, 14, '#8c572d');
        // Side guard rails
        r(0, 1, 16, 2, '#5e371a');
        r(0, 13, 16, 2, '#5e371a');
        // Vertical planks
        for (let px = 1; px < 16; px += 4) {
          r(px, 3, 3, 10, '#b57845');
          r(px, 3, 3, 1, '#cf935c');
          r(px + 1, 4, 1, 1, '#4a2b14');
          r(px + 1, 11, 1, 1, '#4a2b14');
        }
        return;
      }
      case 'stone_wall': {
        r(0, 0, 16, 16, '#48505e');
        // Top row stones
        r(1, 1, 6, 4, '#8894a6');
        r(1, 1, 6, 1, '#adb8c9');
        r(8, 1, 7, 4, '#7c8799');
        r(8, 1, 7, 1, '#a2aec0');
        // Middle row staggered
        r(0, 6, 3, 4, '#7c8799');
        r(4, 6, 7, 4, '#8e9aad');
        r(4, 6, 7, 1, '#b4bfd1');
        r(12, 6, 4, 4, '#768194');
        // Bottom row
        r(1, 11, 6, 4, '#758091');
        r(1, 11, 6, 1, '#98a4b8');
        r(8, 11, 7, 4, '#828ea1');
        r(8, 11, 7, 1, '#a5b1c4');
        return;
      }
      case 'tree': {
        // Transparent prop — draw shadow, trunk, lush canopy
        r(4, 13, 8, 2, 'rgba(15, 23, 42, 0.28)');
        r(6, 10, 4, 5, '#6b4226');
        r(7, 10, 1, 5, '#8c5a37');
        // Lower foliage
        r(2, 6, 12, 5, '#1d5c33');
        r(3, 5, 10, 5, '#2b7a43');
        // Upper foliage & highlights
        r(4, 2, 8, 5, '#3b9951');
        r(5, 1, 6, 3, '#54b866');
        r(6, 2, 2, 2, '#7ce087');
        r(9, 6, 2, 2, '#54b866');
        return;
      }
      case 'house_roof': {
        r(0, 0, 16, 16, '#943528');
        // Shingle rows
        for (let row = 0; row < 4; row += 1) {
          const y = row * 4;
          r(0, y, 16, 3, row % 2 === 0 ? '#bd4c3c' : '#b04334');
          r(0, y, 16, 1, '#de6e5b');
          const offset = (row % 2) * 2;
          for (let col = offset; col < 16; col += 4) {
            r(col, y + 1, 1, 2, '#7a281d');
          }
        }
        return;
      }
      case 'door': {
        // Stone archway frame
        r(2, 1, 12, 15, '#6d7787');
        r(3, 2, 10, 14, '#5e381d');
        r(4, 3, 8, 13, '#8c5830');
        // Wood planks
        r(6, 3, 1, 13, '#6e4222');
        r(9, 3, 1, 13, '#6e4222');
        // Iron bands & brass doorknob
        r(4, 5, 8, 1, '#3c424d');
        r(4, 12, 8, 1, '#3c424d');
        r(10, 9, 2, 2, '#f5c542');
        return;
      }
      case 'chest': {
        r(2, 12, 12, 2, 'rgba(15, 23, 42, 0.3)');
        r(2, 4, 12, 9, '#5e3315');
        r(3, 5, 10, 3, '#a6622b');
        r(3, 9, 10, 3, '#854b1e');
        // Gold bands & clasp
        r(2, 8, 12, 1, '#e6b422');
        r(4, 4, 1, 9, '#d9a41e');
        r(11, 4, 1, 9, '#d9a41e');
        r(7, 7, 2, 3, '#fde047');
        return;
      }
      case 'torch': {
        // Subtle glow halo
        r(4, 1, 8, 8, 'rgba(255, 174, 52, 0.25)');
        // Wooden post
        r(7, 7, 2, 8, '#6e4425');
        r(6, 6, 4, 2, '#475569');
        // Flame
        r(6, 3, 4, 4, '#f97316');
        r(7, 2, 2, 4, '#facc15');
        r(7, 4, 2, 2, '#fef08a');
        return;
      }
      case 'flowers': {
        // Blossoms cluster
        r(3, 5, 2, 2, '#2d7d46');
        r(10, 4, 2, 2, '#2d7d46');
        r(6, 10, 3, 2, '#2d7d46');
        r(2, 3, 3, 3, '#f472b6');
        r(3, 4, 1, 1, '#fef08a');
        r(10, 2, 3, 3, '#60a5fa');
        r(11, 3, 1, 1, '#ffffff');
        r(6, 8, 3, 3, '#facc15');
        r(7, 9, 1, 1, '#ef4444');
        r(11, 10, 2, 2, '#f9a8d4');
        return;
      }
      case 'cliff': {
        r(0, 0, 16, 16, '#5c4b40');
        // Mossy grass cap
        r(0, 0, 16, 3, '#4c9451');
        r(0, 3, 16, 1, '#3b733e');
        // Rocky facets
        r(1, 5, 6, 5, '#7c6758');
        r(1, 5, 6, 1, '#9c8372');
        r(8, 4, 7, 6, '#6e5a4d');
        r(8, 4, 7, 1, '#8c7464');
        r(2, 11, 5, 4, '#4d3e35');
        r(8, 11, 6, 4, '#7a6557');
        r(0, 15, 16, 1, '#3b2f28');
        return;
      }
      default:
        r(0, 0, 16, 16, tile.baseColor);
        return;
    }
  }

  // Dungeon Cavern tileset
  switch (tile.key) {
    case 'slate_floor': {
      r(0, 0, 16, 16, '#3b4150');
      r(0, 0, 7, 7, '#454c5e');
      r(8, 0, 8, 7, '#404759');
      r(0, 8, 9, 8, '#414859');
      r(10, 8, 6, 8, '#474f63');
      // Subtle bevel highlights & mortar cracks
      r(1, 1, 5, 1, '#586178');
      r(9, 1, 6, 1, '#535c73');
      r(1, 9, 7, 1, '#555e75');
      r(7, 0, 1, 8, '#2d3240');
      r(0, 7, 16, 1, '#2d3240');
      r(9, 8, 1, 8, '#2d3240');
      return;
    }
    case 'brick_wall': {
      r(0, 0, 16, 16, '#1a1d29');
      r(1, 1, 6, 4, '#363d52');
      r(1, 1, 6, 1, '#4f5875');
      r(8, 1, 7, 4, '#2f3547');
      r(8, 1, 7, 1, '#47506b');
      r(0, 6, 4, 4, '#2e3445');
      r(5, 6, 6, 4, '#3a4259');
      r(5, 6, 6, 1, '#525c7a');
      r(12, 6, 4, 4, '#31384c');
      r(1, 11, 7, 4, '#333a4f');
      r(9, 11, 6, 4, '#2c3244');
      // Subtle moss fleck
      r(2, 11, 2, 1, '#3f734d');
      return;
    }
    case 'spikes': {
      r(2, 2, 12, 12, 'rgba(15, 23, 42, 0.35)');
      const pts: readonly [number, number][] = [
        [3, 3],
        [9, 3],
        [3, 9],
        [9, 9],
      ];
      for (const [sx, sy] of pts) {
        r(sx, sy + 3, 4, 1, '#1e293b');
        r(sx + 1, sy + 1, 2, 3, '#94a3b8');
        r(sx + 1, sy, 1, 2, '#f8fafc');
      }
      return;
    }
    case 'lava': {
      r(0, 0, 16, 16, '#c2360e');
      r(1, 2, 6, 3, '#ea580c');
      r(2, 3, 4, 1, '#facc15');
      r(9, 5, 5, 4, '#f97316');
      r(10, 6, 3, 2, '#fde047');
      r(2, 10, 7, 3, '#ea580c');
      r(4, 11, 4, 1, '#facc15');
      r(11, 12, 3, 2, '#f97316');
      r(7, 1, 2, 2, '#7c2d12');
      r(1, 7, 3, 2, '#7c2d12');
      return;
    }
    case 'gate': {
      r(1, 1, 14, 2, '#475569');
      r(1, 13, 14, 2, '#475569');
      for (let bx = 2; bx <= 12; bx += 3) {
        r(bx, 1, 2, 14, '#64748b');
        r(bx, 1, 1, 14, '#cbd5e1');
      }
      r(1, 7, 14, 2, '#334155');
      r(7, 6, 3, 4, '#f59e0b');
      r(8, 7, 1, 2, '#1e293b');
      return;
    }
    case 'key': {
      // Bow ring
      r(3, 5, 5, 5, '#eab308');
      r(4, 6, 3, 3, '#1e293b');
      r(4, 5, 3, 1, '#fef08a');
      // Shaft & teeth
      r(8, 7, 6, 2, '#facc15');
      r(10, 9, 1, 2, '#eab308');
      r(12, 9, 2, 3, '#facc15');
      return;
    }
    case 'altar': {
      r(2, 11, 12, 4, '#334155');
      r(3, 7, 10, 5, '#475569');
      r(3, 7, 10, 1, '#94a3b8');
      // Glowing arcane indigo crystal
      r(6, 2, 4, 6, '#4f46e5');
      r(7, 1, 2, 6, '#818cf8');
      r(7, 2, 1, 3, '#e0e7ff');
      // Runes
      r(5, 9, 2, 1, '#a5b4fc');
      r(9, 9, 2, 1, '#a5b4fc');
      return;
    }
    case 'pillar': {
      r(3, 13, 10, 2, 'rgba(15, 23, 42, 0.45)');
      r(3, 1, 10, 3, '#94a3b8');
      r(4, 4, 8, 8, '#64748b');
      r(5, 4, 2, 8, '#cbd5e1');
      r(9, 4, 2, 8, '#475569');
      r(3, 12, 10, 2, '#94a3b8');
      return;
    }
    case 'torch': {
      r(4, 1, 8, 8, 'rgba(251, 146, 60, 0.28)');
      r(7, 7, 2, 7, '#475569');
      r(5, 6, 6, 2, '#64748b');
      r(6, 3, 4, 4, '#ea580c');
      r(7, 2, 2, 4, '#fbbf24');
      r(7, 4, 2, 2, '#fef08a');
      return;
    }
    case 'chest': {
      r(2, 12, 12, 2, 'rgba(15, 23, 42, 0.4)');
      r(2, 4, 12, 9, '#3b281c');
      r(3, 5, 10, 3, '#6e472b');
      r(3, 9, 10, 3, '#54351e');
      r(2, 8, 12, 1, '#cbd5e1');
      r(4, 4, 1, 9, '#94a3b8');
      r(11, 4, 1, 9, '#94a3b8');
      r(7, 7, 2, 3, '#fbbf24');
      return;
    }
    case 'bridge': {
      r(0, 0, 16, 16, '#c2360e');
      r(0, 2, 16, 12, '#64748b');
      r(0, 2, 16, 2, '#475569');
      r(0, 12, 16, 2, '#475569');
      for (let x = 1; x < 16; x += 5) {
        r(x, 4, 4, 8, '#94a3b8');
        r(x, 4, 4, 1, '#cbd5e1');
      }
      return;
    }
    case 'stairs': {
      r(1, 1, 14, 14, '#1e293b');
      r(2, 2, 12, 3, '#94a3b8');
      r(3, 5, 10, 3, '#64748b');
      r(4, 8, 8, 3, '#475569');
      r(5, 11, 6, 3, '#334155');
      return;
    }
    default:
      r(0, 0, 16, 16, tile.baseColor);
      return;
  }
}

/**
 * Draws a translucent crimson collision blocker tile marker.
 */
export function drawCollisionCell(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  size: number,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
  ctx.fillRect(dx, dy, size, size);
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
  ctx.lineWidth = Math.max(1, size / 16);
  ctx.strokeRect(dx + 1, dy + 1, Math.max(1, size - 2), Math.max(1, size - 2));
  ctx.beginPath();
  ctx.moveTo(dx + 2, dy + size - 2);
  ctx.lineTo(dx + size - 2, dy + 2);
  ctx.stroke();
  ctx.restore();
}
