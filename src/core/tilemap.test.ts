import { describe, expect, it } from 'vitest';
import { createDefaultWorkspaceState } from './presets';
import {
  addLayer,
  addObject,
  createBlankMap,
  createEmptyHistory,
  eraseTile,
  floodFillTiles,
  getTileAt,
  MAX_HISTORY_STEPS,
  paintTile,
  pickTileAt,
  pushMapHistory,
  rebuildCollisionLayer,
  rectFillTiles,
  redoMapHistory,
  removeLayer,
  reorderLayer,
  resizeMap,
  setLayerOpacity,
  toggleLayerLock,
  toggleLayerVisibility,
  undoMapHistory,
  type TileLayer,
} from './tilemap';
import { resolveTileGidByKey } from './tilesets';

describe('tilemap core engine', () => {
  it('paints tiles, respects locked layers, and performs rect fill and flood fill', () => {
    let map = createBlankMap({
      name: 'Test Map',
      tilesetId: 'overworld',
      width: 10,
      height: 8,
      fillBaseGid: 1,
    });

    // Stamp paint
    map = paintTile(map, 1, 2, 3, 3);
    expect(getTileAt(map.layers[0] as TileLayer, map.width, 2, 3)).toBe(3);

    // Rectangle fill (including reversed corners)
    map = rectFillTiles(map, 1, 5, 5, 3, 4, 5);
    for (let y = 4; y <= 5; y += 1) {
      for (let x = 3; x <= 5; x += 1) {
        expect(getTileAt(map.layers[0] as TileLayer, map.width, x, y)).toBe(5);
      }
    }

    // Flood fill the enclosed wall rectangle (5 -> 2)
    map = floodFillTiles(map, 1, 4, 4, 2);
    for (let y = 4; y <= 5; y += 1) {
      for (let x = 3; x <= 5; x += 1) {
        expect(getTileAt(map.layers[0] as TileLayer, map.width, x, y)).toBe(2);
      }
    }
    // Outside cell stays grass (1)
    expect(getTileAt(map.layers[0] as TileLayer, map.width, 0, 0)).toBe(1);

    // Lock prevents edits
    map = toggleLayerLock(map, 1);
    const lockedAttempt = paintTile(map, 1, 0, 0, 9);
    expect(getTileAt(lockedAttempt.layers[0] as TileLayer, map.width, 0, 0)).toBe(1);
  });

  it('supports eraser, eyedropper, objects, layer reorder/visibility/opacity, and collision sync', () => {
    let map = createBlankMap({
      name: 'Layer Ops',
      tilesetId: 'overworld',
      width: 8,
      height: 6,
      fillBaseGid: 1,
    });

    const waterGid = resolveTileGidByKey('overworld', 'water');
    const bridgeGid = resolveTileGidByKey('overworld', 'bridge');
    map = paintTile(map, 1, 1, 1, waterGid);
    map = paintTile(map, 2, 1, 1, bridgeGid);

    // Eyedropper picks top visible non-collision tile first
    expect(pickTileAt(map, 2, 1, 1)?.gid).toBe(bridgeGid);

    // Collision sync marks water solid unless overridden by bridge
    map = paintTile(map, 1, 2, 1, waterGid);
    map = rebuildCollisionLayer(map);
    const colLayer = map.layers[2] as TileLayer;
    expect(getTileAt(colLayer, map.width, 1, 1)).toBe(0); // bridge over water is walkable
    expect(getTileAt(colLayer, map.width, 2, 1)).toBe(1); // pure water is solid

    // Erase prop tile
    map = eraseTile(map, 2, 1, 1);
    expect(getTileAt(map.layers[1] as TileLayer, map.width, 1, 1)).toBe(0);

    // Add & erase object
    const added = addObject(map, 4, { name: 'Spawn', type: 'player_spawn', x: 3, y: 2 });
    map = added.map;
    expect(added.object.x).toBe(3);
    map = eraseTile(map, 4, 3, 2);
    const objLayer = map.layers.find((l) => l.kind === 'objectgroup');
    expect(objLayer?.kind === 'objectgroup' ? objLayer.objects.length : -1).toBe(0);

    // Add, reorder, hide, adjust opacity, remove layer
    const addedLayer = addLayer(map, 'tilelayer', 'Foreground');
    map = addedLayer.map;
    expect(map.layers.length).toBe(5);
    map = toggleLayerVisibility(map, addedLayer.layer.id);
    map = setLayerOpacity(map, addedLayer.layer.id, 0.5);
    expect(map.layers[4]?.visible).toBe(false);
    expect(map.layers[4]?.opacity).toBe(0.5);

    map = reorderLayer(map, addedLayer.layer.id, 'down');
    expect(map.layers[3]?.id).toBe(addedLayer.layer.id);
    map = removeLayer(map, addedLayer.layer.id);
    expect(map.layers.length).toBe(4);

    // Resize preserves existing tile data
    map = resizeMap(map, 12, 10);
    expect(map.width).toBe(12);
    expect(map.height).toBe(10);
    expect(getTileAt(map.layers[0] as TileLayer, map.width, 2, 1)).toBe(waterGid);
  });

  it('maintains a 30-step undo/redo history stack', () => {
    let map = createBlankMap({
      name: 'History Test',
      tilesetId: 'overworld',
      width: 10,
      height: 10,
      fillBaseGid: 1,
    });
    let history = createEmptyHistory();

    for (let step = 1; step <= 35; step += 1) {
      history = pushMapHistory(history, map);
      map = paintTile(map, 1, step % 10, Math.floor(step / 10), (step % 11) + 1);
    }

    expect(history.past.length).toBe(MAX_HISTORY_STEPS);

    const beforeUndoGid = getTileAt(map.layers[0] as TileLayer, map.width, 35 % 10, 3);
    const undone = undoMapHistory(history, map);
    expect(undone.history.past.length).toBe(MAX_HISTORY_STEPS - 1);
    expect(undone.history.future.length).toBe(1);
    expect(getTileAt(undone.map.layers[0] as TileLayer, map.width, 35 % 10, 3)).not.toBe(
      beforeUndoGid,
    );

    const redone = redoMapHistory(undone.history, undone.map);
    expect(getTileAt(redone.map.layers[0] as TileLayer, map.width, 35 % 10, 3)).toBe(beforeUndoGid);
    expect(redone.history.future.length).toBe(0);
  });

  it('preloads 3 handcrafted starter maps with objects and layers', () => {
    const ws = createDefaultWorkspaceState();
    expect(ws.maps.length).toBe(3);
    expect(ws.maps.map((m) => m.name)).toEqual([
      'Emerald Village Outskirts',
      'Sunken Crypt Floor 1',
      'Harbor Watchtower',
    ]);
    for (const m of ws.maps) {
      expect(m.width).toBe(20);
      expect(m.height).toBe(14);
      expect(m.layers.length).toBe(4);
      const objLayer = m.layers.find((l) => l.kind === 'objectgroup');
      expect(objLayer?.kind === 'objectgroup' ? objLayer.objects.length : 0).toBeGreaterThanOrEqual(3);
    }
  });
});
