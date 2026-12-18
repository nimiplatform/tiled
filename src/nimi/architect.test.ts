import { describe, expect, it, vi } from 'vitest';
import { countMapObjects, getTileAt, type TileLayer } from '@/core/tilemap';
import { resolveTileGidByKey } from '@/core/tilesets';
import {
  compileAiLevelPlan,
  generateLevelWithAi,
  LEVEL_ARCHITECT_MAX_TOKENS,
  LEVEL_ARCHITECT_SLOT_ID,
  parseAiLevelPlan,
  SAMPLE_ARCHITECT_PROMPT,
} from './architect';
import type { RequireRuntimeFn } from './runtime';

const SAMPLE_AI_JSON = JSON.stringify({
  mapName: 'Riverside Outpost Camp',
  description: 'A 20x14 riverside RPG camp with winding dirt road, wooden bridge, stone watchtower, treasure chest, and 3 NPCs.',
  tileset: 'overworld',
  width: 20,
  height: 14,
  baseTile: 'grass',
  features: [
    { kind: 'river', axis: 'vertical', position: 10, width: 2, meander: 0, bridgeAt: 7 },
    { kind: 'road', from: [0, 7], to: [19, 7] },
    { kind: 'watchtower', x: 14, y: 2, w: 3, h: 3, hasDoor: true },
    { kind: 'tile', x: 16, y: 10, tile: 'chest', layer: 'props' },
    { kind: 'scatter', tile: 'tree', count: 10, layer: 'props' },
  ],
  objects: [
    { name: 'Hero Spawn', type: 'player_spawn', x: 1, y: 7 },
    { name: 'Camp Quartermaster', type: 'npc', x: 5, y: 6 },
    { name: 'Watchtower Scout', type: 'npc', x: 15, y: 6 },
  ],
});

describe('AI Level Architect parser, compiler & stream runner', () => {
  it('parses fenced JSON level plans and compiles them deterministically onto 4 layers', () => {
    const wrapped = `Here is your level design:\n\`\`\`json\n${SAMPLE_AI_JSON}\n\`\`\`\nEnjoy!`;
    const parsed = parseAiLevelPlan(wrapped);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const map = compileAiLevelPlan(parsed.plan);
    expect(map.name).toBe('Riverside Outpost Camp');
    expect(map.tilesetId).toBe('overworld');
    expect(map.width).toBe(20);
    expect(map.height).toBe(14);
    expect(map.layers.length).toBe(4);
    expect(countMapObjects(map)).toBe(3);

    const ground = map.layers[0] as TileLayer;
    const props = map.layers[1] as TileLayer;
    const collision = map.layers[2] as TileLayer;

    // River at x=10,y=1 is water & blocked in collision
    expect(getTileAt(ground, map.width, 10, 1)).toBe(resolveTileGidByKey('overworld', 'water'));
    expect(getTileAt(collision, map.width, 10, 1)).toBe(1);

    // Bridge at x=10,y=7 crosses river and is walkable in collision
    expect(getTileAt(ground, map.width, 10, 7)).toBe(resolveTileGidByKey('overworld', 'bridge'));
    expect(getTileAt(collision, map.width, 10, 7)).toBe(0);

    // Treasure chest prop at (16, 10)
    expect(getTileAt(props, map.width, 16, 10)).toBe(resolveTileGidByKey('overworld', 'chest'));
  });

  it('supports explicit groundGrid / propsGrid compilation', () => {
    const gridResponse = JSON.stringify({
      mapName: 'Mini Crypt Arena',
      tileset: 'dungeon',
      width: 8,
      height: 8,
      groundGrid: [
        ['brick_wall', 'brick_wall', 'brick_wall', 'brick_wall', 'brick_wall', 'brick_wall', 'brick_wall', 'brick_wall'],
        ['brick_wall', 'slate_floor', 'slate_floor', 'lava', 'bridge', 'slate_floor', 'slate_floor', 'brick_wall'],
      ],
      objects: [{ name: 'Boss Spawn', type: 'enemy', x: 5, y: 1 }],
    });

    const parsed = parseAiLevelPlan(gridResponse);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const map = compileAiLevelPlan(parsed.plan);
    const ground = map.layers[0] as TileLayer;
    expect(getTileAt(ground, map.width, 3, 1)).toBe(resolveTileGidByKey('dungeon', 'lava'));
    expect(getTileAt(ground, map.width, 4, 1)).toBe(resolveTileGidByKey('dungeon', 'bridge'));
    expect(countMapObjects(map)).toBe(1);
  });

  it('rejects malformed or empty AI responses cleanly', () => {
    expect(parseAiLevelPlan('Not JSON at all').ok).toBe(false);
    expect(parseAiLevelPlan('{"mapName": "Empty"}').ok).toBe(false);
  });

  it('streams via requireNimiRuntime with slotId=level_architect and maxTokens=2800', async () => {
    const streamTurnMock = vi.fn().mockResolvedValue({
      cancel: vi.fn().mockResolvedValue(undefined),
      async *[Symbol.asyncIterator]() {
        yield { type: 'delta', text: '```json\n' };
        yield { type: 'delta', text: SAMPLE_AI_JSON };
        yield { type: 'delta', text: '\n```' };
        yield { type: 'completed' };
      },
    });

    const requireRuntimeFn: RequireRuntimeFn = vi.fn().mockResolvedValue({
      ok: true,
      scope: {
        signal: new AbortController().signal,
        client: {
          ai: {
            text: {
              streamTurn: streamTurnMock,
            },
          },
        },
      },
    });

    const outcome = await generateLevelWithAi({
      prompt: SAMPLE_ARCHITECT_PROMPT,
      activeTilesetId: 'overworld',
      existingMapNames: ['Emerald Village Outskirts'],
      requireRuntimeFn,
    });

    expect(requireRuntimeFn).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'AI Level Architect',
        slotId: LEVEL_ARCHITECT_SLOT_ID,
      }),
    );
    expect(streamTurnMock).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: LEVEL_ARCHITECT_SLOT_ID },
        maxTokens: LEVEL_ARCHITECT_MAX_TOKENS,
      }),
    );
    expect(outcome.status).toBe('completed');
    if (outcome.status === 'completed') {
      expect(outcome.compiledMap.name).toBe('Riverside Outpost Camp');
      expect(countMapObjects(outcome.compiledMap)).toBe(3);
    }
  });
});
