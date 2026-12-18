import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import { describe, expect, it, vi } from 'vitest';
import { createDefaultWorkspaceState } from '@/core/presets';
import {
  dispatchTiledIntegrationOperation,
  exportMapTmjSnapshot,
  MAPS_EXPORT_TMJ_OP,
  MAPS_LIST_OP,
  resolveTiledIntegrationProvider,
  selectMapsListSnapshot,
  serveTiledIntegrationScope,
  TILED_INTEGRATION_ID,
  TILED_INTEGRATION_OPERATIONS,
} from './maps-provider';

describe('io.github.nimiplatform.tiled.maps.v1 integration provider', () => {
  it('declares strict read-only non-retrying operations', () => {
    expect(TILED_INTEGRATION_ID).toBe('io.github.nimiplatform.tiled.maps.v1');
    expect(TILED_INTEGRATION_OPERATIONS.map((op) => op.name)).toEqual([
      MAPS_LIST_OP,
      MAPS_EXPORT_TMJ_OP,
    ]);
    for (const op of TILED_INTEGRATION_OPERATIONS) {
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
      expect(op.effect).toBe('read');
    }
  });

  it('lists local maps with search/limit and exports valid .tmj JSON', () => {
    const state = createDefaultWorkspaceState();
    const listAll = selectMapsListSnapshot(state);
    expect(listAll.totalMaps).toBe(3);
    expect(listAll.returnedMaps).toBe(3);

    const filtered = selectMapsListSnapshot(state, { search: 'crypt', limit: 1 });
    expect(filtered.totalMaps).toBe(1);
    expect(filtered.maps[0]?.name).toBe('Sunken Crypt Floor 1');

    const exported = exportMapTmjSnapshot(state, { mapId: filtered.maps[0]!.mapId });
    expect(exported.tilesetId).toBe('dungeon');
    const parsedTmj = JSON.parse(exported.tmjJson) as { type: string; version: string; width: number };
    expect(parsedTmj.type).toBe('map');
    expect(parsedTmj.version).toBe('1.10');
    expect(parsedTmj.width).toBe(20);

    expect(() => exportMapTmjSnapshot(state, { mapId: 'missing-id' })).toThrow(
      'TILED_MAP_NOT_FOUND',
    );
  });

  it('dispatches provider operations and runs full register/poll/complete/unregister lifecycle', async () => {
    const state = createDefaultWorkspaceState();
    const store = { readState: () => state };

    const directResult = dispatchTiledIntegrationOperation(
      store,
      MAPS_LIST_OP,
      JSON.stringify({ limit: 2 }),
    ) as { returnedMaps: number };
    expect(directResult.returnedMaps).toBe(2);

    const controller = new AbortController();
    let pollCount = 0;

    const registerProvider = vi.fn().mockResolvedValue({ targetRef: 'ref-tiled-1' });
    const completeProvider = vi.fn().mockResolvedValue(undefined);
    const unregisterProvider = vi.fn().mockResolvedValue(undefined);
    const pollProvider = vi.fn().mockImplementation(async () => {
      pollCount += 1;
      if (pollCount === 1) {
        return {
          calls: [
            {
              callId: 'call-1',
              targetRef: 'ref-tiled-1',
              operation: MAPS_EXPORT_TMJ_OP,
              inputJson: '{}',
            },
          ],
        };
      }
      controller.abort();
      return { calls: [] };
    });

    const provider: NimiAppIntegrationProvider = {
      registerProvider,
      unregisterProvider,
      pollProvider,
      completeProvider,
    };

    await serveTiledIntegrationScope(provider, store, controller.signal);

    expect(registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationId: TILED_INTEGRATION_ID,
      }),
    );
    expect(completeProvider).toHaveBeenCalledTimes(1);
    const completionArg = completeProvider.mock.calls[0]?.[0] as {
      callId: string;
      resultJson: string;
      errorCode: string;
    };
    expect(completionArg.callId).toBe('call-1');
    expect(completionArg.errorCode).toBe('');
    const payload = JSON.parse(completionArg.resultJson) as { name: string; tmjJson: string };
    expect(payload.name).toBe('Emerald Village Outskirts');
    expect(JSON.parse(payload.tmjJson).version).toBe('1.10');
    expect(unregisterProvider).toHaveBeenCalledWith({ targetRef: 'ref-tiled-1' });
  });

  it('resolves scope.client.integration directly and returns null when absent', () => {
    const fakeProvider = {
      registerProvider: vi.fn(),
      unregisterProvider: vi.fn(),
      pollProvider: vi.fn(),
      completeProvider: vi.fn(),
    };
    const scopeWithProvider = {
      signal: new AbortController().signal,
      client: { integration: fakeProvider },
    };
    const scopeWithoutProvider = {
      signal: new AbortController().signal,
      client: {},
    };
    expect(resolveTiledIntegrationProvider(scopeWithProvider as never)).toBe(fakeProvider);
    expect(resolveTiledIntegrationProvider(scopeWithoutProvider as never)).toBeNull();
  });
});
