/**
 * One prize stock for every game. Counts are keyed by prize id (e.g. "lvt-wallet"), so a prize that
 * appears in the wheel and in Plinko is the same pile: giving one away in either reduces both.
 * Everything else (odds, colours, artwork, order) stays per game.
 */
const KEY = "lvt_inventory_v1";
const JOINED = "lvt_inventory_joined_v1";

export type Counts = Record<string, number>;

export function readInventory(): Counts {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return raw && typeof raw === "object" ? (raw as Counts) : {};
  } catch { return {}; }
}

function write(c: Counts) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage unavailable */ }
}

/** Record counts (e.g. after a win or after saving settings). */
export function setCounts(patch: Counts) {
  write({ ...readInventory(), ...patch });
}

/**
 * Bring a game's prizes under the shared stock and return the counts to use.
 * First time a game joins: a prize nobody has stocked takes this game's own count; when both sides have a
 * count the smaller wins (never promise more than might exist); a 0 on either side means "never stocked"
 * and yields to the other side's number.
 */
export function joinInventory(game: string, own: { id: string; count: number }[]): Counts {
  const shared = readInventory();
  let joined: string[] = [];
  try { joined = JSON.parse(localStorage.getItem(JOINED) ?? "[]"); } catch { /* none */ }
  const first = !joined.includes(game);
  const out: Counts = { ...shared };
  for (const { id, count } of own) {
    const s = shared[id];
    if (s === undefined) out[id] = count;
    else if (first && count > 0) out[id] = s > 0 ? Math.min(s, count) : count;
  }
  if (first) {
    try { localStorage.setItem(JOINED, JSON.stringify([...joined, game])); } catch { /* ignore */ }
  }
  write(out);
  return out;
}

/** Replace each prize's count with the shared one (prizes unknown to the inventory keep their own). */
export function withSharedCounts<T extends { id: string; count: number }>(game: string, prizes: T[]): T[] {
  const counts = joinInventory(game, prizes);
  return prizes.map((p) => ({ ...p, count: counts[p.id] ?? p.count }));
}

/** Write a game's counts to the shared stock. */
export function publishCounts(prizes: { id: string; count: number }[]) {
  setCounts(Object.fromEntries(prizes.map((p) => [p.id, p.count])));
}
