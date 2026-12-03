import type { Difficulty, JumpPrize } from "./types";

/* Ported unchanged from the earlier Retro Jump page: fixed 60 Hz timestep, swept platform collision,
   difficulty that ramps with altitude. Units are stage pixels (the stage is 1080 x 1920). */
export const W = 1080;
export const H = 1920;
export const PHYS_STEP = 1000 / 60;
export const GRAV = 0.42;
export const JUMP_V = -16.2;
export const VY_CAP = 24;
export const MOVE_ACC = 1.5;
export const MOVE_MAX = 7.2;
export const FRICTION = 0.8;
export const PPM = 18; // pixels climbed per metre of score
export const PLAT_H = 14;

const EASY_GAP = [44, 64];
const GAP: Record<Difficulty, number[]> = { easy: [62, 96], medium: [80, 124], hard: [98, 152] };
const RAMP_M: Record<Difficulty, number> = { easy: 650, medium: 430, hard: 280 };
const GAP_CAP = 172;

export const PLAYER_SPRITE = [
  "....BBBB....", "..BBBBBBBB..", ".BBBBBBBBBB.", ".BBWWBBWWBB.", ".BBWEBBWEBB.", ".BBBBBBBBBB.",
  ".BBBBBBBBBB.", "..BBBBBBBB..", "...BBBBBB...", "..BB....BB..", "..DD....DD..",
];
export const PS_W = 12;
export const PS_H = PLAYER_SPRITE.length;

export interface Platform { x: number; y: number; w: number }
export interface Player { x: number; y: number; vx: number; vy: number; w: number; h: number; face: 1 | -1 }
export interface World {
  player: Player; platforms: Platform[]; cameraY: number; startY: number; maxClimb: number; liveTier: number;
}
export interface Tiers { t1: number; t2: number; t3: number }
export type Rand = () => number;

export const playerSize = () => Math.max(40, Math.min(H * 0.085, 76));

const climbMetresAt = (startY: number, atY: number) => Math.max(0, (startY - atY) / PPM);

function rampK(startY: number, atY: number, d: Difficulty) {
  return Math.min(1, climbMetresAt(startY, atY) / RAMP_M[d]);
}

/** Vertical gap to the next platform: starts easy and spreads with altitude, then keeps creeping up. */
export function randGap(startY: number, atY: number, d: Difficulty, rand: Rand) {
  const g = GAP[d];
  const ramp = RAMP_M[d];
  const cm = climbMetresAt(startY, atY);
  const k = Math.min(1, cm / ramp);
  let lo = EASY_GAP[0] + (g[0] - EASY_GAP[0]) * k;
  let hi = EASY_GAP[1] + (g[1] - EASY_GAP[1]) * k;
  if (cm > ramp) { const ex = Math.min(0.3, (cm - ramp) / (ramp * 3)); lo *= 1 + ex; hi *= 1 + ex; }
  hi = Math.min(hi, GAP_CAP);
  lo = Math.min(lo, hi - 6);
  return lo + rand() * (hi - lo);
}

export function platWidthAt(startY: number, atY: number, d: Difficulty) {
  const wide = Math.max(58, Math.min(W * 0.26, 132));
  const narrow = Math.max(52, Math.min(W * 0.17, 96));
  let w = wide + (narrow - wide) * rampK(startY, atY, d);
  if (d === "hard") w *= 0.9;
  if (d === "easy") w *= 1.08;
  const cm = climbMetresAt(startY, atY);
  const ramp = RAMP_M[d];
  if (cm > ramp) w *= 1 - Math.min(0.15, (cm - ramp) / (ramp * 4));
  return Math.max(46, w);
}

const randX = (w: number, rand: Rand) => rand() * Math.max(1, W - w);

export function newWorld(d: Difficulty, rand: Rand = Math.random): World {
  const ph = playerSize();
  const player: Player = { x: W / 2, y: 0, vx: 0, vy: JUMP_V, w: ph * (PS_W / PS_H), h: ph, face: 1 };
  const startY = 0;
  const cameraY = player.y - H * 0.6;
  const pw0 = platWidthAt(startY, ph * 0.9, d);
  const platforms: Platform[] = [{ x: player.x - pw0 / 2, y: ph * 0.9, w: pw0 }];
  let y = platforms[0].y;
  const topLimit = cameraY - H;
  while (y > topLimit) {
    y -= randGap(startY, y, d, rand);
    const w = platWidthAt(startY, y, d);
    platforms.push({ x: randX(w, rand), y, w });
  }
  return { player, platforms, cameraY, startY, maxClimb: 0, liveTier: 0 };
}

export const metres = (w: World) => Math.max(0, Math.floor(w.maxClimb / PPM));

export function tierForMetres(m: number, t: Tiers) {
  return m >= t.t3 ? 3 : m >= t.t2 ? 2 : m >= t.t1 ? 1 : 0;
}
export const tierThreshold = (tier: number, t: Tiers) => (tier === 3 ? t.t3 : tier === 2 ? t.t2 : t.t1);

function ensurePlatforms(w: World, d: Difficulty, rand: Rand) {
  let top = Infinity;
  for (const p of w.platforms) if (p.y < top) top = p.y;
  const need = w.cameraY - H;
  while (top > need) {
    top -= randGap(w.startY, top, d, rand);
    const pw = platWidthAt(w.startY, top, d);
    w.platforms.push({ x: randX(pw, rand), y: top, w: pw });
  }
  const cutoff = w.cameraY + H + 120;
  w.platforms = w.platforms.filter((p) => p.y < cutoff);
}

export interface StepResult { bounced: boolean; tierUp: number; dead: boolean }

/** One fixed 60 Hz step. `moveDir` is -1, 0 or 1. Collision is swept so a fast fall can't clip through a platform. */
export function stepWorld(w: World, moveDir: number, d: Difficulty, tiers: Tiers, rand: Rand = Math.random): StepResult {
  const ph = w.player;
  const out: StepResult = { bounced: false, tierUp: 0, dead: false };

  if (moveDir !== 0) { ph.vx += moveDir * MOVE_ACC; ph.face = moveDir > 0 ? 1 : -1; }
  else ph.vx *= FRICTION;
  ph.vx = Math.max(-MOVE_MAX, Math.min(MOVE_MAX, ph.vx));
  ph.x += ph.vx;
  if (ph.x < 0) ph.x += W;
  else if (ph.x > W) ph.x -= W;

  ph.vy += GRAV;
  if (ph.vy > VY_CAP) ph.vy = VY_CAP;
  const prevFoot = ph.y + ph.h / 2;
  ph.y += ph.vy;
  const foot = ph.y + ph.h / 2;

  if (ph.vy > 0) {
    const phw = ph.w * 0.42;
    let hit: Platform | null = null;
    let hitY = Infinity;
    for (const p of w.platforms) {
      if (prevFoot <= p.y && foot >= p.y) {
        const overlap = (ph.x + phw > p.x && ph.x - phw < p.x + p.w) ||
          (ph.x + phw - W > p.x && ph.x - phw - W < p.x + p.w) ||
          (ph.x + phw + W > p.x && ph.x - phw + W < p.x + p.w);
        if (overlap && p.y < hitY) { hit = p; hitY = p.y; }
      }
    }
    if (hit) { ph.y = hit.y - ph.h / 2; ph.vy = JUMP_V; out.bounced = true; }
  }

  const camTarget = ph.y - H * 0.6;
  if (camTarget < w.cameraY) w.cameraY = camTarget;

  const climb = w.startY - ph.y;
  if (climb > w.maxClimb) w.maxClimb = climb;
  const t = tierForMetres(metres(w), tiers);
  if (t > w.liveTier) { w.liveTier = t; out.tierUp = t; }
  ensurePlatforms(w, d, rand);

  if (ph.y - ph.h / 2 - w.cameraY > H) out.dead = true;
  return out;
}

/** Pick a prize from the reached tier; an empty tier falls back to the highest lower tier with stock. */
export function pickPrize(prizes: JumpPrize[], reached: number, rand: Rand = Math.random) {
  for (let t = reached; t >= 1; t--) {
    const pool = prizes.filter((p) => p.tier === t && p.count > 0);
    if (pool.length) return { prize: pool[Math.floor(rand() * pool.length)], awardedTier: t, fellBack: t < reached };
  }
  return null;
}

export const totalStock = (prizes: JumpPrize[]) => prizes.reduce((a, p) => a + Math.max(0, p.count), 0);
