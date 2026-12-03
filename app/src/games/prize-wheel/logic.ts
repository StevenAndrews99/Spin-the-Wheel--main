import type { Prize } from "./types";

export const MIN_SPINS = 4;
export const MAX_SPINS = 8;

export function shuffle<T>(items: T[], rand = Math.random): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Weighted draw over prizes that are in stock. Returns an index into `prizes`, or -1 if nothing is in stock. */
export function pickPrizeIndex(prizes: Prize[], rand = Math.random): number {
  const inStock = prizes.map((p, idx) => ({ p, idx })).filter(({ p }) => p.count > 0);
  if (inStock.length === 0) return -1;
  // If the manager left every in-stock win % at zero, fall back to equal odds
  // rather than always landing on the last slice.
  const anyWeight = inStock.some(({ p }) => p.winPerc > 0);
  let total = 0;
  const bands = shuffle(inStock, rand).map(({ p, idx }) => {
    total += anyWeight ? p.winPerc : 1;
    return { idx, upTo: total };
  });
  const roll = rand() * total;
  return (bands.find((b) => roll < b.upTo) ?? bands[bands.length - 1]).idx;
}

/** Canvas angle (degrees, clockwise from 3 o'clock) of the fixed pointer at the top of the wheel. */
export const POINTER_ANGLE = 270;
/** Slice 0 is drawn starting at this angle before the wheel rotates; slice k starts at SLICE_ORIGIN - k * seg. */
export const SLICE_ORIGIN = 180;
/** Wheel rotation at which the pointer sits exactly on the leading edge of slice 0. */
const PHASE = POINTER_ANGLE - SLICE_ORIGIN; // 90

/** Which slice is under the pointer when the wheel is rotated by `rotation` degrees. */
export function sliceUnderPointer(rotation: number, count: number): number {
  const seg = 360 / count;
  for (let k = 0; k < count; k++) {
    const into = (((PHASE + k * seg - rotation) % 360) + 360) % 360;
    if (into < seg) return k;
  }
  return 0;
}

/** Position of the pointer measured in slice-widths past the last slice divider (integer part changes at each divider). */
export function dividerPhase(rotation: number, count: number): number {
  return ((((rotation - PHASE) % 360) + 360) % 360) / (360 / count);
}

/**
 * Decide where the wheel must stop. `current` is the wheel's resting rotation.
 * The winner is chosen first, then a stop inside that slice (never near a divider),
 * then 4-8 whole turns for drama. Works for any number of slices.
 */
export function planSpin(current: number, prizes: Prize[], rand = Math.random) {
  const prizeIndex = pickPrizeIndex(prizes, rand);
  if (prizeIndex < 0) return null;
  const seg = 360 / prizes.length;
  const into = 0.1 + rand() * 0.8; // fraction of the slice, clear of both dividers
  const stop = (((PHASE + prizeIndex * seg - into * seg) % 360) + 360) % 360;
  const turns = Math.round(MIN_SPINS + rand() * (MAX_SPINS - MIN_SPINS));
  const finalAngle = turns * 360 + (stop < current ? stop + 360 : stop);
  return { prizeIndex, finalAngle, nextRotation: stop };
}

export function hexToRgba(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(0,0,0,${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const totalWinPerc = (prizes: Prize[]) => prizes.reduce((s, p) => s + p.winPerc, 0);
export const totalStock = (prizes: Prize[]) => prizes.reduce((s, p) => s + p.count, 0);
