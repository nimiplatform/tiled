import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import { exportMapToTmj } from '@/core/formats';
import { loadWorkspaceState } from '@/core/storage';
import { countMapObjects, type TiledWorkspaceState } from '@/core/tilemap';

export const TILED_INTEGRATION_ID = 'io.github.nimiplatform.tiled.maps.v1';
export const TILED_INTEGRATION_DISPLAY_NAME = 'Tiled · 2D Tilemaps';
export const MAPS_LIST_OP = 'maps.list';
export const MAPS_EXPORT_TMJ_OP = 'maps.export_tmj';

export interface MapsListInput {
  readonly search?: string;
  readonly limit?: number;
}

export interface MapsListOutput {
  readonly totalMaps: number;
  readonly returnedMaps: number;
  readonly activeMapId: string;
  readonly maps: readonly {
    readonly mapId: string;
    readonly name: string;
    readonly tilesetId: string;
    readonly width: number;
    readonly height: number;
    readonly tileSize: number;
    readonly layerCount: number;
    readonly objectCount: number;
    readonly updatedAt: string;
  }[];
}

export interface MapsExportTmjInput {
  readonly mapId?: string;
}

export interface MapsExportTmjOutput {
  readonly mapId: string;
  readonly name: string;
  readonly tilesetId: string;
  readonly width: number;
  readonly height: number;
  readonly layerCount: number;
  readonly objectCount: number;
  readonly tmjJson: string;
}

const MAPS_LIST_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    search: { type: 'string', maxLength: 128 },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const MAPS_LIST_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalMaps: { type: 'integer' },
    returnedMaps: { type: 'integer' },
    activeMapId: { type: 'string' },
    maps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          mapId: { type: 'string' },
          name: { type: 'string' },
          tilesetId: { type: 'string' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          tileSize: { type: 'integer' },
          layerCount: { type: 'integer' },
          objectCount: { type: 'integer' },
          updatedAt: { type: 'string' },
        },
        required: [
          'mapId',
          'name',
          'tilesetId',
          'width',
          'height',
          'tileSize',
          'layerCount',
          'objectCount',
          'updatedAt',
        ],
      },
    },
  },
  required: ['totalMaps', 'returnedMaps', 'activeMapId', 'maps'],
});

const MAPS_EXPORT_TMJ_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    mapId: { type: 'string', maxLength: 128 },
  },
});

const MAPS_EXPORT_TMJ_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    mapId: { type: 'string' },
    name: { type: 'string' },
    tilesetId: { type: 'string' },
    width: { type: 'integer' },
    height: { type: 'integer' },
    layerCount: { type: 'integer' },
    objectCount: { type: 'integer' },
    tmjJson: { type: 'string' },
  },
  required: ['mapId', 'name', 'tilesetId', 'width', 'height', 'layerCount', 'objectCount', 'tmjJson'],
});

export const TILED_INTEGRATION_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: MAPS_LIST_OP,
      displayName: 'List local Tiled maps',
      description:
        'Return local Tiled 2D tilemaps with dimensions, tileset IDs, layer counts, and RPG object counts.',
      inputSchemaJson: MAPS_LIST_INPUT_SCHEMA,
      outputSchemaJson: MAPS_LIST_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: MAPS_EXPORT_TMJ_OP,
      displayName: 'Export a Tiled map as .tmj JSON',
      description:
        'Export a local Tiled map in standard Tiled 1.10 JSON (.tmj) format ready for Godot, Phaser, Unity, or Tiled.',
      inputSchemaJson: MAPS_EXPORT_TMJ_INPUT_SCHEMA,
      outputSchemaJson: MAPS_EXPORT_TMJ_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

export interface TiledWorkspaceStoreAdapter {
  readonly readState: () => TiledWorkspaceState;
}

export function selectMapsListSnapshot(
  state: TiledWorkspaceState,
  filter: MapsListInput = {},
): MapsListOutput {
  const needle = filter.search?.trim().toLowerCase() ?? '';
  const limit =
    typeof filter.limit === 'number' && Number.isFinite(filter.limit) && filter.limit > 0
      ? Math.min(100, Math.floor(filter.limit))
      : 50;

  const summarized = state.maps.map((map) => ({
    mapId: map.id,
    name: map.name,
    tilesetId: map.tilesetId,
    width: map.width,
    height: map.height,
    tileSize: map.tileSize,
    layerCount: map.layers.length,
    objectCount: countMapObjects(map),
    updatedAt: map.updatedAt,
  }));

  const matched = summarized.filter((entry) => {
    if (!needle) return true;
    const hay = `${entry.name} ${entry.tilesetId} ${entry.mapId}`.toLowerCase();
    return hay.includes(needle);
  });

  const sliced = matched.slice(0, limit);
  return {
    totalMaps: matched.length,
    returnedMaps: sliced.length,
    activeMapId: state.activeMapId,
    maps: sliced,
  };
}

export function exportMapTmjSnapshot(
  state: TiledWorkspaceState,
  input: MapsExportTmjInput = {},
): MapsExportTmjOutput {
  const requestedId = input.mapId?.trim();
  const map = requestedId
    ? state.maps.find((m) => m.id === requestedId)
    : (state.maps.find((m) => m.id === state.activeMapId) ?? state.maps[0]);

  if (!map) {
    throw new Error('TILED_MAP_NOT_FOUND');
  }

  return {
    mapId: map.id,
    name: map.name,
    tilesetId: map.tilesetId,
    width: map.width,
    height: map.height,
    layerCount: map.layers.length,
    objectCount: countMapObjects(map),
    tmjJson: exportMapToTmj(map),
  };
}

export function dispatchTiledIntegrationOperation(
  store: TiledWorkspaceStoreAdapter,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim()) {
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('TILED_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('TILED_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === MAPS_LIST_OP) {
    return selectMapsListSnapshot(store.readState(), {
      search: typeof obj.search === 'string' ? obj.search : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  if (operation === MAPS_EXPORT_TMJ_OP) {
    return exportMapTmjSnapshot(store.readState(), {
      mapId: typeof obj.mapId === 'string' ? obj.mapId : undefined,
    });
  }

  throw new Error('TILED_UNSUPPORTED_OPERATION');
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without importing runtime code from `@nimiplatform/sdk`.
 */
export function resolveTiledIntegrationProvider(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand runtime check helper for integration setup, intentionally omitting `action`
 * because `NimiRequireRuntimeAction` does not declare an integration action.
 */
export async function requireTiledIntegrationRuntime(options: {
  readonly silent?: boolean;
  readonly signal?: AbortSignal;
} = {}): Promise<NimiRequireRuntimeResult> {
  return requireNimiRuntime({
    feature: 'Tiled Maps Integration',
    ...(options.silent !== undefined ? { silent: options.silent } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

export async function serveTiledIntegrationScope(
  provider: NimiAppIntegrationProvider,
  store: TiledWorkspaceStoreAdapter,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: TILED_INTEGRATION_ID,
    displayName: TILED_INTEGRATION_DISPLAY_NAME,
    skill:
      'List local Tiled 2D game tilemaps with layer/object metadata and export authentic Tiled .tmj JSON maps.',
    operations: [...TILED_INTEGRATION_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25_000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('TILED_TARGET_MISMATCH');
          }
          const payload = dispatchTiledIntegrationOperation(
            store,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^TILED_[A-Z_]+$/u.test(cause.message)
              ? cause.message
              : 'TILED_OPERATION_FAILED';
        }

        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Passively attaches to `<nimi-shell>` and registers `io.github.nimiplatform.tiled.maps.v1`
 * whenever a connected Runtime scope provides `scope.client.integration`.
 */
export function attachTiledIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly store?: TiledWorkspaceStoreAdapter;
  } = {},
): () => void {
  const store: TiledWorkspaceStoreAdapter = options.store ?? {
    readState: () => loadWorkspaceState(),
  };

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveTiledIntegrationProvider(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveTiledIntegrationScope(provider, store, controller.signal)
      .catch(() => {
        // Provider unavailable or integration.provide not active on this session.
      })
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
