import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_CONFIG } from "./defaults";
import type { WheelConfig } from "./types";

const KEY = "lvt_prize_wheel_v1";
// Keys the approved Tauri build used. We read its inventory once so a
// kiosk that already has stock counts doesn't start from zero.
const LEGACY_INVENTORY = "@inventory3";

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

/** Merge a stored/imported object over the defaults so older saves keep working. */
export function normalizeConfig(raw: unknown): WheelConfig {
  const base = clone(DEFAULT_CONFIG);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<WheelConfig>;
  const cfg: WheelConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) {
    cfg.prizes = r.prizes.map((p, i) => ({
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
      winPerc: Math.max(0, Math.floor(Number(p.winPerc) || 0)),
    }));
  }
  return cfg;
}

/** Counts always come from the stock shared with the other games. */
export function withStock(config: WheelConfig): WheelConfig {
  return { ...config, prizes: withSharedCounts("prize-wheel", config.prizes) };
}

export function loadConfig(): { config: WheelConfig; hadSaved: boolean } {
  const found = loadOwn();
  return { config: withStock(found.config), hadSaved: found.hadSaved };
}

function loadOwn(): { config: WheelConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeConfig(JSON.parse(raw)), hadSaved: true };
  } catch { /* fall through to defaults */ }

  const config = clone(DEFAULT_CONFIG);
  try {
    const legacy = localStorage.getItem(LEGACY_INVENTORY);
    if (legacy) {
      const inv = JSON.parse(legacy) as Record<string, { count?: number; winPerc?: number }>;
      config.prizes = config.prizes.map((p) => ({
        ...p,
        count: inv[p.id]?.count ?? p.count,
        winPerc: inv[p.id]?.winPerc ?? p.winPerc,
      }));
    }
  } catch { /* ignore */ }
  return { config, hadSaved: false };
}

export function saveConfig(config: WheelConfig): boolean {
  publishCounts(config.prizes);
  try {
    localStorage.setItem(KEY, JSON.stringify(config));
    return true;
  } catch {
    return false; // storage full or blocked (private mode) — caller can warn
  }
}

export function clearConfig() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/**
 * Optional shared setup: if `config/prize-wheel.json` sits next to index.html and this
 * browser has nothing saved yet, use it. This is how one manager's setup reaches every kiosk.
 */
export async function fetchSharedConfig(): Promise<WheelConfig | null> {
  try {
    const res = await fetch("config/prize-wheel.json", { cache: "no-store" });
    if (!res.ok) return null;
    return normalizeConfig(await res.json());
  } catch {
    return null;
  }
}
