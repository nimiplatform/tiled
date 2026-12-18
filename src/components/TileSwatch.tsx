import { useEffect, useRef } from 'react';
import { drawTileToContext, type TilesetId } from '@/core/tilesets';

interface TileSwatchProps {
  readonly tilesetId: TilesetId;
  readonly gid: number;
  readonly size?: number;
  readonly className?: string;
}

/**
 * Renders a crisp procedural pixel-art tile swatch on a small HTML5 canvas
 * so tileset palette icons match the main viewport canvas 1:1.
 */
export function TileSwatch({
  tilesetId,
  gid,
  size = 32,
  className = '',
}: TileSwatchProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, size, size);
    // Neutral backdrop so transparent prop tiles (trees, torches, keys) stay readable
    ctx.fillStyle = tilesetId === 'dungeon' ? '#2c3140' : '#3a7a42';
    ctx.fillRect(0, 0, size, size);
    drawTileToContext(ctx, tilesetId, gid, 0, 0, size);
  }, [tilesetId, gid, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`tld-pixelated block rounded ${className}`}
      aria-hidden="true"
    />
  );
}
