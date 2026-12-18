import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Layers,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  getLayerById,
  OBJECT_KIND_LIST,
  OBJECT_KIND_META,
  type MapObject,
  type MapObjectKind,
  type TiledMap,
} from '@/core/tilemap';
import {
  getTileset,
  TILESET_LIST,
  type TilesetId,
} from '@/core/tilesets';
import { TileSwatch } from './TileSwatch';

interface RightInspectorDockProps {
  readonly map: TiledMap;
  readonly activeLayerId: number;
  readonly selectedTileGid: number;
  readonly activeObjectKind: MapObjectKind;
  readonly selectedObject: MapObject | null;
  readonly onSelectLayer: (layerId: number) => void;
  readonly onToggleLayerVisibility: (layerId: number) => void;
  readonly onToggleLayerLock: (layerId: number) => void;
  readonly onSetLayerOpacity: (layerId: number, opacity: number) => void;
  readonly onReorderLayer: (layerId: number, direction: 'up' | 'down') => void;
  readonly onAddLayer: (kind: 'tilelayer' | 'objectgroup') => void;
  readonly onRemoveLayer: (layerId: number) => void;
  readonly onSyncCollision: () => void;
  readonly onSelectTileGid: (gid: number) => void;
  readonly onSwitchTileset: (tilesetId: TilesetId) => void;
  readonly onSelectObjectKind: (kind: MapObjectKind) => void;
  readonly onUpdateSelectedObject: (patch: {
    readonly name?: string;
    readonly type?: MapObjectKind;
    readonly properties?: Readonly<Record<string, string>>;
  }) => void;
  readonly onDeleteSelectedObject: () => void;
  readonly onSelectObjectById: (objectId: number) => void;
}

export function RightInspectorDock({
  map,
  activeLayerId,
  selectedTileGid,
  activeObjectKind,
  selectedObject,
  onSelectLayer,
  onToggleLayerVisibility,
  onToggleLayerLock,
  onSetLayerOpacity,
  onReorderLayer,
  onAddLayer,
  onRemoveLayer,
  onSyncCollision,
  onSelectTileGid,
  onSwitchTileset,
  onSelectObjectKind,
  onUpdateSelectedObject,
  onDeleteSelectedObject,
  onSelectObjectById,
}: RightInspectorDockProps) {
  const tileset = getTileset(map.tilesetId);
  const activeLayer = getLayerById(map, activeLayerId);
  // Display layers top-to-bottom (highest z-order first, matching desktop Tiled!)
  const layersTopDown = [...map.layers].reverse();

  const allObjects = map.layers.flatMap((layer) =>
    layer.kind === 'objectgroup' ? layer.objects : [],
  );

  return (
    <aside className="flex w-76 shrink-0 flex-col border-l border-[var(--tld-border)] bg-[var(--tld-surface)]">
      {/* 1. LAYERS STACK */}
      <section className="flex flex-col border-b border-[var(--tld-border)]">
        <div className="flex items-center justify-between border-b border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-3 py-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[var(--tld-text)] uppercase">
            <Layers className="h-3.5 w-3.5 text-[var(--tld-brand)]" />
            Layers ({map.layers.length})
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSyncCollision}
              title="Auto-sync Collision layer from solid tiles"
              className="rounded p-1 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
              aria-label="Sync collision layer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAddLayer('tilelayer')}
              title="Add Tile Layer"
              className="rounded p-1 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
              aria-label="Add tile layer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="max-h-48 space-y-1 overflow-y-auto p-2">
          {layersTopDown.map((layer, visualIdx) => {
            const isActive = layer.id === activeLayerId;
            const isTop = visualIdx === 0;
            const isBottom = visualIdx === layersTopDown.length - 1;

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`group flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition ${
                  isActive
                    ? 'border-[var(--tld-brand)] bg-[var(--tld-brand-soft)] text-[var(--tld-text)]'
                    : 'border-transparent bg-[var(--tld-surface-subtle)] text-[var(--tld-text-muted)] hover:border-[var(--tld-border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLayerVisibility(layer.id);
                  }}
                  className="rounded p-0.5 text-[var(--tld-text-soft)] hover:text-[var(--tld-text)]"
                  title={layer.visible ? 'Hide layer' : 'Show layer'}
                  aria-label={`Toggle visibility for ${layer.name}`}
                >
                  {layer.visible ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 opacity-45" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLayerLock(layer.id);
                  }}
                  className="rounded p-0.5 text-[var(--tld-text-soft)] hover:text-[var(--tld-text)]"
                  title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                  aria-label={`Toggle lock for ${layer.name}`}
                >
                  {layer.locked ? (
                    <Lock className="h-3 w-3 text-amber-400" />
                  ) : (
                    <Unlock className="h-3 w-3 opacity-45" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate font-medium">
                    {layer.kind === 'objectgroup' ? (
                      <MapPin className="h-3 w-3 shrink-0 text-sky-400" />
                    ) : layer.role === 'collision' ? (
                      <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                    ) : null}
                    <span className="truncate">{layer.name}</span>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                  <button
                    type="button"
                    disabled={isTop}
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, 'up');
                    }}
                    className="rounded p-0.5 hover:bg-[var(--tld-surface-hover)] disabled:opacity-25"
                    title="Move layer up"
                    aria-label={`Move ${layer.name} up`}
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={isBottom}
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderLayer(layer.id, 'down');
                    }}
                    className="rounded p-0.5 hover:bg-[var(--tld-surface-hover)] disabled:opacity-25"
                    title="Move layer down"
                    aria-label={`Move ${layer.name} down`}
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  {map.layers.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveLayer(layer.id);
                      }}
                      className="rounded p-0.5 text-rose-400 hover:bg-rose-500/15"
                      title="Delete layer"
                      aria-label={`Delete ${layer.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Layer Opacity Slider */}
        {activeLayer && (
          <div className="flex items-center gap-2 border-t border-[var(--tld-border)] px-3 py-2 text-[11px]">
            <span className="shrink-0 font-medium text-[var(--tld-text-soft)]">Opacity</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(activeLayer.opacity * 100)}
              onChange={(e) =>
                onSetLayerOpacity(activeLayer.id, Number(e.target.value) / 100)
              }
              className="h-1.5 flex-1 accent-[var(--tld-brand)]"
              aria-label="Active layer opacity"
            />
            <span className="w-8 text-right font-mono text-[var(--tld-text-muted)]">
              {Math.round(activeLayer.opacity * 100)}%
            </span>
          </div>
        )}
      </section>

      {/* 2. OBJECTS & PROPERTIES INSPECTOR */}
      <section className="flex flex-col border-b border-[var(--tld-border)]">
        <div className="flex items-center justify-between border-b border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-3 py-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[var(--tld-text)] uppercase">
            <MapPin className="h-3.5 w-3.5 text-sky-400" />
            Entities &amp; Properties ({allObjects.length})
          </span>
        </div>

        <div className="space-y-2 p-2.5 text-xs">
          {/* Spawn marker kind selector */}
          <div className="flex flex-wrap gap-1">
            {OBJECT_KIND_LIST.map((kind) => {
              const meta = OBJECT_KIND_META[kind];
              const active = activeObjectKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onSelectObjectKind(kind)}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    active
                      ? 'bg-[var(--tld-brand)] text-white'
                      : 'border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] text-[var(--tld-text-muted)] hover:border-[var(--tld-brand)]'
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.label.split(' ')[0]}
                </button>
              );
            })}
          </div>

          {selectedObject ? (
            <div className="space-y-1.5 rounded-lg border border-[var(--tld-brand)]/40 bg-[var(--tld-surface-subtle)] p-2">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] text-[var(--tld-text-soft)]">
                  #{selectedObject.id} @ ({selectedObject.x}, {selectedObject.y})
                </span>
                <button
                  type="button"
                  onClick={onDeleteSelectedObject}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
              <input
                type="text"
                value={selectedObject.name}
                onChange={(e) => onUpdateSelectedObject({ name: e.target.value })}
                className="tld-input w-full px-2 py-1 text-xs"
                aria-label="Selected object name"
              />
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedObject.type}
                  onChange={(e) =>
                    onUpdateSelectedObject({ type: e.target.value as MapObjectKind })
                  }
                  className="tld-input flex-1 px-2 py-1 text-[11px]"
                  aria-label="Selected object type"
                >
                  {OBJECT_KIND_LIST.map((k) => (
                    <option key={k} value={k}>
                      {OBJECT_KIND_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={selectedObject.properties.note ?? selectedObject.properties.dialogue ?? selectedObject.properties.loot ?? ''}
                onChange={(e) =>
                  onUpdateSelectedObject({
                    properties: {
                      ...selectedObject.properties,
                      note: e.target.value,
                    },
                  })
                }
                placeholder="Note / dialogue / loot..."
                className="tld-input w-full px-2 py-1 text-[11px]"
                aria-label="Selected object note"
              />
            </div>
          ) : allObjects.length > 0 ? (
            <div className="max-h-20 space-y-1 overflow-y-auto">
              {allObjects.map((obj) => (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => onSelectObjectById(obj.id)}
                  className="flex w-full items-center justify-between rounded border border-transparent bg-[var(--tld-surface-subtle)] px-2 py-1 text-left text-[11px] hover:border-[var(--tld-border-strong)]"
                >
                  <span className="flex items-center gap-1.5 truncate text-[var(--tld-text)]">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: OBJECT_KIND_META[obj.type].color }}
                    />
                    <span className="truncate">{obj.name}</span>
                  </span>
                  <span className="font-mono text-[10px] text-[var(--tld-text-soft)]">
                    ({obj.x},{obj.y})
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-[var(--tld-text-soft)]">
              Use the Object Marker tool (<kbd className="font-mono">O</kbd>) to place spawns, NPCs, chests, or portals.
            </p>
          )}
        </div>
      </section>

      {/* 3. TILESET PALETTE DOCK */}
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-3 py-2">
          <span className="text-xs font-bold tracking-wide text-[var(--tld-text)] uppercase">
            Tileset
          </span>
          <select
            value={map.tilesetId}
            onChange={(e) => onSwitchTileset(e.target.value as TilesetId)}
            className="tld-input px-2 py-1 text-[11px] font-medium"
            aria-label="Active tileset"
          >
            {TILESET_LIST.map((ts) => (
              <option key={ts.id} value={ts.id}>
                {ts.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5">
          <div className="grid grid-cols-3 gap-1.5">
            {tileset.tiles.map((tile) => {
              const selected = selectedTileGid === tile.gid;
              return (
                <button
                  key={tile.gid}
                  type="button"
                  onClick={() => onSelectTileGid(tile.gid)}
                  title={`${tile.name} (GID ${tile.gid})${tile.solid ? ' · Solid' : ''} — ${tile.description}`}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-center transition ${
                    selected
                      ? 'border-[var(--tld-brand)] bg-[var(--tld-brand-soft)] ring-1 ring-[var(--tld-brand)]'
                      : 'border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] hover:border-[var(--tld-border-strong)]'
                  }`}
                >
                  <TileSwatch tilesetId={map.tilesetId} gid={tile.gid} size={34} />
                  <span className="w-full truncate text-[10px] font-semibold text-[var(--tld-text)]">
                    {tile.name}
                  </span>
                  <span className="font-mono text-[9px] text-[var(--tld-text-soft)]">
                    #{tile.gid}{tile.solid ? ' · ■' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </aside>
  );
}
