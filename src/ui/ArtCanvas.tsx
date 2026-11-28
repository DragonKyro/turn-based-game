// Renders procedural art into a small <canvas> once per prop change (never per frame).
import { useEffect, useRef } from 'react';

interface Props {
  /** CSS size. */
  width: number;
  height?: number;
  /** Draw with the context already scaled to CSS px; (0,0) = top-left. */
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  /** Change this to redraw (the draw fn itself is not compared). */
  deps: unknown[];
  className?: string;
  title?: string;
}

export function ArtCanvas({ width, height = width, draw, deps, className, title }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const ctx = c.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    try {
      draw(ctx, width, height);
    } catch (e) {
      console.error('art draw failed', e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, ...deps]);
  return <canvas ref={ref} className={className} style={{ width, height }} title={title} />;
}
