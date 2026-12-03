import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_MATCH } from "./defaults";
import type { MatchConfig, MatchPrize } from "./types";

const KEY = "lvt_match_win_v1";
const LEGACY_KEY = "matchWinConfig_v1"; // the earlier standalone page

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function prizeFrom(p: Partial<MatchPrize>, i: number): MatchPrize {
  return {
    id: String(p.id ?? `prize-${i}`),
    label: String(p.label ?? `PRIZE ${i + 1}`),
    winText: String(p.winText ?? p.label ?? ""),
    color: String(p.color ?? "#00A19A"),
    textColor: String(p.textColor ?? ""),
    icon: String(p.icon ?? ""),
    img: String(p.img ?? ""),
    imgSize: String(p.imgSize ?? "contain"),
    imgAlign: String(p.imgAlign ?? "center center"),
    count: Math.max(0, Math.floor(Number(p.count) || 0)),
  };
}

export function normalizeMatch(raw: unknown): MatchConfig {
  const base = clone(DEFAULT_MATCH);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<MatchConfig>;
  const cfg: MatchConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) cfg.prizes = r.prizes.slice(0, 12).map(prizeFrom);
  cfg.autoDismissSeconds = Math.min(120, Math.max(2, Number(cfg.autoDismissSeconds) || 8));
  return cfg;
}

// Earlier-page prize names that are the same product as an approved prize, so their stock is shared.
const KNOWN: Array<[RegExp, string]> = [
  [/lego/i, "lvt-lego-set"], [/wallet/i, "lvt-wallet"], [/multi/i, "lvt-multi-tool"],
  [/coin/i, "challenge-coin"], [/divot/i, "divot-tool"], [/air fresh/i, "air-freshener"],
];
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prize";

/** Convert the earlier page's saved settings (name/inventory/slotImg/prizeImg/accent) so a browser that ran it keeps its prizes. */
function fromLegacy(raw: unknown): MatchConfig | null {
  const o = raw as { prizes?: Array<Record<string, unknown>>; cardBack?: { type?: string; image?: string }; accent?: string; subhead?: string } | null;
  if (!o || !Array.isArray(o.prizes) || o.prizes.length < 1) return null;
  const cfg = clone(DEFAULT_MATCH);
  cfg.prizes = o.prizes.slice(0, 12).map((p, i) => {
    const name = String(p.name ?? `PRIZE ${i + 1}`).trim();
    return prizeFrom({
      id: KNOWN.find(([re]) => re.test(name))?.[1] ?? slug(name), label: name.toUpperCase(), color: String(p.color ?? ""),
      icon: String(p.slotImg ?? ""), img: String(p.prizeImg || p.slotImg || ""), count: Number(p.inventory) || 0,
    }, i);
  });
  if (o.cardBack?.type === "image" && o.cardBack.image) cfg.cardBack = String(o.cardBack.image);
  if (typeof o.subhead === "string") cfg.subhead = o.subhead;
  return cfg;
}

/** Counts always come from the stock shared with the other games. */
export function withStock(config: MatchConfig): MatchConfig {
  return { ...config, prizes: withSharedCounts("match-win", config.prizes) };
}

export function loadMatch(): { config: MatchConfig; hadSaved: boolean } {
  const found = loadOwn();
  return { config: withStock(found.config), hadSaved: found.hadSaved };
}

function loadOwn(): { config: MatchConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeMatch(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = fromLegacy(JSON.parse(legacy));
      if (migrated) return { config: migrated, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_MATCH), hadSaved: false };
}

export function saveMatch(config: MatchConfig): boolean {
  publishCounts(config.prizes);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}

export async function fetchSharedMatch(): Promise<MatchConfig | null> {
  try {
    const res = await fetch("config/match-win.json", { cache: "no-store" });
    return res.ok ? normalizeMatch(await res.json()) : null;
  } catch { return null; }
}
