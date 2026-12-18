import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  FileCode2,
  FileJson,
  FilePlus2,
  Grid,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Moon,
  PaintBucket,
  Pipette,
  Redo2,
  ShieldAlert,
  Sparkles,
  Square,
  Stamp,
  Sun,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  exportMapToPngDataUrl,
  exportMapToTmj,
  exportMapToTmx,
  importMapFromText,
} from '@/core/formats';
import { loadWorkspaceState, saveWorkspaceState } from '@/core/storage';
import {
  addLayer,
  addObject,
  createBlankMap,
  createEmptyHistory,
  eraseTile,
  findObjectAt,
  floodFillTiles,
  getFirstObjectLayer,
  getFirstTileLayer,
  getLayerById,
  OBJECT_KIND_META,
  paintTilesBatch,
  pickTileAt,
  pushMapHistory,
  rebuildCollisionLayer,
  rectFillTiles,
  redoMapHistory,
  removeLayer,
  removeObject,
  reorderLayer,
  resizeMap,
  setLayerOpacity,
  toggleLayerLock,
  toggleLayerVisibility,
  undoMapHistory,
  updateObject,
  type EditorTool,
  type MapHistoryState,
  type MapObjectKind,
  type TiledMap,
  type TiledWorkspaceState,
} from '@/core/tilemap';
import { getTileByGid, getTileset, type TilesetId } from '@/core/tilesets';
import { attachTiledIntegrationProvider } from '@/nimi/maps-provider';
import {
  attachPassiveNimiLifecycle,
  type NimiShellElement,
  type RequireRuntimeFn,
} from '@/nimi/runtime';
import { AiArchitectDrawer } from './components/AiArchitectDrawer';
import { NewMapModal } from './components/NewMapModal';
import { RightInspectorDock } from './components/RightInspectorDock';
import { TiledLogo } from './components/TiledLogo';
import { TilemapViewport } from './components/TilemapViewport';

interface AppProps {
  readonly initialWorkspace?: TiledWorkspaceState;
  readonly requireRuntimeFn?: RequireRuntimeFn;
  readonly shell?: NimiShellElement | null;
}

const TOOL_ITEMS: readonly {
  readonly id: EditorTool;
  readonly label: string;
  readonly shortcut: string;
  readonly icon: typeof Stamp;
}[] = [
  { id: 'stamp', label: 'Tile Stamp', shortcut: 'B', icon: Stamp },
  { id: 'rect', label: 'Rectangle Fill', shortcut: 'R', icon: Square },
  { id: 'fill', label: 'Flood Fill Bucket', shortcut: 'G', icon: PaintBucket },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
  { id: 'object', label: 'Object Spawn Marker', shortcut: 'O', icon: MapPin },
];

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerDataUrlDownload(filename: string, dataUrl: string): void {
  if (!dataUrl) return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/gu, '-')
      .replace(/^-+|-+$/gu, '') || 'tiled-map'
  );
}

export default function App({ initialWorkspace, requireRuntimeFn, shell }: AppProps) {
  const [workspace, setWorkspace] = useState<TiledWorkspaceState>(
    () => initialWorkspace ?? loadWorkspaceState(),
  );
  const [historyByMap, setHistoryByMap] = useState<Record<string, MapHistoryState>>({});
  const [activeTool, setActiveTool] = useState<EditorTool>('stamp');
  const [selectedTileGid, setSelectedTileGid] = useState<number>(2);
  const [activeObjectKind, setActiveObjectKind] = useState<MapObjectKind>('npc');
  const [selectedObjectId, setSelectedObjectId] = useState<number | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showCollisionOverlay, setShowCollisionOverlay] = useState<boolean>(false);
  const [hoverCell, setHoverCell] = useState<{ readonly x: number; readonly y: number } | null>(null);
  const [aiDrawerOpen, setAiDrawerOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<'create' | 'resize' | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [themeOverride, setThemeOverride] = useState<'auto' | 'dark' | 'light'>('auto');

  const workspaceRef = useRef<TiledWorkspaceState>(workspace);
  workspaceRef.current = workspace;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeMap = useMemo(
    () =>
      workspace.maps.find((m) => m.id === workspace.activeMapId) ?? workspace.maps[0]!,
    [workspace],
  );

  const [activeLayerId, setActiveLayerId] = useState<number>(() => activeMap.layers[0]?.id ?? 1);

  // Keep activeLayerId valid when switching maps or deleting layers
  useEffect(() => {
    if (!activeMap.layers.some((layer) => layer.id === activeLayerId)) {
      setActiveLayerId(activeMap.layers[0]?.id ?? 1);
    }
  }, [activeMap, activeLayerId]);

  // Persist workspace to localStorage whenever maps or active map change
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  // Apply explicit theme override when toggled (default 'auto' defers to system surface_tone)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (themeOverride === 'auto') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', themeOverride);
    }
  }, [themeOverride]);

  // Passive Nimi v2 lifecycle & tiled.maps.v1 integration provider (zero startup prompts)
  useEffect(() => {
    const detachLifecycle = attachPassiveNimiLifecycle({ shell });
    const detachIntegration = attachTiledIntegrationProvider({
      shell,
      store: {
        readState: () => workspaceRef.current,
      },
    });
    return () => {
      detachLifecycle();
      detachIntegration();
    };
  }, [shell]);

  // Clear transient toast notice automatically
  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  const activeHistory = historyByMap[activeMap.id] ?? createEmptyHistory();

  const commitMapEdit = useCallback(
    (updater: (current: TiledMap) => TiledMap) => {
      setWorkspace((prev) => {
        const current = prev.maps.find((m) => m.id === prev.activeMapId) ?? prev.maps[0]!;
        const updated = updater(current);
        if (updated === current) return prev;
        setHistoryByMap((hist) => ({
          ...hist,
          [current.id]: pushMapHistory(hist[current.id] ?? createEmptyHistory(), current),
        }));
        return {
          ...prev,
          maps: prev.maps.map((m) => (m.id === current.id ? updated : m)),
        };
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setWorkspace((prev) => {
      const current = prev.maps.find((m) => m.id === prev.activeMapId) ?? prev.maps[0]!;
      const hist = historyByMap[current.id] ?? createEmptyHistory();
      if (hist.past.length === 0) return prev;
      const result = undoMapHistory(hist, current);
      setHistoryByMap((all) => ({ ...all, [current.id]: result.history }));
      return {
        ...prev,
        maps: prev.maps.map((m) => (m.id === current.id ? result.map : m)),
      };
    });
  }, [historyByMap]);

  const handleRedo = useCallback(() => {
    setWorkspace((prev) => {
      const current = prev.maps.find((m) => m.id === prev.activeMapId) ?? prev.maps[0]!;
      const hist = historyByMap[current.id] ?? createEmptyHistory();
      if (hist.future.length === 0) return prev;
      const result = redoMapHistory(hist, current);
      setHistoryByMap((all) => ({ ...all, [current.id]: result.history }));
      return {
        ...prev,
        maps: prev.maps.map((m) => (m.id === current.id ? result.map : m)),
      };
    });
  }, [historyByMap]);

  // Workstation keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        handleRedo();
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'b') setActiveTool('stamp');
      else if (key === 'r') setActiveTool('rect');
      else if (key === 'g') setActiveTool('fill');
      else if (key === 'e') setActiveTool('eraser');
      else if (key === 'i') setActiveTool('eyedropper');
      else if (key === 'o') setActiveTool('object');
      else if (key === '=' || key === '+') setZoomPercent((z) => Math.min(250, z + 25));
      else if (key === '-') setZoomPercent((z) => Math.max(50, z - 25));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const selectedObject = useMemo(() => {
    if (selectedObjectId === null) return null;
    for (const layer of activeMap.layers) {
      if (layer.kind === 'objectgroup') {
        const hit = layer.objects.find((o) => o.id === selectedObjectId);
        if (hit) return hit;
      }
    }
    return null;
  }, [activeMap, selectedObjectId]);

  const handlePaintStroke = useCallback(
    (cells: readonly { readonly x: number; readonly y: number }[], mode: 'paint' | 'erase') => {
      commitMapEdit((current) => {
        const layer = getLayerById(current, activeLayerId);
        if (!layer) return current;
        if (layer.kind === 'objectgroup') {
          if (mode === 'erase' && cells[0]) {
            return eraseTile(current, layer.id, cells[0].x, cells[0].y);
          }
          // Auto-target first tile layer if painting while object layer selected
          const fallbackTileLayer = getFirstTileLayer(current);
          if (!fallbackTileLayer) return current;
          return paintTilesBatch(
            current,
            fallbackTileLayer.id,
            cells,
            mode === 'erase' ? 0 : selectedTileGid,
          );
        }
        return paintTilesBatch(current, layer.id, cells, mode === 'erase' ? 0 : selectedTileGid);
      });
    },
    [activeLayerId, commitMapEdit, selectedTileGid],
  );

  const handleRectFill = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      commitMapEdit((current) => {
        const target =
          getLayerById(current, activeLayerId)?.kind === 'tilelayer'
            ? activeLayerId
            : (getFirstTileLayer(current)?.id ?? activeLayerId);
        return rectFillTiles(current, target, x0, y0, x1, y1, selectedTileGid);
      });
    },
    [activeLayerId, commitMapEdit, selectedTileGid],
  );

  const handleFloodFill = useCallback(
    (x: number, y: number) => {
      commitMapEdit((current) => {
        const target =
          getLayerById(current, activeLayerId)?.kind === 'tilelayer'
            ? activeLayerId
            : (getFirstTileLayer(current)?.id ?? activeLayerId);
        return floodFillTiles(current, target, x, y, selectedTileGid);
      });
    },
    [activeLayerId, commitMapEdit, selectedTileGid],
  );

  const handleEyedrop = useCallback(
    (x: number, y: number) => {
      const picked = pickTileAt(activeMap, activeLayerId, x, y);
      if (picked) {
        setSelectedTileGid(picked.gid);
        setActiveTool('stamp');
        const tile = getTileByGid(activeMap.tilesetId, picked.gid);
        setStatusNotice(`Sampled ${tile?.name ?? `GID #${picked.gid}`}`);
      }
    },
    [activeLayerId, activeMap],
  );

  const handleObjectCellClick = useCallback(
    (x: number, y: number) => {
      const existing = findObjectAt(activeMap, activeLayerId, x, y);
      if (existing) {
        setSelectedObjectId(existing.id);
        return;
      }
      const objLayer = getFirstObjectLayer(activeMap);
      if (!objLayer) return;
      let createdId: number | null = null;
      commitMapEdit((current) => {
        const res = addObject(current, objLayer.id, {
          name: OBJECT_KIND_META[activeObjectKind].defaultName,
          type: activeObjectKind,
          x,
          y,
        });
        createdId = res.object.id;
        return res.map;
      });
      if (createdId !== null) {
        setSelectedObjectId(createdId);
      }
      setActiveLayerId(objLayer.id);
    },
    [activeLayerId, activeMap, activeObjectKind, commitMapEdit],
  );

  const handleSelectMap = (mapId: string) => {
    setWorkspace((prev) => ({ ...prev, activeMapId: mapId }));
    setSelectedObjectId(null);
  };

  const handleDeleteCurrentMap = () => {
    if (workspace.maps.length <= 1) return;
    setWorkspace((prev) => {
      const remaining = prev.maps.filter((m) => m.id !== activeMap.id);
      return {
        ...prev,
        activeMapId: remaining[0]!.id,
        maps: remaining,
      };
    });
    setSelectedObjectId(null);
    setStatusNotice(`Removed map "${activeMap.name}".`);
  };

  const handleModalConfirm = (payload: {
    readonly name: string;
    readonly tilesetId: TilesetId;
    readonly width: number;
    readonly height: number;
  }) => {
    if (modalMode === 'create') {
      const newMap = createBlankMap({
        name: payload.name,
        tilesetId: payload.tilesetId,
        width: payload.width,
        height: payload.height,
        fillBaseGid: 1,
      });
      setWorkspace((prev) => ({
        ...prev,
        activeMapId: newMap.id,
        maps: [...prev.maps, newMap],
      }));
      setActiveLayerId(newMap.layers[0]?.id ?? 1);
      setSelectedObjectId(null);
      setStatusNotice(`Created "${newMap.name}" (${newMap.width}×${newMap.height}).`);
    } else if (modalMode === 'resize') {
      commitMapEdit((current) => resizeMap(current, payload.width, payload.height));
      setStatusNotice(`Resized "${activeMap.name}" to ${payload.width}×${payload.height}.`);
    }
  };

  const handleApplyAiMap = useCallback((compiledMap: TiledMap) => {
    setWorkspace((prev) => ({
      ...prev,
      activeMapId: compiledMap.id,
      maps: [...prev.maps, compiledMap],
    }));
    setActiveLayerId(compiledMap.layers[0]?.id ?? 1);
    setSelectedObjectId(null);
    setStatusNotice(`Built & loaded AI map "${compiledMap.name}".`);
  }, []);

  const handleExportTmj = () => {
    const content = exportMapToTmj(activeMap);
    triggerDownload(`${slugifyFilename(activeMap.name)}.tmj`, content, 'application/json');
    setExportMenuOpen(false);
    setStatusNotice(`Exported ${slugifyFilename(activeMap.name)}.tmj`);
  };

  const handleExportTmx = () => {
    const content = exportMapToTmx(activeMap);
    triggerDownload(`${slugifyFilename(activeMap.name)}.tmx`, content, 'application/xml');
    setExportMenuOpen(false);
    setStatusNotice(`Exported ${slugifyFilename(activeMap.name)}.tmx`);
  };

  const handleExportPng = () => {
    const dataUrl = exportMapToPngDataUrl(activeMap, 16);
    triggerDataUrlDownload(`${slugifyFilename(activeMap.name)}-minimap.png`, dataUrl);
    setExportMenuOpen(false);
    setStatusNotice(`Saved PNG minimap snapshot.`);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = importMapFromText(text, file.name);
      setWorkspace((prev) => ({
        ...prev,
        activeMapId: imported.id,
        maps: [...prev.maps, imported],
      }));
      setActiveLayerId(imported.layers[0]?.id ?? 1);
      setSelectedObjectId(null);
      setStatusNotice(`Imported "${imported.name}" (${imported.width}×${imported.height}).`);
    } catch (error) {
      setStatusNotice(
        error instanceof Error ? `Import failed: ${error.message}` : 'Import failed.',
      );
    }
  };

  const activeLayer = getLayerById(activeMap, activeLayerId);
  const selectedTileDef = getTileByGid(activeMap.tilesetId, selectedTileGid);
  const activeTileset = getTileset(activeMap.tilesetId);

  return (
    <div className="flex h-full w-full flex-col bg-[var(--tld-bg-deep)] text-[var(--tld-text)]">
      {/* TOP WORKSTATION TOOLBAR */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--tld-border)] bg-[var(--tld-surface)] px-3">
        {/* Brand & Map Switcher */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <TiledLogo className="h-6 w-6 shrink-0" />
            <span className="text-sm font-bold tracking-tight text-[var(--tld-text)]">Tiled</span>
          </div>

          <div className="h-5 w-px bg-[var(--tld-border)]" />

          <div className="flex items-center gap-1.5">
            <select
              value={activeMap.id}
              onChange={(e) => handleSelectMap(e.target.value)}
              aria-label="Active tilemap"
              className="tld-input max-w-48 truncate px-2 py-1 text-xs font-semibold"
            >
              {workspace.maps.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.width}×{m.height})
                </option>
              ))}
            </select>

            <span
              data-testid="tld-map-count"
              title="Maps in workspace"
              className="rounded-md border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--tld-text-muted)]"
            >
              {workspace.maps.length}
            </span>

            <button
              type="button"
              onClick={() => setModalMode('create')}
              title="New Map"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-2 py-1 text-xs font-medium text-[var(--tld-text-muted)] hover:border-[var(--tld-brand)] hover:text-[var(--tld-text)]"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </button>

            <button
              type="button"
              onClick={() => setModalMode('resize')}
              title="Resize Active Map"
              className="rounded-md p-1.5 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
              aria-label="Resize map"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            {workspace.maps.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCurrentMap}
                title="Delete Active Map"
                className="rounded-md p-1.5 text-[var(--tld-text-soft)] hover:bg-rose-500/15 hover:text-rose-400"
                aria-label="Delete active map"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Center Undo/Redo & View Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={activeHistory.past.length === 0}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="rounded-md p-1.5 text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)] disabled:opacity-30"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={activeHistory.future.length === 0}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="rounded-md p-1.5 text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)] disabled:opacity-30"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-[var(--tld-border)]" />

          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.max(50, z - 25))}
            title="Zoom Out (-)"
            aria-label="Zoom out"
            className="rounded-md p-1.5 text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] text-[var(--tld-text-muted)]">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.min(250, z + 25))}
            title="Zoom In (+)"
            aria-label="Zoom in"
            className="rounded-md p-1.5 text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            title="Toggle Tile Grid"
            aria-label="Toggle grid"
            className={`rounded-md p-1.5 ${
              showGrid
                ? 'bg-[var(--tld-brand-soft)] text-[var(--tld-brand)]'
                : 'text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowCollisionOverlay((c) => !c)}
            title="Toggle Collision Overlay"
            aria-label="Toggle collision overlay"
            className={`rounded-md p-1.5 ${
              showCollisionOverlay
                ? 'bg-rose-500/20 text-rose-400'
                : 'text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right Export/Import, Theme & On-Demand AI Level Architect Trigger */}
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".tmj,.tmx,.json,.xml"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import .tmj or .tmx map"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-2 py-1 text-xs font-medium text-[var(--tld-text-muted)] hover:border-[var(--tld-brand)] hover:text-[var(--tld-text)]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Import</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-2 py-1 text-xs font-medium text-[var(--tld-text-muted)] hover:border-[var(--tld-brand)] hover:text-[var(--tld-text)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Export</span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-lg border border-[var(--tld-border-strong)] bg-[var(--tld-surface)] p-1 shadow-xl">
                <button
                  type="button"
                  onClick={handleExportTmj}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--tld-text)] hover:bg-[var(--tld-surface-hover)]"
                >
                  <FileJson className="h-3.5 w-3.5 text-[var(--tld-brand)]" />
                  Tiled JSON (.tmj)
                </button>
                <button
                  type="button"
                  onClick={handleExportTmx}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--tld-text)] hover:bg-[var(--tld-surface-hover)]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-amber-400" />
                  Tiled XML (.tmx)
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--tld-text)] hover:bg-[var(--tld-surface-hover)]"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
                  PNG Minimap (.png)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setThemeOverride((prev) =>
                prev === 'light' ? 'dark' : 'light',
              )
            }
            title="Toggle Light / Dark Surface"
            aria-label="Toggle theme"
            className="rounded-md p-1.5 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
          >
            {themeOverride === 'light' ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            data-testid="tld-open-ai-btn"
            onClick={() => setAiDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--tld-brand)] px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--tld-brand-dark)]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Architect</span>
          </button>
        </div>
      </header>

      {/* MAIN 3-PANE WORKSTATION */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT TOOLS TOOLBAR */}
        <nav
          aria-label="Level editor tools"
          className="flex w-13 shrink-0 flex-col items-center gap-1.5 border-r border-[var(--tld-border)] bg-[var(--tld-surface)] py-2.5"
        >
          {TOOL_ITEMS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                title={`${tool.label} (${tool.shortcut})`}
                aria-label={tool.label}
                aria-pressed={active}
                className={`relative flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                  active
                    ? 'border-[var(--tld-brand)] bg-[var(--tld-brand)] text-white shadow-sm'
                    : 'border-transparent text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="pointer-events-none absolute right-0.5 bottom-0.5 font-mono text-[8px] opacity-65">
                  {tool.shortcut}
                </span>
              </button>
            );
          })}
        </nav>

        {/* CENTER INTERACTIVE TILEMAP VIEWPORT */}
        <main className="flex min-w-0 flex-1 flex-col">
          <TilemapViewport
            map={activeMap}
            activeLayerId={activeLayerId}
            activeTool={activeTool}
            zoomPercent={zoomPercent}
            showGrid={showGrid}
            showCollisionOverlay={showCollisionOverlay}
            selectedObjectId={selectedObjectId}
            onHoverCellChange={setHoverCell}
            onPaintStroke={handlePaintStroke}
            onRectFill={handleRectFill}
            onFloodFill={handleFloodFill}
            onEyedrop={handleEyedrop}
            onObjectCellClick={handleObjectCellClick}
          />

          {/* BOTTOM COORDINATE & STATUS BAR */}
          <footer className="flex h-7 shrink-0 items-center justify-between gap-4 border-t border-[var(--tld-border)] bg-[var(--tld-surface)] px-3 text-[11px] text-[var(--tld-text-soft)]">
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-[var(--tld-text)]">
                {hoverCell ? `(${hoverCell.x}, ${hoverCell.y})` : '(--, --)'}
              </span>
              <span>
                {activeMap.width}×{activeMap.height} · {activeMap.tileSize}px
              </span>
              <span className="hidden sm:inline">
                Layer: <strong className="text-[var(--tld-text-muted)]">{activeLayer?.name ?? '—'}</strong>
              </span>
              <span className="hidden md:inline">
                Tile:{' '}
                <strong className="text-[var(--tld-text-muted)]">
                  {selectedTileDef?.name ?? `GID #${selectedTileGid}`}
                </strong>
              </span>
            </div>
            <div className="truncate font-medium text-[var(--tld-brand)]">
              {statusNotice ?? `${activeTileset.name} · Orthogonal`}
            </div>
          </footer>
        </main>

        {/* RIGHT INSPECTOR & TILESET PALETTE DOCK */}
        <RightInspectorDock
          map={activeMap}
          activeLayerId={activeLayerId}
          selectedTileGid={selectedTileGid}
          activeObjectKind={activeObjectKind}
          selectedObject={selectedObject}
          onSelectLayer={setActiveLayerId}
          onToggleLayerVisibility={(layerId) =>
            commitMapEdit((current) => toggleLayerVisibility(current, layerId))
          }
          onToggleLayerLock={(layerId) =>
            commitMapEdit((current) => toggleLayerLock(current, layerId))
          }
          onSetLayerOpacity={(layerId, opacity) =>
            commitMapEdit((current) => setLayerOpacity(current, layerId, opacity))
          }
          onReorderLayer={(layerId, direction) =>
            commitMapEdit((current) => reorderLayer(current, layerId, direction))
          }
          onAddLayer={(kind) => {
            let newLayerId: number | null = null;
            commitMapEdit((current) => {
              const res = addLayer(current, kind);
              newLayerId = res.layer.id;
              return res.map;
            });
            if (newLayerId !== null) setActiveLayerId(newLayerId);
          }}
          onRemoveLayer={(layerId) =>
            commitMapEdit((current) => removeLayer(current, layerId))
          }
          onSyncCollision={() => {
            commitMapEdit((current) => rebuildCollisionLayer(current));
            setShowCollisionOverlay(true);
            setStatusNotice('Collision layer synced from solid tiles.');
          }}
          onSelectTileGid={(gid) => {
            setSelectedTileGid(gid);
            if (activeTool === 'eraser' || activeTool === 'eyedropper' || activeTool === 'object') {
              setActiveTool('stamp');
            }
          }}
          onSwitchTileset={(tilesetId) => {
            commitMapEdit((current) =>
              current.tilesetId === tilesetId
                ? current
                : { ...current, tilesetId, updatedAt: new Date().toISOString() },
            );
            setSelectedTileGid(1);
          }}
          onSelectObjectKind={(kind) => {
            setActiveObjectKind(kind);
            setActiveTool('object');
          }}
          onUpdateSelectedObject={(patch) => {
            if (!selectedObject) return;
            commitMapEdit((current) => updateObject(current, 0, selectedObject.id, patch));
          }}
          onDeleteSelectedObject={() => {
            if (!selectedObject) return;
            commitMapEdit((current) => removeObject(current, 0, selectedObject.id));
            setSelectedObjectId(null);
          }}
          onSelectObjectById={(objectId) => {
            setSelectedObjectId(objectId);
            setActiveTool('object');
          }}
        />
      </div>

      {/* ON-DEMAND AI LEVEL ARCHITECT DRAWER */}
      <AiArchitectDrawer
        open={aiDrawerOpen}
        activeTilesetId={activeMap.tilesetId}
        existingMapNames={workspace.maps.map((m) => m.name)}
        onClose={() => setAiDrawerOpen(false)}
        onApplyCompiledMap={handleApplyAiMap}
        requireRuntimeFn={requireRuntimeFn}
      />

      {/* NEW / RESIZE MAP MODAL */}
      <NewMapModal
        key={`${modalMode ?? 'closed'}-${activeMap.id}`}
        open={modalMode !== null}
        mode={modalMode ?? 'create'}
        initialName={modalMode === 'create' ? `Level ${workspace.maps.length + 1}` : activeMap.name}
        initialTileset={activeMap.tilesetId}
        initialWidth={activeMap.width}
        initialHeight={activeMap.height}
        onClose={() => setModalMode(null)}
        onConfirm={handleModalConfirm}
      />
    </div>
  );
}
