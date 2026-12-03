import { useEffect, useRef } from "react";

const COLORS = ["#00A19A", "#5B388E", "#2196F3", "#995CD7", "#56D3CC", "#ffffff"];

/** Short burst of brand-coloured confetti, drawn on a transparent canvas above the win screen. */
export function Confetti({ run }: { run: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!run || !canvas) return;
    const ctx = canvas.getContext("2d")!;
    const W = (canvas.width = 1080);
    const H = (canvas.height = 1920);
    const bits = Array.from({ length: 140 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 200, y: H * 0.55,
      vx: (Math.random() - 0.5) * 34, vy: -Math.random() * 38 - 14,
      w: 14 + Math.random() * 14, h: 8 + Math.random() * 10,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
    let raf = 0;
    const start = performance.now();
    const frame = (t: number) => {
      ctx.clearRect(0, 0, W, H);
      for (const b of bits) {
        b.vy += 0.9; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(b.r);
        ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      if (t - start < 3200) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); };
  }, [run]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 z-40 h-full w-full" />;
}
