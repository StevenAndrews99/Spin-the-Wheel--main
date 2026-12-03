import type { ShooterPrize } from "./types";

export const STAGE_W = 1080;
export const STAGE_H = 1920;
/** Top of the scene band on the stage (the HUD sits above it). */
export const SCENE_TOP = 500;
const PORTRAIT_ZOOM = 1.85;
export const SPOT_LIFE = 560; // ms a searchlight flash lasts
export const RANGE_REF_W = 1400;

export interface Rect { left: number; top: number; w: number; h: number }

/** Where the range picture sits on the stage: fills the width zoomed 1.85x (capped at cover), centred, band starts at SCENE_TOP. */
export function sceneRect(natW: number, natH: number): Rect {
  const fitW = STAGE_W / natW;
  const cover = Math.max(fitW, STAGE_H / natH);
  const scale = Math.min(cover, fitW * PORTRAIT_ZOOM);
  const w = natW * scale, h = natH * scale;
  return { left: (STAGE_W - w) / 2, top: SCENE_TOP, w, h };
}

export const imgToStage = (r: Rect, xPct: number, yPct: number) => ({ x: r.left + (xPct / 100) * r.w, y: r.top + (yPct / 100) * r.h });
/** Visible slice of the picture's width, in %, so settings can show which cover spots are on screen. */
export const visibleBand = (r: Rect) => ({ from: Math.max(0, (-r.left / r.w) * 100), to: Math.min(100, ((STAGE_W - r.left) / r.w) * 100) });
export const discRadius = (r: Rect, spotlight: number) => r.w * ((spotlight || 120) / 1400);
export const crimHeight = (r: Rect) => Math.max(52, Math.min(138, Math.round(r.h * 0.115)));
export const spotK = (age: number) => { const f = age / SPOT_LIFE; if (f >= 1) return 0; return Math.max(0, f < 0.12 ? f / 0.12 : 1 - (f - 0.12) / 0.88); };

/** Highest tier whose catch count is reached and that still has stock; a tie in that tier is drawn at random. */
export function pickPrize(prizes: ShooterPrize[], score: number, rand: () => number = Math.random): ShooterPrize | null {
  const ok = prizes.filter((p) => p.count > 0 && p.minScore <= score);
  if (!ok.length) return null;
  const top = Math.max(...ok.map((p) => p.minScore));
  const pool = ok.filter((p) => p.minScore === top);
  return pool[Math.floor(rand() * pool.length)];
}
export const totalStock = (prizes: ShooterPrize[]) => prizes.reduce((a, p) => a + Math.max(0, p.count), 0);
