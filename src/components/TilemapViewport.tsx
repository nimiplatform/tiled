import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { renderMapToCanvas } from '@/core/formats';
import {
  getLayerById,
  type EditorTool,
  type TiledMap,
} from '@/core/tilemap';

interface TilemapViewportProps {
  readonly map: TiledMap;
  readonly activeLayerId: number;
  readonly activeTool: EditorTool;
  readonly zoomPercent: number;
  readonly showGrid: boolean;
  readonly showCollisionOverlay: boolean;
  readonly selectedObjectId: number | null;
  readonly onHoverCellChange: (cell: { readonly x: number; readonly y: number } | null) => void;
  readonly onPaintStroke: (
    cells: readonly { readonly x: number; readonly y: number }[],
    mode: 'paint' | 'erase',
  ) => void;
  readonly onRectFill: (x0: number, y0: number, x1: number, y1: number) => void;
  readonly onFloodFill: (x: number, y: number) => void;
  readonly onEyedrop: (x: number, y: number) => void;
  readonly onObjectCellClick: (x: number, y: number) => void;
}

export function TilemapViewport({
  map,
  activeLayerId,
  activeTool,
  zoomPercent,
  showGrid,
  showCollisionOverlay,
  selectedObjectId,
  onHoverCellChange,
  onPaintStroke,
  onRectFill,
  onFloodFill,
  onEyedrop,
  onObjectCellClick,
}: TilemapViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);
  const [rectDraft, setRectDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  const dragModeRef = useRef<'none' | 'stamp' | 'eraser' | 'rect'>('none');
  const strokeCellsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const rectStartRef = useRef<{ x: number; y: number } | null>(null);

  // Base rendered tile size at 100% zoom is 32px (2x crisp scaling of 16x16 tiles)
  const cellSize = Math.max(12, Math.round((32 * zoomPercent) / 100));
  const canvasWidth = map.width * cellSize;
  const canvasHeight = map.height * cellSize;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderMapToCanvas(ctx, map, {
      cellSize,
      showGrid,
      forceShowCollision: showCollisionOverlay,
      selectedObjectId,
      hoverCell,
      rectPreview: rectDraft,
    });
  }, [map, cellSize, showGrid, showCollisionOverlay, selectedObjectId, hoverCell, rectDraft]);

  const getCellFromEvent = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): { x: number; y: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = ((event.clientX - rect.left) / rect.width) * canvasWidth;
    const relY = ((event.clientY - rect.top) / rect.height) * canvasHeight;
    const x = Math.floor(relX / cellSize);
    const y = Math.floor(relY / cellSize);
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
    return { x, y };
  };

  const commitActiveDrag = () => {
    const mode = dragModeRef.current;
    if (mode === 'stamp' || mode === 'eraser') {
      const cells = [...strokeCellsRef.current.values()];
      if (cells.length > 0) {
        onPaintStroke(cells, mode === 'eraser' ? 'erase' : 'paint');
      }
    } else if (mode === 'rect' && rectDraft) {
      onRectFill(rectDraft.x0, rectDraft.y0, rectDraft.x1, rectDraft.y1);
    }
    dragModeRef.current = 'none';
    strokeCellsRef.current.clear();
    rectStartRef.current = null;
    setRectDraft(null);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const cell = getCellFromEvent(event);
    if (!cell) return;

    const activeLayer = getLayerById(map, activeLayerId);

    if (activeTool === 'object') {
      onObjectCellClick(cell.x, cell.y);
      return;
    }

    if (activeTool === 'eyedropper') {
      onEyedrop(cell.x, cell.y);
      return;
    }

    if (activeTool === 'fill') {
      onFloodFill(cell.x, cell.y);
      return;
    }

    if (activeTool === 'eraser' && activeLayer?.kind === 'objectgroup') {
      onPaintStroke([cell], 'erase');
      return;
    }

    if (activeTool === 'rect') {
      dragModeRef.current = 'rect';
      rectStartRef.current = cell;
      setRectDraft({ x0: cell.x, y0: cell.y, x1: cell.x, y1: cell.y });
      event.currentTarget.setPointerCapture?.(event.pointerId);
      return;
    }

    if (activeTool === 'stamp' || activeTool === 'eraser') {
      dragModeRef.current = activeTool;
      strokeCellsRef.current.clear();
      strokeCellsRef.current.set(`${cell.x},${cell.y}`, cell);
      // Immediate paint on pointer down for responsive single clicks
      onPaintStroke([cell], activeTool === 'eraser' ? 'erase' : 'paint');
      strokeCellsRef.current.clear();
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = getCellFromEvent(event);
    setHoverCell((prev) => {
      if (prev?.x === cell?.x && prev?.y === cell?.y) return prev;
      return cell;
    });
    onHoverCellChange(cell);

    if (!cell) return;
    const mode = dragModeRef.current;
    if (mode === 'rect' && rectStartRef.current) {
      setRectDraft({
        x0: rectStartRef.current.x,
        y0: rectStartRef.current.y,
        x1: cell.x,
        y1: cell.y,
      });
    } else if (mode === 'stamp' || mode === 'eraser') {
      const key = `${cell.x},${cell.y}`;
      if (!strokeCellsRef.current.has(key)) {
        strokeCellsRef.current.set(key, cell);
        onPaintStroke([cell], mode === 'eraser' ? 'erase' : 'paint');
      }
    }
  };

  const handlePointerUp = () => {
    if (dragModeRef.current === 'rect') {
      commitActiveDrag();
    } else {
      dragModeRef.current = 'none';
      strokeCellsRef.current.clear();
    }
  };

  const handlePointerLeave = () => {
    setHoverCell(null);
    onHoverCellChange(null);
  };

  const cursorClass =
    activeTool === 'eyedropper'
      ? 'cursor-crosshair'
      : activeTool === 'fill'
        ? 'cursor-cell'
        : activeTool === 'eraser'
          ? 'cursor-not-allowed'
          : 'cursor-crosshair';

  return (
    <div className="tld-viewport-grid relative flex flex-1 items-center justify-center overflow-auto p-6 select-none">
      <div
        className="relative rounded-lg border border-[var(--tld-border-strong)] bg-[#0f1117] p-1 shadow-2xl"
        style={{
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.38)',
        }}
      >
        <canvas
          ref={canvasRef}
          data-testid="tld-map-canvas"
          width={canvasWidth}
          height={canvasHeight}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className={`tld-pixelated block rounded ${cursorClass}`}
          style={{
            width: `${canvasWidth}px`,
            height: `${canvasHeight}px`,
          }}
        />
      </div>
    </div>
  );
}
