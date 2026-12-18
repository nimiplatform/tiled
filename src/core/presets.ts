import {
  addObject,
  createBlankMap,
  paintTile,
  rebuildCollisionLayer,
  rectFillTiles,
  type TiledMap,
  type TiledWorkspaceState,
} from './tilemap';
import { resolveTileGidByKey } from './tilesets';

function setCell(map: TiledMap, layerId: number, x: number, y: number, tileKey: string): TiledMap {
  const gid = resolveTileGidByKey(map.tilesetId, tileKey);
  return paintTile(map, layerId, x, y, gid);
}

function fillRectKey(
  map: TiledMap,
  layerId: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tileKey: string,
): TiledMap {
  const gid = resolveTileGidByKey(map.tilesetId, tileKey);
  return rectFillTiles(map, layerId, x0, y0, x1, y1, gid);
}

/**
 * Starter Map 1: Emerald Village Outskirts (20x14, Overworld RPG Terrain)
 */
export function createEmeraldVillageMap(): TiledMap {
  let map = createBlankMap({
    id: 'starter-emerald-village',
    name: 'Emerald Village Outskirts',
    description: 'Peaceful riverside village road with wooden bridge, twin cottages, and forest grove.',
    tilesetId: 'overworld',
    width: 20,
    height: 14,
    fillBaseGid: resolveTileGidByKey('overworld', 'grass'),
  });

  const groundId = 1;
  const propsId = 2;
  const objectsId = 4;

  // Winding north-to-south river around columns 11..12
  for (let y = 0; y < 14; y += 1) {
    const riverX = y < 4 ? 12 : y < 10 ? 11 : 10;
    map = fillRectKey(map, groundId, riverX, y, riverX + 1, y, 'water');
  }

  // Winding dirt road from west gate across the wooden bridge to east trail
  map = fillRectKey(map, groundId, 0, 7, 6, 7, 'path');
  map = fillRectKey(map, groundId, 6, 6, 10, 6, 'path');
  map = fillRectKey(map, groundId, 11, 6, 12, 6, 'bridge');
  map = fillRectKey(map, groundId, 13, 6, 16, 6, 'path');
  map = fillRectKey(map, groundId, 16, 6, 16, 9, 'path');
  map = fillRectKey(map, groundId, 16, 9, 19, 9, 'path');

  // Cottage #1 (north-west)
  map = fillRectKey(map, groundId, 3, 2, 6, 3, 'house_roof');
  map = fillRectKey(map, groundId, 3, 4, 6, 4, 'stone_wall');
  map = setCell(map, propsId, 4, 4, 'door');
  map = setCell(map, groundId, 4, 5, 'path');
  map = setCell(map, groundId, 4, 6, 'path');

  // Watchtower outpost (east bank)
  map = fillRectKey(map, groundId, 15, 2, 17, 2, 'house_roof');
  map = fillRectKey(map, groundId, 15, 3, 17, 4, 'stone_wall');
  map = setCell(map, propsId, 16, 4, 'door');
  map = setCell(map, groundId, 16, 5, 'path');

  // Southern rocky cliff ridge
  map = fillRectKey(map, groundId, 0, 12, 7, 13, 'cliff');

  // Trees & wildflowers & torches & hidden treasure chest
  const trees: readonly [number, number][] = [
    [0, 0], [1, 0], [2, 0], [8, 0], [9, 1], [1, 2], [0, 3],
    [14, 0], [18, 0], [19, 1], [19, 3], [18, 12], [19, 12],
    [2, 9], [3, 10], [8, 11], [14, 11], [15, 12],
  ];
  for (const [tx, ty] of trees) {
    map = setCell(map, propsId, tx, ty, 'tree');
  }

  const flowers: readonly [number, number][] = [
    [2, 5], [7, 4], [8, 8], [5, 9], [14, 8], [18, 6], [13, 2],
  ];
  for (const [fx, fy] of flowers) {
    map = setCell(map, propsId, fx, fy, 'flowers');
  }

  map = setCell(map, propsId, 10, 5, 'torch');
  map = setCell(map, propsId, 13, 5, 'torch');
  map = setCell(map, propsId, 8, 2, 'chest');

  map = rebuildCollisionLayer(map);

  map = addObject(map, objectsId, {
    name: 'Hero Spawn',
    type: 'player_spawn',
    x: 1,
    y: 7,
    properties: { facing: 'east' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Elder Rowan',
    type: 'npc',
    x: 5,
    y: 5,
    properties: { dialogue: 'Cross the bridge east to reach the Watchtower.' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Grove Chest',
    type: 'chest',
    x: 8,
    y: 2,
    properties: { loot: 'Silver Compass + 50g' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'East Road Exit',
    type: 'portal',
    x: 19,
    y: 9,
    properties: { targetMap: 'Harbor Watchtower' },
  }).map;

  return map;
}

/**
 * Starter Map 2: Sunken Crypt Floor 1 (20x14, Dungeon Cavern)
 */
export function createSunkenCryptMap(): TiledMap {
  let map = createBlankMap({
    id: 'starter-sunken-crypt',
    name: 'Sunken Crypt Floor 1',
    description: 'Ancient stone dungeon with lava chasm causeway, iron portcullis, spike gauntlet, and arcane altar.',
    tilesetId: 'dungeon',
    width: 20,
    height: 14,
    fillBaseGid: resolveTileGidByKey('dungeon', 'brick_wall'),
  });

  const groundId = 1;
  const propsId = 2;
  const objectsId = 4;

  // West entry hall
  map = fillRectKey(map, groundId, 1, 2, 7, 11, 'slate_floor');
  // Central lava chasm
  map = fillRectKey(map, groundId, 8, 1, 10, 12, 'lava');
  // Stone causeway bridge across lava
  map = fillRectKey(map, groundId, 8, 6, 10, 7, 'bridge');
  // East sanctum chamber
  map = fillRectKey(map, groundId, 11, 2, 18, 11, 'slate_floor');
  // Interior dividing wall with portcullis gate
  map = fillRectKey(map, groundId, 5, 2, 5, 11, 'brick_wall');
  map = setCell(map, groundId, 5, 6, 'slate_floor');
  map = setCell(map, propsId, 5, 6, 'gate');
  map = setCell(map, groundId, 5, 7, 'slate_floor');

  // Pillars lining the sanctum
  const pillars: readonly [number, number][] = [
    [12, 3], [16, 3], [12, 10], [16, 10], [2, 3], [2, 10],
  ];
  for (const [px, py] of pillars) {
    map = setCell(map, propsId, px, py, 'pillar');
  }

  // Spikes hazard corridor
  map = setCell(map, propsId, 6, 4, 'spikes');
  map = setCell(map, propsId, 6, 9, 'spikes');
  map = setCell(map, propsId, 13, 6, 'spikes');
  map = setCell(map, propsId, 13, 7, 'spikes');

  // Arcane altar, golden key, loot chest, torches, descending stairs
  map = setCell(map, propsId, 16, 6, 'altar');
  map = setCell(map, propsId, 3, 2, 'key');
  map = setCell(map, propsId, 17, 3, 'chest');
  map = setCell(map, propsId, 17, 10, 'stairs');

  const torches: readonly [number, number][] = [
    [1, 5], [1, 8], [7, 5], [7, 8], [11, 5], [11, 8], [18, 5], [18, 8],
  ];
  for (const [tx, ty] of torches) {
    map = setCell(map, propsId, tx, ty, 'torch');
  }

  map = rebuildCollisionLayer(map);

  map = addObject(map, objectsId, {
    name: 'Crypt Entrance',
    type: 'player_spawn',
    x: 2,
    y: 6,
    properties: { floor: 'B1' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Skeleton Warden',
    type: 'enemy',
    x: 14,
    y: 6,
    properties: { hp: '120', patrol: 'sanctum' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Runic Crystal Altar',
    type: 'sign',
    x: 16,
    y: 6,
    properties: { inscription: 'Offer the Golden Key to unseal Floor 2.' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Vault Chest',
    type: 'chest',
    x: 17,
    y: 3,
    properties: { loot: 'Obsidian Blade' },
  }).map;

  return map;
}

/**
 * Starter Map 3: Harbor Watchtower (20x14, Overworld RPG Terrain)
 */
export function createHarborWatchtowerMap(): TiledMap {
  let map = createBlankMap({
    id: 'starter-harbor-watchtower',
    name: 'Harbor Watchtower',
    description: 'Coastal cliff fortress overlooking deep harbor waters with wooden dock pier and signal torches.',
    tilesetId: 'overworld',
    width: 20,
    height: 14,
    fillBaseGid: resolveTileGidByKey('overworld', 'grass'),
  });

  const groundId = 1;
  const propsId = 2;
  const objectsId = 4;

  // Southern & eastern harbor waters
  map = fillRectKey(map, groundId, 0, 9, 19, 13, 'water');
  map = fillRectKey(map, groundId, 15, 6, 19, 8, 'water');

  // Coastal cliff wall along shore
  map = fillRectKey(map, groundId, 0, 8, 6, 8, 'cliff');
  map = fillRectKey(map, groundId, 10, 8, 14, 8, 'cliff');

  // Wooden pier jutting out into harbor
  map = fillRectKey(map, groundId, 7, 8, 9, 8, 'path');
  map = fillRectKey(map, groundId, 8, 9, 8, 12, 'bridge');
  map = fillRectKey(map, groundId, 7, 11, 9, 11, 'bridge');

  // Winding path from west hills to tower and pier
  map = fillRectKey(map, groundId, 0, 5, 8, 5, 'path');
  map = fillRectKey(map, groundId, 8, 5, 8, 8, 'path');
  map = fillRectKey(map, groundId, 8, 4, 12, 4, 'path');

  // Fortified Stone Watchtower
  map = fillRectKey(map, groundId, 11, 1, 14, 1, 'house_roof');
  map = fillRectKey(map, groundId, 11, 2, 14, 3, 'stone_wall');
  map = setCell(map, propsId, 12, 3, 'door');

  // Pine grove, flowers, supply chest, signal torches
  const trees: readonly [number, number][] = [
    [0, 0], [1, 0], [2, 1], [4, 0], [5, 1], [17, 1], [18, 2], [1, 3],
  ];
  for (const [tx, ty] of trees) {
    map = setCell(map, propsId, tx, ty, 'tree');
  }
  const flowers: readonly [number, number][] = [
    [3, 6], [6, 3], [10, 6], [15, 3],
  ];
  for (const [fx, fy] of flowers) {
    map = setCell(map, propsId, fx, fy, 'flowers');
  }

  map = setCell(map, propsId, 10, 2, 'torch');
  map = setCell(map, propsId, 15, 2, 'torch');
  map = setCell(map, propsId, 7, 10, 'torch');
  map = setCell(map, propsId, 14, 6, 'chest');

  map = rebuildCollisionLayer(map);

  map = addObject(map, objectsId, {
    name: 'Pier Landing',
    type: 'player_spawn',
    x: 8,
    y: 12,
    properties: { vessel: 'Coastal Skiff' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Harbor Master Mira',
    type: 'npc',
    x: 9,
    y: 7,
    properties: { dialogue: 'Keep the watchtower torches lit before dusk!' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Signal Brazier',
    type: 'campfire',
    x: 10,
    y: 2,
    properties: { state: 'lit' },
  }).map;
  map = addObject(map, objectsId, {
    name: 'Supply Cache',
    type: 'chest',
    x: 14,
    y: 6,
    properties: { loot: 'Lantern Oil ×3' },
  }).map;

  return map;
}

export function createDefaultWorkspaceState(): TiledWorkspaceState {
  const emerald = createEmeraldVillageMap();
  const crypt = createSunkenCryptMap();
  const harbor = createHarborWatchtowerMap();
  return {
    version: 1,
    activeMapId: emerald.id,
    maps: [emerald, crypt, harbor],
  };
}
