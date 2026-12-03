import { SPEEDS, STOCK_PER_FIGURE } from "./defaults";
import type { CatchPrize, Speed } from "./types";

export const W = 1080;
export const H = 1920;
/** Criminals roam below the header art. */
export const ROAM_TOP = 700;
/** Figure height in stage pixels (the earlier page capped it at 58). */
export const FIG = 58;
export const HANDOVER_MS = 900;
export const SPOT_LIFE = 560;
const MARGIN = FIG * 0.55;

const EMOJIS = ["🕵️", "🦹", "👺", "🥷", "👾", "🤖", "👹", "🧟", "🐺", "😈", "👻", "🃏"];

export interface Criminal {
  prize: CatchPrize;
  x: number; y: number; dir: number; turn: number; phase: number; emoji: string;
}

export const figuresFor = (count: number) => (count > 0 ? Math.ceil(count / STOCK_PER_FIGURE) : 0);

/**
 * One criminal per 5 of a prize in stock (rounded up), capped at `cap` on screen. When over the cap every
 * stocked prize still keeps one runner before any prize gets a second.
 */
export function spawnList(prizes: CatchPrize[], cap: number): CatchPrize[] {
  const list: CatchPrize[] = [];
  for (const p of prizes) for (let i = 0; i < figuresFor(p.count); i++) list.push(p);
  const max = Math.max(1, cap);
  if (list.length <= max) return list;
  const seen = new Set<string>(), firsts: CatchPrize[] = [], rest: CatchPrize[] = [];
  for (const p of list) { if (!seen.has(p.id)) { seen.add(p.id); firsts.push(p); } else rest.push(p); }
  return firsts.concat(rest).slice(0, max);
}

export function spawn(prizes: CatchPrize[], cap: number, rnd: () => number = Math.random): Criminal[] {
  return spawnList(prizes, cap).map((prize, i) => ({
    prize,
    x: MARGIN + rnd() * (W - 2 * MARGIN),
    y: ROAM_TOP + MARGIN + rnd() * (H - ROAM_TOP - 2 * MARGIN),
    dir: rnd() * Math.PI * 2, turn: 0, phase: rnd() * Math.PI * 2, emoji: EMOJIS[i % EMOJIS.length],
  }));
}

/** One 60 Hz step of wandering. */
export function step(list: Criminal[], speed: Speed, rnd: () => number = Math.random) {
  const sp = SPEEDS[speed] ?? SPEEDS.medium;
  for (const c of list) {
    if (--c.turn <= 0) { c.dir += (rnd() - 0.5) * 1.6; c.turn = 18 + ((rnd() * 42) | 0); }
    c.dir += (rnd() - 0.5) * 0.12;
    c.x += Math.cos(c.dir) * sp;
    c.y += Math.sin(c.dir) * sp;
    if (c.x < MARGIN) { c.x = MARGIN; c.dir = Math.PI - c.dir; }
    else if (c.x > W - MARGIN) { c.x = W - MARGIN; c.dir = Math.PI - c.dir; }
    if (c.y < ROAM_TOP + MARGIN) { c.y = ROAM_TOP + MARGIN; c.dir = -c.dir; }
    else if (c.y > H - MARGIN) { c.y = H - MARGIN; c.dir = -c.dir; }
  }
}

/** The criminal nearest the tap, if one is inside the spotlight. */
export function catchAt(list: Criminal[], x: number, y: number, radius: number): Criminal | null {
  let best: Criminal | null = null, bestD = Infinity;
  for (const c of list) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d <= radius && d < bestD) { best = c; bestD = d; }
  }
  return best;
}

/** Strength of a tap flash: quick open, slow fade. */
export function spotK(age: number): number {
  const f = age / SPOT_LIFE;
  if (f >= 1) return 0;
  const k = f < 0.12 ? f / 0.12 : 1 - (f - 0.12) / 0.88;
  return k < 0 ? 0 : k > 1 ? 1 : k;
}
