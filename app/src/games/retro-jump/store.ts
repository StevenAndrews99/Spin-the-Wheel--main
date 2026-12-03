import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_JUMP, MAX_PRIZES } from "./defaults";
import type { BoardEntry, Difficulty, JumpConfig, JumpPrize, Tier } from "./types";

const KEY = "lvt_retro_jump_v2";
const LEGACY_KEY = "lvt_retro-jump_v1"; // the earlier standalone page
const BOARD_KEY = "lvt_retro-jump_leaderboard_v1"; // same key and shape as the earlier page, so scores carry over

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const asTier = (v: unknown): Tier => { const n = Math.floor(Number(v)); return n === 2 ? 2 : n === 3 ? 3 : 1; };

function prizeFrom(p: Partial<JumpPrize>, i: number): JumpPrize {
  return {
    id: String(p.id ?? `prize-${i}`),
    label: String(p.label ?? `PRIZE ${i + 1}`),
    winText: String(p.winText ?? p.label ?? ""),
    color: String(p.color ?? "#00A19A"),
    icon: String(p.icon ?? ""),
    img: String(p.img ?? ""),
    imgSize: String(p.imgSize ?? "contain"),
    imgAlign: String(p.imgAlign ?? "center center"),
    count: Math.max(0, Math.floor(Number(p.count) || 0)),
    tier: asTier(p.tier),
  };
}

/** Keep the three thresholds strictly increasing. */
function fixTiers(t: Partial<JumpConfig["tiers"]> | undefined) {
  const d = DEFAULT_JUMP.tiers;
  const a = [t?.t1, t?.t2, t?.t3].map((v, i) => Math.max(1, Math.floor(Number(v)) || [d.t1, d.t2, d.t3][i])).sort((x, y) => x - y);
  if (a[1] <= a[0]) a[1] = a[0] + 1;
  if (a[2] <= a[1]) a[2] = a[1] + 1;
  return { t1: a[0], t2: a[1], t3: a[2] };
}

export function normalizeJump(raw: unknown): JumpConfig {
  const base = clone(DEFAULT_JUMP);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<JumpConfig>;
  const cfg: JumpConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) cfg.prizes = r.prizes.slice(0, MAX_PRIZES).map(prizeFrom);
  cfg.tiers = fixTiers(r.tiers);
  if (!["easy", "medium", "hard"].includes(cfg.difficulty)) cfg.difficulty = "medium";
  cfg.tilt = !!cfg.tilt;
  cfg.volume = Math.min(1, Math.max(0, Number(cfg.volume) || 0));
  cfg.autoDismissSeconds = Math.min(120, Math.max(2, Number(cfg.autoDismissSeconds) || 8));
  return cfg;
}

const KNOWN: Array<[RegExp, string]> = [
  [/lego/i, "lvt-lego-set"], [/wallet/i, "lvt-wallet"], [/multi/i, "lvt-multi-tool"],
  [/coin/i, "challenge-coin"], [/divot/i, "divot-tool"], [/air fresh/i, "air-freshener"],
];
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prize";

/** Convert the earlier page's saved settings so a browser that ran it keeps prizes, tiers and difficulty. */
function fromLegacy(raw: unknown): JumpConfig | null {
  const o = raw as {
    title?: string; hint?: string; tiers?: JumpConfig["tiers"]; game?: { difficulty?: string; tilt?: boolean };
    slots?: Array<Record<string, unknown>>; theme?: Record<string, unknown>; volume?: number;
  } | null;
  if (!o || !Array.isArray(o.slots) || o.slots.length < 1) return null;
  const cfg = clone(DEFAULT_JUMP);
  cfg.prizes = o.slots.slice(0, MAX_PRIZES).map((s, i) => {
    const name = String(s.name ?? `PRIZE ${i + 1}`).trim();
    return prizeFrom({
      id: KNOWN.find(([re]) => re.test(name))?.[1] ?? slug(name), label: name.toUpperCase(), color: String(s.color ?? ""),
      icon: String(s.slotImg ?? ""), img: String(s.prizeImg || s.slotImg || ""), count: Number(s.inventory) || 0, tier: asTier(s.tier),
    }, i);
  });
  cfg.tiers = fixTiers(o.tiers);
  if (o.game?.difficulty && ["easy", "medium", "hard"].includes(o.game.difficulty)) cfg.difficulty = o.game.difficulty as Difficulty;
  cfg.tilt = !!o.game?.tilt;
  if (typeof o.volume === "number") cfg.volume = o.volume;
  if (typeof o.title === "string" && o.title.trim()) cfg.title = o.title.toUpperCase();
  if (typeof o.hint === "string" && o.hint.trim()) cfg.hint = o.hint;
  // Colours/sprites from the earlier page are kept only when they were customised pictures; its green defaults are not the approved look.
  const th = o.theme ?? {};
  if (typeof th.playerImg === "string") cfg.playerImg = th.playerImg;
  if (typeof th.platImg === "string") cfg.platImg = th.platImg;
  if (th.type === "image" && typeof th.image === "string") cfg.bgImage = th.image;
  return cfg;
}

export const withStock = (c: JumpConfig): JumpConfig => ({ ...c, prizes: withSharedCounts("retro-jump", c.prizes) });

function loadOwn(): { config: JumpConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeJump(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = fromLegacy(JSON.parse(legacy));
      if (migrated) return { config: migrated, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_JUMP), hadSaved: false };
}

export function loadJump() {
  const f = loadOwn();
  return { config: withStock(f.config), hadSaved: f.hadSaved };
}

export function saveJump(config: JumpConfig): boolean {
  publishCounts(config.prizes);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}

export async function fetchSharedJump(): Promise<JumpConfig | null> {
  try {
    const res = await fetch("config/retro-jump.json", { cache: "no-store" });
    return res.ok ? normalizeJump(await res.json()) : null;
  } catch { return null; }
}

/* Leaderboard: top 5 on this device. Not part of the exported setup. */
export function loadBoard(): BoardEntry[] {
  try {
    const a = JSON.parse(localStorage.getItem(BOARD_KEY) ?? "[]");
    return Array.isArray(a) ? a.slice(0, 5) : [];
  } catch { return []; }
}
export function saveBoard(b: BoardEntry[]) {
  try { localStorage.setItem(BOARD_KEY, JSON.stringify(b.slice(0, 5))); } catch { /* ignore */ }
}
export const qualifies = (board: BoardEntry[], m: number) => m > 0 && (board.length < 5 || m > board[board.length - 1].metres);
export function addScore(board: BoardEntry[], e: BoardEntry): BoardEntry[] {
  return [...board, e].sort((a, b) => b.metres - a.metres || a.ts - b.ts).slice(0, 5);
}
