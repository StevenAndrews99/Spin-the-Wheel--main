import { SQUARES } from "./defaults";
import type { PylConfig, PylPrize } from "./types";

export type Tile = { type: "whammy" } | { type: "soldout"; prize: PylPrize } | { type: "prize"; prize: PylPrize };

/** The 18 live squares. A square whose prize was deleted becomes a Whammy; one with no stock is sold out. */
export function resolveBoard(c: Pick<PylConfig, "prizes" | "layout">): Tile[] {
  return c.layout.map((cell): Tile => {
    if (cell.type !== "prize") return { type: "whammy" };
    const prize = c.prizes.find((p) => p.id === cell.prizeId);
    if (!prize) return { type: "whammy" };
    return prize.count > 0 ? { type: "prize", prize } : { type: "soldout", prize };
  });
}

/**
 * Which square the board stops on. The Whammy % is the total chance of any Whammy; the rest is split evenly
 * across the live prize squares (so a prize on more squares wins more often). Sold-out squares are never landed on.
 */
export function pickTarget(board: Tile[], whammyProb: number, rnd: () => number = Math.random): number {
  const whammy: number[] = [], prize: number[] = [];
  board.forEach((t, i) => { if (t.type === "prize") prize.push(i); else if (t.type === "whammy") whammy.push(i); });
  const weights: Array<{ i: number; w: number }> = [];
  if (prize.length === 0) (whammy.length ? whammy : board.map((_, i) => i)).forEach((i) => weights.push({ i, w: 1 }));
  else if (whammy.length === 0) prize.forEach((i) => weights.push({ i, w: 1 }));
  else {
    whammy.forEach((i) => weights.push({ i, w: whammyProb / whammy.length }));
    prize.forEach((i) => weights.push({ i, w: (1 - whammyProb) / prize.length }));
  }
  const total = weights.reduce((s, x) => s + x.w, 0);
  let r = rnd() * total;
  for (const x of weights) { r -= x.w; if (r <= 0) return x.i; }
  return weights[weights.length - 1].i;
}

/** Steps (and the pause before each) from the square the board is on to the target, with one extra lap. */
export function decelPlan(from: number, target: number): number[] {
  const dist = ((target - from) % SQUARES + SQUARES) % SQUARES;
  const total = dist + SQUARES;
  return Array.from({ length: total }, (_, k) => 80 + 400 * Math.pow(k / total, 2.3));
}
