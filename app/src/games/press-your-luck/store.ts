import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_LAYOUT, DEFAULT_PYL, SQUARES } from "./defaults";
import type { Cell, PylConfig, PylPrize } from "./types";

const KEY = "lvt_press_your_luck_v2"; // v2: restyled to the approved look (v1 saves held the earlier tile art)
const LEGACY_KEY = "lvt_press-your-luck_v1"; // the earlier standalone page

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function prizeFrom(p: Partial<PylPrize>, i: number): PylPrize {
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

function layoutFrom(raw: unknown): Cell[] {
  if (!Array.isArray(raw) || raw.length !== SQUARES) return clone(DEFAULT_LAYOUT);
  return raw.map((c): Cell => (c && c.type === "prize" && c.prizeId ? { type: "prize", prizeId: String(c.prizeId) } : { type: "whammy" }));
}

export function normalizePyl(raw: unknown): PylConfig {
  const base = clone(DEFAULT_PYL);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<PylConfig>;
  const cfg: PylConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) cfg.prizes = r.prizes.slice(0, 12).map(prizeFrom);
  cfg.layout = layoutFrom(r.layout);
  cfg.whammyProb = Math.max(0, Math.min(0.4, Number(cfg.whammyProb) || 0));
  cfg.autoDismissSeconds = Math.min(120, Math.max(2, Number(cfg.autoDismissSeconds) || 8));
  return cfg;
}

// Earlier-page prize ids that are the same product as an approved prize, so their stock is shared.
const LEGACY_IDS: Record<string, string> = {
  gunsafe: "gun-safe", golfballs: "lvt-golf-ball", divot: "divot-tool", airfreshener: "air-freshener",
  flashlight: "lvt-flashlight", legokit: "lvt-lego-set", multitool: "lvt-multi-tool", wallet: "lvt-wallet", hat: "lvt-hat",
};
const mapId = (id: string) => LEGACY_IDS[id] ?? id;

/** Convert the earlier page's saved setup (prizes, stock, squares, odds, tagline). Artwork comes from the approved look. */
function fromLegacy(raw: unknown): PylConfig | null {
  const o = raw as Record<string, unknown> | null;
  if (!o || !Array.isArray(o.prizes) || o.prizes.length < 1) return null;
  const cfg = clone(DEFAULT_PYL);
  const byId = new Map(cfg.prizes.map((p) => [p.id, p]));
  cfg.prizes = (o.prizes as Array<Record<string, unknown>>).slice(0, 12).map((p, i) => {
    const id = mapId(String(p.id ?? `prize-${i}`));
    const known = byId.get(id);
    return prizeFrom({ ...(known ?? {}), id, label: String(p.name ?? known?.label ?? `PRIZE ${i + 1}`).toUpperCase(), count: Number(p.inventory) || 0 }, i);
  });
  if (Array.isArray(o.layout) && o.layout.length === SQUARES) {
    cfg.layout = layoutFrom((o.layout as Array<Record<string, unknown>>).map((c) => (c.type === "prize" ? { type: "prize", prizeId: mapId(String(c.prizeId)) } : c)));
  }
  if (typeof o.whammyProb === "number") cfg.whammyProb = Math.max(0, Math.min(0.4, o.whammyProb));
  if (typeof o.idleSub === "string" && o.idleSub) cfg.tagline = o.idleSub;
  return cfg;
}

/** Counts always come from the stock shared with the other games. */
export function withStock(config: PylConfig): PylConfig {
  return { ...config, prizes: withSharedCounts("press-your-luck", config.prizes) };
}

export function loadPyl(): { config: PylConfig; hadSaved: boolean } {
  const found = loadOwn();
  return { config: withStock(found.config), hadSaved: found.hadSaved };
}

function loadOwn(): { config: PylConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizePyl(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = fromLegacy(JSON.parse(legacy));
      if (migrated) return { config: migrated, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_PYL), hadSaved: false };
}

export function savePyl(config: PylConfig): boolean {
  publishCounts(config.prizes);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}

export async function fetchSharedPyl(): Promise<PylConfig | null> {
  try {
    const res = await fetch("config/press-your-luck.json", { cache: "no-store" });
    return res.ok ? normalizePyl(await res.json()) : null;
  } catch { return null; }
}
