import { useState } from 'react';
import { Grid3X3, X } from 'lucide-react';
import { TILESET_LIST, type TilesetId } from '@/core/tilesets';

interface NewMapModalProps {
  readonly open: boolean;
  readonly mode: 'create' | 'resize';
  readonly initialName: string;
  readonly initialTileset: TilesetId;
  readonly initialWidth: number;
  readonly initialHeight: number;
  readonly onClose: () => void;
  readonly onConfirm: (payload: {
    readonly name: string;
    readonly tilesetId: TilesetId;
    readonly width: number;
    readonly height: number;
  }) => void;
}

export function NewMapModal({
  open,
  mode,
  initialName,
  initialTileset,
  initialWidth,
  initialHeight,
  onClose,
  onConfirm,
}: NewMapModalProps) {
  const [name, setName] = useState(initialName);
  const [tilesetId, setTilesetId] = useState<TilesetId>(initialTileset);
  const [width, setWidth] = useState(initialWidth);
  const [height, setHeight] = useState(initialHeight);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onConfirm({
      name: name.trim() || 'Untitled Map',
      tilesetId,
      width: Math.max(6, Math.min(48, Math.round(width) || 20)),
      height: Math.max(6, Math.min(40, Math.round(height) || 14)),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label={mode === 'create' ? 'New Tilemap' : 'Resize Map'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl border border-[var(--tld-border-strong)] bg-[var(--tld-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--tld-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Grid3X3 className="h-4 w-4 text-[var(--tld-brand)]" />
            <h2 className="text-sm font-bold text-[var(--tld-text)]">
              {mode === 'create' ? 'New Orthogonal Map' : 'Resize Active Map'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {mode === 'create' && (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--tld-text-muted)]">Map Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="tld-input w-full px-2.5 py-1.5 text-xs"
                  placeholder="Whispering Glade"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[var(--tld-text-muted)]">Tileset</span>
                <select
                  value={tilesetId}
                  onChange={(e) => setTilesetId(e.target.value as TilesetId)}
                  className="tld-input w-full px-2.5 py-1.5 text-xs"
                >
                  {TILESET_LIST.map((ts) => (
                    <option key={ts.id} value={ts.id}>
                      {ts.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--tld-text-muted)]">
                Width (tiles)
              </span>
              <input
                type="number"
                min={6}
                max={48}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="tld-input w-full px-2.5 py-1.5 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--tld-text-muted)]">
                Height (tiles)
              </span>
              <input
                type="number"
                min={6}
                max={40}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="tld-input w-full px-2.5 py-1.5 text-xs"
              />
            </label>
          </div>
          <p className="text-[11px] text-[var(--tld-text-soft)]">
            Orthogonal 16×16px tileset grid. Dimensions range from 6×6 up to 48×40 tiles.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--tld-border)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--tld-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--tld-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--tld-brand-dark)]"
          >
            {mode === 'create' ? 'Create Map' : 'Apply Size'}
          </button>
        </div>
      </form>
    </div>
  );
}
