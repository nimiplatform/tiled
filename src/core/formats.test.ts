import { describe, expect, it } from 'vitest';
import {
  exportMapToPngDataUrl,
  exportMapToTmj,
  exportMapToTmx,
  importMapFromText,
  importMapFromTmj,
  importMapFromTmx,
} from './formats';
import { createEmeraldVillageMap, createSunkenCryptMap } from './presets';
import type { ObjectLayer, TileLayer } from './tilemap';

describe('Tiled .tmj JSON and .tmx XML formats', () => {
  it('exports and re-imports authentic Tiled .tmj JSON losslessly', () => {
    const original = createEmeraldVillageMap();
    const tmjText = exportMapToTmj(original);
    const raw = JSON.parse(tmjText) as Record<string, unknown>;

    // Standard Tiled 1.10 JSON format fields
    expect(raw.type).toBe('map');
    expect(raw.version).toBe('1.10');
    expect(raw.orientation).toBe('orthogonal');
    expect(raw.renderorder).toBe('right-down');
    expect(raw.width).toBe(20);
    expect(raw.height).toBe(14);
    expect(raw.tilewidth).toBe(16);
    expect(raw.tileheight).toBe(16);
    expect(Array.isArray(raw.tilesets)).toBe(true);
    expect(Array.isArray(raw.layers)).toBe(true);

    const restored = importMapFromTmj(tmjText);
    expect(restored.name).toBe(original.name);
    expect(restored.tilesetId).toBe(original.tilesetId);
    expect(restored.width).toBe(original.width);
    expect(restored.height).toBe(original.height);
    expect(restored.layers.length).toBe(original.layers.length);

    expect((restored.layers[0] as TileLayer).data).toEqual((original.layers[0] as TileLayer).data);
    expect((restored.layers[1] as TileLayer).data).toEqual((original.layers[1] as TileLayer).data);
    expect((restored.layers[2] as TileLayer).data).toEqual((original.layers[2] as TileLayer).data);

    const origObjects = (original.layers[3] as ObjectLayer).objects;
    const restoredObjects = (restored.layers[3] as ObjectLayer).objects;
    expect(restoredObjects.length).toBe(origObjects.length);
    expect(restoredObjects[0]).toMatchObject({
      name: origObjects[0]!.name,
      type: origObjects[0]!.type,
      x: origObjects[0]!.x,
      y: origObjects[0]!.y,
    });
  });

  it('exports and re-imports authentic Tiled .tmx XML losslessly', () => {
    const original = createSunkenCryptMap();
    const tmxXml = exportMapToTmx(original);

    expect(tmxXml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(tmxXml).toContain('<map version="1.10"');
    expect(tmxXml).toContain('orientation="orthogonal"');
    expect(tmxXml).toContain('<data encoding="csv">');
    expect(tmxXml).toContain('<objectgroup');

    const restored = importMapFromTmx(tmxXml);
    expect(restored.name).toBe(original.name);
    expect(restored.tilesetId).toBe('dungeon');
    expect(restored.width).toBe(original.width);
    expect(restored.height).toBe(original.height);
    expect((restored.layers[0] as TileLayer).data).toEqual((original.layers[0] as TileLayer).data);
    expect((restored.layers[1] as TileLayer).data).toEqual((original.layers[1] as TileLayer).data);

    const origObjects = (original.layers[3] as ObjectLayer).objects;
    const restoredObjects = (restored.layers[3] as ObjectLayer).objects;
    expect(restoredObjects.length).toBe(origObjects.length);
    expect(restoredObjects[2]?.properties.inscription).toBe(
      origObjects[2]?.properties.inscription,
    );
  });

  it('auto-detects .tmj vs .tmx text and exports PNG minimap data URL', () => {
    const map = createEmeraldVillageMap();
    const fromJson = importMapFromText(exportMapToTmj(map), 'village.tmj');
    const fromXml = importMapFromText(exportMapToTmx(map), 'village.tmx');
    expect(fromJson.name).toBe(map.name);
    expect(fromXml.name).toBe(map.name);

    const pngUrl = exportMapToPngDataUrl(map, 8);
    expect(pngUrl.startsWith('data:image/png;base64,')).toBe(true);
  });
});
