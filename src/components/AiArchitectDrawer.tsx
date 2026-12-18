import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  Loader2,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { renderMapToCanvas } from '@/core/formats';
import { countMapObjects, type TiledMap } from '@/core/tilemap';
import type { TilesetId } from '@/core/tilesets';
import {
  generateLevelWithAi,
  LEVEL_ARCHITECT_SLOT_ID,
  SAMPLE_ARCHITECT_PROMPT,
  type AiLevelPlan,
} from '@/nimi/architect';
import type { RequireRuntimeFn } from '@/nimi/runtime';

interface AiArchitectDrawerProps {
  readonly open: boolean;
  readonly activeTilesetId: TilesetId;
  readonly existingMapNames: readonly string[];
  readonly onClose: () => void;
  readonly onApplyCompiledMap: (compiledMap: TiledMap) => void;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

function CompiledMiniPreview({ map }: { readonly map: TiledMap }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cellSize = Math.max(8, Math.min(14, Math.floor(320 / Math.max(map.width, 1))));
  const width = map.width * cellSize;
  const height = map.height * cellSize;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderMapToCanvas(ctx, map, { cellSize, showGrid: false, forceShowCollision: false });
  }, [map, cellSize]);

  return (
    <div className="flex justify-center overflow-hidden rounded-lg border border-[var(--tld-border-strong)] bg-[#0f1117] p-2">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="tld-pixelated max-w-full rounded"
      />
    </div>
  );
}

export function AiArchitectDrawer({
  open,
  activeTilesetId,
  existingMapNames,
  onClose,
  onApplyCompiledMap,
  requireRuntimeFn,
}: AiArchitectDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [generated, setGenerated] = useState<{
    readonly plan: AiLevelPlan;
    readonly map: TiledMap;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  if (!open) return null;

  const handleUseSample = () => {
    setPrompt(SAMPLE_ARCHITECT_PROMPT);
    setErrorMessage(null);
    setAppliedNotice(null);
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || isGenerating) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorMessage(null);
    setAppliedNotice(null);
    setStreamPreview('');
    setGenerated(null);

    try {
      const outcome = await generateLevelWithAi({
        prompt: trimmed,
        activeTilesetId,
        existingMapNames,
        signal: controller.signal,
        requireRuntimeFn,
        onDelta: (_delta, accumulated) => {
          setStreamPreview(accumulated);
        },
      });

      if (outcome.status === 'completed') {
        setGenerated({ plan: outcome.plan, map: outcome.compiledMap });
      } else if (outcome.status === 'connection-required') {
        // `<nimi-shell>` slides out its contextual connection drawer automatically.
        setErrorMessage(null);
      } else if (outcome.status === 'failed') {
        setErrorMessage(outcome.message);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const handleApply = () => {
    if (!generated) return;
    onApplyCompiledMap(generated.map);
    setAppliedNotice(`Loaded "${generated.map.name}" onto the tilemap canvas.`);
  };

  return (
    <div
      role="dialog"
      aria-label="AI Level & Map Architect"
      data-testid="tld-ai-drawer"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[var(--tld-border-strong)] bg-[var(--tld-surface)] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--tld-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--tld-brand)] text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[var(--tld-text)]">
              AI Level &amp; Map Architect
            </h2>
            <p className="text-[11px] text-[var(--tld-text-soft)]">
              Compile natural-language RPG level briefs into playable tilemaps
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            handleCancel();
            onClose();
          }}
          className="rounded-md p-1.5 text-[var(--tld-text-soft)] hover:bg-[var(--tld-surface-hover)] hover:text-[var(--tld-text)]"
          aria-label="Close AI Level Architect"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Model pill lives strictly inside the on-demand AI drawer */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] px-4 py-2">
        <span className="text-[11px] font-medium text-[var(--tld-text-muted)]">
          Model slot
        </span>
        <nimi-model-pill slot-id={LEVEL_ARCHITECT_SLOT_ID}></nimi-model-pill>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="tld-ai-prompt-textarea"
              className="text-xs font-semibold text-[var(--tld-text)]"
            >
              Level Design Brief
            </label>
            <button
              type="button"
              onClick={handleUseSample}
              data-testid="tld-ai-sample-btn"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--tld-border-strong)] bg-[var(--tld-surface-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--tld-brand)] hover:border-[var(--tld-brand)]"
            >
              <Wand2 className="h-3 w-3" />
              Try Sample Brief
            </button>
          </div>

          <textarea
            id="tld-ai-prompt-textarea"
            data-testid="tld-ai-input"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe terrain, river/lava crossings, watchtowers or dungeon rooms, treasure chests, and NPC/spawn points..."
            className="tld-input w-full resize-y p-2.5 text-xs leading-relaxed"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!prompt.trim() || isGenerating}
              data-testid="tld-ai-generate-btn"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--tld-brand)] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[var(--tld-brand-dark)] disabled:opacity-45"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Designing Level…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Level Plan
                </>
              )}
            </button>

            {isGenerating && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--tld-border-strong)] px-3 py-2 text-xs font-semibold text-[var(--tld-text-muted)] hover:bg-[var(--tld-surface-hover)]"
              >
                <Square className="h-3 w-3" />
                Stop
              </button>
            )}
          </div>
          <p className="text-[11px] text-[var(--tld-text-soft)]">
            AI output is compiled deterministically into Ground, Props, Collision, and Objects layers. Review paths and spawns before exporting.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="tld-ai-error"
            className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-500 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {appliedNotice && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{appliedNotice}</span>
          </div>
        )}

        {isGenerating && streamPreview && !generated && (
          <div className="rounded-lg border border-[var(--tld-border)] bg-[var(--tld-surface-subtle)] p-3">
            <div className="mb-1 text-[11px] font-semibold text-[var(--tld-text-soft)]">
              Streaming structured tilemap JSON…
            </div>
            <pre className="max-h-40 overflow-auto font-mono text-[11px] whitespace-pre-wrap text-[var(--tld-text-muted)]">
              {streamPreview.slice(-900)}
            </pre>
          </div>
        )}

        {generated && (
          <div className="space-y-3 rounded-xl border border-[var(--tld-brand)]/45 bg-[var(--tld-surface-subtle)] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[var(--tld-brand)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--tld-brand)] uppercase">
                    {generated.map.tilesetId}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--tld-text-soft)]">
                    {generated.map.width}×{generated.map.height} tiles
                  </span>
                  <span className="font-mono text-[11px] text-[var(--tld-text-soft)]">
                    · {countMapObjects(generated.map)} objects
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-bold text-[var(--tld-text)]">
                  {generated.map.name}
                </h3>
              </div>
            </div>

            {generated.map.description && (
              <p className="text-xs leading-relaxed text-[var(--tld-text-muted)]">
                {generated.map.description}
              </p>
            )}

            <CompiledMiniPreview map={generated.map} />

            {generated.plan.objects.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {generated.plan.objects.map((obj, idx) => (
                  <span
                    key={`${obj.name}-${idx}`}
                    className="rounded border border-[var(--tld-border-strong)] bg-[var(--tld-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--tld-text-muted)]"
                  >
                    [{obj.type}] {obj.name} ({obj.x},{obj.y})
                  </span>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleApply}
              data-testid="tld-ai-apply-btn"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--tld-brand)] px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--tld-brand-dark)]"
            >
              <FilePlus2 className="h-4 w-4" />
              Build &amp; Load Map onto Canvas
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
