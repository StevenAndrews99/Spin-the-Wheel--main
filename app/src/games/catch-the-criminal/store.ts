import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_CATCH } from "./defaults";
import type { CatchConfig, CatchPrize, LookStyle, Speed } from "./types";

const KEY = "lvt_catch_the_criminal_v1";
const LEGACY_KEY = "lvt_catch-the-criminal_v1"; // the earlier standalone page

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function prizeFrom(p: Partial<CatchPrize>, i: number): CatchPrize {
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
  };
}

export function normalizeCatch(raw: unknown): CatchConfig {
  const base = clone(DEFAULT_CATCH);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<CatchConfig>;
  const cfg: CatchConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) cfg.prizes = r.prizes.slice(0, 12).map(prizeFrom);
  if (!["easy", "medium", "hard"].includes(cfg.speed)) cfg.speed = "medium";
  if (!["figure", "pixel", "emoji"].includes(cfg.look)) cfg.look = "figure";
  cfg.maxFigures = Math.max(1, Math.min(30, Math.floor(Number(cfg.maxFigures) || 12)));
  cfg.spotlight = Math.max(40, Math.min(220, Math.floor(Number(cfg.spotlight) || 90)));
  cfg.volume = Math.max(0, Math.min(1, Number(cfg.volume) || 0));
  cfg.autoDismissSeconds = Math.min(120, Math.max(2, Number(cfg.autoDismissSeconds) || 8));
  return cfg;
}

// Earlier-page prize names that are the same product as one the other games use, so their stock is shared.
const KNOWN: Array<[RegExp, string]> = [
  [/flash/i, "lvt-flashlight"], [/hat/i, "lvt-hat"], [/lego/i, "lvt-lego-set"], [/golf/i, "lvt-golf-ball"],
  [/gun ?safe/i, "gun-safe"], [/air fresh/i, "air-freshener"], [/solo/i, "solo-stove"],
  [/wallet/i, "lvt-wallet"], [/multi/i, "lvt-multi-tool"], [/coin/i, "challenge-coin"], [/divot/i, "divot-tool"],
];
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prize";

/** Convert the earlier page's saved settings (slots/game/theme) so a browser that ran it keeps its setup. */
function fromLegacy(raw: unknown): CatchConfig | null {
  const o = raw as { slots?: Array<Record<string, unknown>>; hint?: string; game?: Record<string, unknown>; theme?: Record<string, unknown>; volume?: number } | null;
  if (!o || !Array.isArray(o.slots) || o.slots.length < 1) return null;
  const cfg = clone(DEFAULT_CATCH);
  cfg.prizes = o.slots.slice(0, 12).map((s, i) => {
    const name = String(s.name ?? `PRIZE ${i + 1}`).trim();
    return prizeFrom({
      id: KNOWN.find(([re]) => re.test(name))?.[1] ?? slug(name), label: name.toUpperCase(), color: String(s.color ?? ""),
      icon: String(s.slotImg ?? ""), img: String(s.prizeImg || s.slotImg || ""), count: Number(s.inventory) || 0,
    }, i);
  });
  if (typeof o.hint === "string" && o.hint) cfg.hint = o.hint;
  const g = o.game ?? {}, t = o.theme ?? {};
  if (typeof g.speed === "string") cfg.speed = g.speed as Speed;
  if (typeof g.count === "number") cfg.maxFigures = g.count;
  if (typeof g.spotlight === "number") cfg.spotlight = g.spotlight;
  if (typeof g.style === "string") cfg.look = g.style as LookStyle;
  if (typeof g.figureImg === "string" && g.figureImg) cfg.figureImg = g.figureImg;
  if (typeof t.unitImg === "string" && t.unitImg) cfg.unitImg = t.unitImg;
  if (t.type === "image" && typeof t.image === "string" && t.image) cfg.bgImage = t.image;
  else if (t.type === "color") cfg.bgImage = "";
  if (typeof t.color === "string") cfg.bgColor = t.color;
  if (typeof o.volume === "number") cfg.volume = o.volume;
  return normalizeCatch(cfg);
}

/** Counts always come from the stock shared with the other games. */
export function withStock(config: CatchConfig): CatchConfig {
  return { ...config, prizes: withSharedCounts("catch-the-criminal", config.prizes) };
}

export function loadCatch(): { config: CatchConfig; hadSaved: boolean } {
  const found = loadOwn();
  return { config: withStock(found.config), hadSaved: found.hadSaved };
}

function loadOwn(): { config: CatchConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeCatch(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = fromLegacy(JSON.parse(legacy));
      if (migrated) return { config: migrated, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_CATCH), hadSaved: false };
}

export function saveCatch(config: CatchConfig): boolean {
  publishCounts(config.prizes);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}

export async function fetchSharedCatch(): Promise<CatchConfig | null> {
  try {
    const res = await fetch("config/catch-the-criminal.json", { cache: "no-store" });
    return res.ok ? normalizeCatch(await res.json()) : null;
  } catch { return null; }
}
