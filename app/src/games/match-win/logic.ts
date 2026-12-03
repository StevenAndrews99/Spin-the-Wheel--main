import { ITEMS_PER_MATCH, MAX_PAIRS } from "./defaults";
import type { MatchPrize } from "./types";

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface BoardPlan {
  /** One prize id per pair. */
  slots: string[];
  pairs: number;
  wantedPairs: number;
  capped: boolean;
  distinct: number;
  totalInv: number;
}

/**
 * Each in-stock prize adds one pair per ITEMS_PER_MATCH items it holds (minimum one), so a prize with
 * 50 items shows as five pairs. Over MAX_PAIRS the pairs are sampled at random so the mix stays fair.
 */
export function planBoard(prizes: MatchPrize[], rnd: () => number = Math.random): BoardPlan {
  const active = prizes.filter((p) => p.count > 0);
  let slots: string[] = [];
  for (const p of active) {
    const pairs = Math.max(1, Math.floor(p.count / ITEMS_PER_MATCH));
    for (let k = 0; k < pairs; k++) slots.push(p.id);
  }
  const wantedPairs = slots.length;
  const capped = wantedPairs > MAX_PAIRS;
  if (capped) slots = shuffle(slots, rnd).slice(0, MAX_PAIRS);
  return { slots, pairs: slots.length, wantedPairs, capped, distinct: active.length, totalInv: active.reduce((a, p) => a + p.count, 0) };
}

/** Two cards per pair, shuffled. */
export function dealDeck(slots: string[], rnd: () => number = Math.random): string[] {
  return shuffle(slots.flatMap((id) => [id, id]), rnd);
}

export interface Grid { cols: number; rows: number; cardW: number; cardH: number; gap: number }

/**
 * Choose columns/rows that make the cards (3:4) as large as possible inside w x h.
 * A grid with no empty cells is preferred unless a ragged one is at least 25% bigger.
 */
export function layoutGrid(count: number, w: number, h: number): Grid {
  const gap = count > 24 ? 12 : count > 8 ? 20 : 28;
  let clean: Grid | null = null, any: Grid | null = null;
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const byW = (w - gap * (cols - 1)) / cols;
    const byH = ((h - gap * (rows - 1)) / rows) * 0.75;
    const cardW = Math.min(byW, byH);
    if (cardW <= 0) continue;
    const g = { cols, rows, cardW: Math.floor(cardW), cardH: Math.floor((cardW * 4) / 3), gap };
    if (!any || g.cardW > any.cardW) any = g;
    if (cols * rows === count && (!clean || g.cardW > clean.cardW)) clean = g;
  }
  const fallback = { cols: 1, rows: count, cardW: 24, cardH: 32, gap };
  return clean && any && clean.cardW >= any.cardW * 0.8 ? clean : any ?? fallback;
}
