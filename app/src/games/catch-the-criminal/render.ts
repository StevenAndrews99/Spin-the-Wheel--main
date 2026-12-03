import { FIG, H, HANDOVER_MS, W, spotK, type Criminal } from "./engine";
import { hexToRgba } from "../prize-wheel/logic";
import type { Sprite } from "./sprites";
import type { CatchConfig } from "./types";

export type Phase = "playing" | "handover" | "reveal";
export interface Spot { x: number; y: number; born: number }

export interface Frame {
  config: CatchConfig;
  criminals: Criminal[];
  spots: Spot[];
  caught: Criminal | null;
  phase: Phase;
  handoverStart: number;
  now: number;
  figure: Sprite | null;
  unit: Sprite | null;
  images: (src: string) => HTMLImageElement | null;
}

const PIXEL = [
  "...CCCC...", "..CCCCCC..", ".CCCCCCCC.", ".DDDDDDDD.", ".DWDDDDWD.", ".DDDDDDDD.",
  "..CCCCCC..", ".CCCCCCCC.", "CCCCCCCCCC", "CC.CCCC.CC", ".CC.CC.CC.", ".DD....DD.",
];

function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** Where the searchlight unit sits (bottom-left) and where its lamp is. */
export function unitAnchor(unit: Sprite | null) {
  if (!unit) return null;
  const ar = unit.sw / unit.sh;
  const uh = Math.max(200, Math.min(H * 0.46, 520));
  const uw = uh * ar;
  const x = 8, y = H - uh - 2;
  return { x, y, w: uw, h: uh, headX: x + uw * 0.56, headY: y + uh * 0.05 };
}

/** The lit areas this frame: tap flashes while playing, or the beam locked on the caught criminal. */
function beams(f: Frame) {
  if ((f.phase === "handover" || f.phase === "reveal") && f.caught) {
    return [{ x: f.caught.x, y: f.caught.y - FIG * 0.15, k: 1, r: f.config.spotlight * 1.5 }];
  }
  const out: Array<{ x: number; y: number; k: number; r: number }> = [];
  for (const s of f.spots) { const k = spotK(f.now - s.born); if (k > 0) out.push({ x: s.x, y: s.y, k, r: f.config.spotlight }); }
  return out;
}

export function drawScene(ctx: CanvasRenderingContext2D, f: Frame) {
  const { config } = f;
  ctx.clearRect(0, 0, W, H);

  const bg = config.bgImage ? f.images(config.bgImage) : null;
  if (bg && bg.complete && bg.naturalWidth) {
    const ar = bg.naturalWidth / bg.naturalHeight, boxAr = W / H;
    let dw: number, dh: number;
    if (ar > boxAr) { dh = H; dw = H * ar; } else { dw = W; dh = W / ar; }
    ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
  } else {
    const col = config.bgColor || "#0A0E1A";
    const g = ctx.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, shade(col, 0.12));
    g.addColorStop(1, col);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  for (const c of f.criminals) drawCriminal(ctx, f, c);

  const u = unitAnchor(f.unit);
  if (f.unit && u) ctx.drawImage(f.unit.canvas, f.unit.sx, f.unit.sy, f.unit.sw, f.unit.sh, u.x, u.y, u.w, u.h);

  // warm light spilled by the beam
  ctx.globalCompositeOperation = "lighter";
  for (const b of beams(f)) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, hexToRgba(config.accent, 0.14 * b.k));
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    if (u) {
      const lg = ctx.createRadialGradient(u.headX, u.headY, 0, u.headX, u.headY, b.r * 0.5);
      lg.addColorStop(0, hexToRgba(config.accent, 0.10 * b.k));
      lg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(u.headX, u.headY, b.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawCriminal(ctx: CanvasRenderingContext2D, f: Frame, c: Criminal) {
  const sp = f.figure;
  const useFig = f.config.look === "figure" && !!sp;
  const figH = FIG;
  const figW = useFig && sp ? figH * (sp.sw / sp.sh) : figH * 0.72;
  const bob = Math.sin(f.now / 220 + c.phase) * 1.5;
  const cx = c.x, cy = c.y + bob;
  const flip = Math.cos(c.dir) < 0;

  ctx.save();
  if (useFig && sp) {
    ctx.save();
    if (flip) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); }
    ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.drawImage(sp.canvas, sp.sx, sp.sy, sp.sw, sp.sh, cx - figW / 2, cy - figH / 2, figW, figH);
    ctx.restore();
  } else {
    drawFallback(ctx, f, c, cx, cy, figH, flip);
  }
  drawHeldPrize(ctx, f, c, cx, cy, figW, figH);
  ctx.restore();
}

/** The prize the criminal carries; it lifts and grows during the hand-over right before the win screen. */
function drawHeldPrize(ctx: CanvasRenderingContext2D, f: Frame, c: Criminal, cx: number, cy: number, figW: number, figH: number) {
  const flip = Math.cos(c.dir) < 0;
  const icon = f.images(c.prize.icon);
  let hx = cx + (flip ? -1 : 1) * figW * 0.24;
  let hy = cy + figH * 0.14;
  let size = figH * 0.46;
  if ((f.phase === "handover" || f.phase === "reveal") && f.caught === c) {
    const p = Math.min(1, (f.now - f.handoverStart) / HANDOVER_MS);
    const e = 1 - Math.pow(1 - p, 3);
    hx = cx + (flip ? -1 : 1) * figW * 0.24 * (1 - e);
    hy = cy + figH * 0.14 - e * figH * 0.85;
    size = figH * 0.46 * (1 + e * 1.7);
  }
  ctx.save();
  roundRect(ctx, hx - size / 2, hy - size / 2, size, size, size * 0.16);
  ctx.fillStyle = shade(c.prize.color || "#C8853B", -0.35); ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.06); ctx.strokeStyle = c.prize.color || "#fff"; ctx.stroke();
  if (icon && icon.complete && icon.naturalWidth) {
    ctx.save();
    roundRect(ctx, hx - size / 2 + 2, hy - size / 2 + 2, size - 4, size - 4, size * 0.13); ctx.clip();
    const ar = icon.naturalWidth / icon.naturalHeight;
    let dw: number, dh: number;
    if (ar > 1) { dh = size - 4; dw = (size - 4) * ar; } else { dw = size - 4; dh = (size - 4) / ar; }
    ctx.drawImage(icon, hx - dw / 2, hy - dh / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.font = `${size * 0.6}px 'Apple Color Emoji','Segoe UI Emoji',serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("💰", hx, hy + 1);
  }
  ctx.restore();
}

function drawFallback(ctx: CanvasRenderingContext2D, f: Frame, c: Criminal, cx: number, cy: number, figH: number, flip: boolean) {
  const col = c.prize.color || "#EF4438";
  ctx.shadowColor = col; ctx.shadowBlur = 8;
  if (f.config.look === "emoji") {
    ctx.font = `${figH}px 'Apple Color Emoji','Segoe UI Emoji',serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(c.emoji, cx, cy);
  } else {
    const cell = figH / PIXEL.length;
    const ox = cx - (10 * cell) / 2, oy = cy - figH / 2;
    const dk = shade(col, -0.45);
    PIXEL.forEach((row, r) => {
      for (let i = 0; i < 10; i++) {
        const ch = row[i];
        if (ch === ".") continue;
        ctx.fillStyle = ch === "C" ? col : ch === "D" ? dk : "#fff";
        const gx = flip ? 9 - i : i;
        ctx.fillRect(ox + gx * cell, oy + r * cell, cell + 0.6, cell + 0.6);
      }
    });
  }
  ctx.shadowBlur = 0;
}

/** Night: dim but playable, with the beam punched through. */
export function drawDark(ctx: CanvasRenderingContext2D, f: Frame) {
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(6,11,30,0.64)";
  ctx.fillRect(0, 0, W, H);
  const list = beams(f);
  const u = unitAnchor(f.unit);

  ctx.globalCompositeOperation = "destination-out";
  for (const b of list) {
    if (u) {
      const dx = b.x - u.headX, dy = b.y - u.headY, len = Math.hypot(dx, dy) || 1;
      const nx = dx / len, ny = dy / len, px = -ny, py = nx;
      const near = b.r * 0.10, far = b.r * 0.95;
      const lg = ctx.createLinearGradient(u.headX, u.headY, b.x, b.y);
      lg.addColorStop(0, `rgba(0,0,0,${0.55 * b.k})`);
      lg.addColorStop(1, `rgba(0,0,0,${0.85 * b.k})`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(u.headX + px * near, u.headY + py * near);
      ctx.lineTo(b.x + px * far, b.y + py * far);
      ctx.lineTo(b.x - px * far, b.y - py * far);
      ctx.lineTo(u.headX - px * near, u.headY - py * near);
      ctx.closePath(); ctx.fill();
    }
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, `rgba(0,0,0,${0.99 * b.k})`);
    g.addColorStop(0.72, `rgba(0,0,0,${0.88 * b.k})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  for (const b of list) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(f.config.accent, 0.5 * b.k);
    ctx.lineWidth = 2; ctx.stroke();
  }
}
