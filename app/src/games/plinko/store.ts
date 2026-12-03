import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_PLINKO } from "./defaults";
import type { PlinkoConfig, Slot } from "./types";

const KEY = "lvt_plinko_v1";
const LEGACY_KEY = "plinkoConfig_v1"; // the earlier standalone Plinko page

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function slotFrom(s: Partial<Slot>, i: number): Slot {
  return {
    id: String(s.id ?? `slot-${i}`),
    label: String(s.label ?? `PRIZE ${i + 1}`),
    winText: String(s.winText ?? s.label ?? ""),
    color: String(s.color ?? "#00A19A"),
    textColor: String(s.textColor ?? ""),
    icon: String(s.icon ?? ""),
    img: String(s.img ?? ""),
    imgSize: String(s.imgSize ?? "contain"),
    imgAlign: String(s.imgAlign ?? "center center"),
    count: Math.max(0, Math.floor(Number(s.count) || 0)),
  };
}

export function normalizePlinko(raw: unknown): PlinkoConfig {
  const base = clone(DEFAULT_PLINKO);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<PlinkoConfig>;
  const cfg: PlinkoConfig = { ...base, ...r, version: 1, ball: { ...base.ball, ...(r.ball ?? {}) } };
  if (Array.isArray(r.slots) && r.slots.length >= 2) cfg.slots = r.slots.slice(0, 12).map(slotFrom);
  cfg.volume = Math.max(0, Math.min(1, Number(cfg.volume) || 0));
  return cfg;
}

/** Convert the earlier page's saved settings (name/inventory/slotImg/prizeImg) so a browser that ran it keeps its prizes. */
function fromLegacy(raw: unknown): PlinkoConfig | null {
  const o = raw as { slots?: Array<Record<string, unknown>>; theme?: Record<string, unknown>; ball?: Record<string, unknown>; volume?: number } | null;
  if (!o || !Array.isArray(o.slots) || o.slots.length < 2) return null;
  const cfg = clone(DEFAULT_PLINKO);
  cfg.slots = o.slots.slice(0, 12).map((s, i) => slotFrom({
    id: `slot-${i}`, label: String(s.name ?? `PRIZE ${i + 1}`).toUpperCase(), color: String(s.color ?? ""),
    icon: String(s.slotImg ?? ""), img: String(s.prizeImg || s.slotImg || ""), count: Number(s.inventory) || 0,
  }, i));
  if (o.ball && Number(o.ball.radius)) cfg.ball.radius = Number(o.ball.radius);
  if (typeof o.volume === "number") cfg.volume = o.volume;
  return cfg;
}

/** Counts always come from the stock shared with the other games. */
export function withStock(config: PlinkoConfig): PlinkoConfig {
  return { ...config, slots: withSharedCounts("plinko", config.slots) };
}

export function loadPlinko(): { config: PlinkoConfig; hadSaved: boolean } {
  const found = loadOwn();
  return { config: withStock(found.config), hadSaved: found.hadSaved };
}

function loadOwn(): { config: PlinkoConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizePlinko(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = fromLegacy(JSON.parse(legacy));
      if (migrated) return { config: migrated, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_PLINKO), hadSaved: false };
}

export function savePlinko(config: PlinkoConfig): boolean {
  publishCounts(config.slots);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}

export async function fetchSharedPlinko(): Promise<PlinkoConfig | null> {
  try {
    const res = await fetch("config/plinko.json", { cache: "no-store" });
    return res.ok ? normalizePlinko(await res.json()) : null;
  } catch { return null; }
}
