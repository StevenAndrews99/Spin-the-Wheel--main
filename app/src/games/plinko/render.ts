import { BOARD_H, BOARD_W, PEG_R, PLAY_L, PLAY_R, PLAY_W, SLOT_H, TOP_FRAME, type Ball, type Board } from "./engine";
import type { PlinkoConfig, Slot } from "./types";

const TEAL = "0,161,154"; // Kingfisher
const DISPLAY = "'Pathway Gothic One', 'Source Sans 3', sans-serif";

export interface DrawState {
  config: PlinkoConfig;
  board: Board;
  bins: Slot[];
  ball: Ball | null;
  idle: boolean;
  empty: boolean;
  hoverX: number | null;
  now: number;
  images: (src: string) => HTMLImageElement | null;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function hexA(hex: string, a: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function shade(hex: string, amt: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

const loaded = (img: HTMLImageElement | null): img is HTMLImageElement => !!img && img.complete && img.naturalWidth > 0;

export function drawBoard(ctx: CanvasRenderingContext2D, s: DrawState) {
  const { config, board } = s;
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);

  if (config.frame) {
    roundRect(ctx, 1, 1, BOARD_W - 2, BOARD_H - 2, 26);
    ctx.fillStyle = "#101318";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = config.frameColor || "#00A19A";
    ctx.stroke();
  }

  // play field
  roundRect(ctx, PLAY_L, TOP_FRAME, PLAY_W, BOARD_H - TOP_FRAME - 8, 14);
  ctx.fillStyle = config.frame ? "#0b0e13" : "rgba(16,19,24,0.86)";
  ctx.fill();
  ctx.save();
  roundRect(ctx, PLAY_L, TOP_FRAME, PLAY_W, BOARD_H - TOP_FRAME - 8, 14);
  ctx.clip();

  drawLaunchZone(ctx, s);

  for (const p of board.pegs) {
    const since = s.now - p.hit;
    if (p.hit && since < 220) {
      const a = 1 - since / 220;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PEG_R + 6 * a, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${TEAL},${a * 0.55})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, PEG_R, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  drawBins(ctx, s);
  drawBall(ctx, s);
  ctx.restore();
}

function drawLaunchZone(ctx: CanvasRenderingContext2D, s: DrawState) {
  const y0 = TOP_FRAME, y1 = s.board.firstPegY;
  ctx.fillStyle = s.idle ? `rgba(${TEAL},.10)` : "rgba(255,255,255,.02)";
  ctx.fillRect(PLAY_L, y0, PLAY_W, y1 - y0);
  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = `rgba(${TEAL},.45)`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(PLAY_L, y1); ctx.lineTo(PLAY_R, y1); ctx.stroke();
  ctx.restore();

  if (s.idle && !s.empty) {
    const pulse = 0.6 + 0.4 * Math.sin(s.now / 350);
    ctx.fillStyle = `rgba(255,255,255,${0.7 * pulse})`;
    ctx.font = `400 38px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TAP ANYWHERE UP HERE TO DROP", BOARD_W / 2, (y0 + y1) / 2);
    if (s.hoverX !== null) {
      const mx = Math.max(PLAY_L + 6, Math.min(PLAY_R - 6, s.hoverX));
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * pulse})`;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mx, y1); ctx.lineTo(mx, y1 + 34); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(mx, y0 + 14, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill();
    }
  }
}

function drawBall(ctx: CanvasRenderingContext2D, s: DrawState) {
  const ball = s.ball;
  if (!ball) return;
  const r = ball.r;
  const img = s.images(s.config.ball.image);
  if (loaded(img)) {
    ctx.save();
    ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2); ctx.clip();
    const ar = img.naturalWidth / img.naturalHeight;
    const dw = ar > 1 ? r * 2 * ar : r * 2, dh = ar > 1 ? r * 2 : (r * 2) / ar;
    ctx.drawImage(img, ball.x - dw / 2, ball.y - dh / 2, dw, dh);
    ctx.restore();
    ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2; ctx.stroke();
  } else {
    const c = s.config.ball.color || "#EF4438";
    const g = ctx.createRadialGradient(ball.x - r * 0.35, ball.y - r * 0.35, 1, ball.x, ball.y, r);
    g.addColorStop(0, shade(c, 0.55));
    g.addColorStop(0.45, c);
    g.addColorStop(1, shade(c, -0.35));
    ctx.beginPath(); ctx.arc(ball.x, ball.y, r, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
  }
}

function drawBins(ctx: CanvasRenderingContext2D, s: DrawState) {
  const { board } = s;
  if (s.empty) {
    ctx.fillStyle = "#ffffff";
    ctx.font = `400 64px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ALL PRIZES CLAIMED", BOARD_W / 2, board.slotTopY + SLOT_H / 2);
    return;
  }
  const w = board.slotWidth;
  s.bins.forEach((slot, i) => {
    const x = PLAY_L + i * w;
    const col = slot.color || "#00A19A";

    roundRect(ctx, x + 3, board.slotTopY, w - 6, SLOT_H - 4, 10);
    const g = ctx.createLinearGradient(0, board.slotTopY, 0, BOARD_H);
    g.addColorStop(0, hexA(col, 0.35));
    g.addColorStop(1, hexA(col, 0.92));
    ctx.fillStyle = g; ctx.fill();

    if (i > 0) {
      ctx.beginPath(); ctx.arc(x, board.slotTopY - 4, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff"; ctx.fill();
    }

    const img = s.images(slot.icon);
    if (loaded(img)) {
      const boxW = w - 6 - 24, boxH = SLOT_H - 58;
      const k = Math.min(boxW / img.naturalWidth, boxH / img.naturalHeight);
      const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      ctx.drawImage(img, x + w / 2 - dw / 2, board.slotTopY + 10 + (boxH - dh) / 2, dw, dh);
    }

    ctx.fillStyle = slot.textColor || "#ffffff";
    ctx.font = `400 ${Math.max(18, Math.min(30, w * 0.22))}px ${DISPLAY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(slot.label.slice(0, 18), x + w / 2, BOARD_H - 24, w - 12);

    const bx = x + w - 20, by = board.slotTopY + 18;
    ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#101318"; ctx.fill();
    ctx.strokeStyle = hexA(col, 0.95); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = `400 22px ${DISPLAY}`;
    ctx.fillText(`×${slot.count}`, bx, by + 1);
  });
}
