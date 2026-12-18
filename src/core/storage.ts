import { createDefaultWorkspaceState } from './presets';
import type { TiledMap, TiledWorkspaceState } from './tilemap';
import { isTilesetId } from './tilesets';

export const TILED_STORAGE_KEY = 'tiled.nimi.workspace.v1';

function isValidMap(candidate: unknown): candidate is TiledMap {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false;
  const obj = candidate as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.length > 0 &&
    typeof obj.name === 'string' &&
    isTilesetId(obj.tilesetId) &&
    typeof obj.width === 'number' &&
    obj.width >= 4 &&
    typeof obj.height === 'number' &&
    obj.height >= 4 &&
    Array.isArray(obj.layers) &&
    obj.layers.length > 0
  );
}

export function loadWorkspaceState(): TiledWorkspaceState {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return createDefaultWorkspaceState();
  }

  try {
    const raw = window.localStorage.getItem(TILED_STORAGE_KEY);
    if (!raw) return createDefaultWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<TiledWorkspaceState>;
    if (!parsed || !Array.isArray(parsed.maps)) {
      return createDefaultWorkspaceState();
    }
    const validMaps = parsed.maps.filter(isValidMap);
    if (validMaps.length === 0) {
      return createDefaultWorkspaceState();
    }
    const activeMapId =
      typeof parsed.activeMapId === 'string' && validMaps.some((m) => m.id === parsed.activeMapId)
        ? parsed.activeMapId
        : validMaps[0]!.id;
    return {
      version: 1,
      activeMapId,
      maps: validMaps,
    };
  } catch {
    return createDefaultWorkspaceState();
  }
}

export function saveWorkspaceState(state: TiledWorkspaceState): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(TILED_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-browsing exceptions gracefully.
  }
}
