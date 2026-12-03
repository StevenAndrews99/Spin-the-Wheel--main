import { publishCounts, withSharedCounts } from "../../lib/inventory";
import { DEFAULT_SHOOTER, MAX_PRIZES } from "./defaults";
import type { BoardEntry, ShooterConfig, ShooterPrize, Spot } from "./types";

const KEY = "lvt_spotlight_shooter_v2";
const LEGACY_KEY = "lvt_spotlight-shooter_v1"; // the earlier standalone page (schema 2)
const BOARD_KEY = "lvt_spotlight-shooter_leaderboard_v1"; // same key and shape as the earlier page

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const num = (v: unknown, d: number, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

function prizeFrom(p: Partial<ShooterPrize>, i: number): ShooterPrize {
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
    minScore: Math.max(0, Math.floor(Number(p.minScore) || 0)),
  };
}
const spotsFrom = (a: unknown): Spot[] => Array.isArray(a)
  ? a.filter((s) => s && typeof s === "object").map((s) => ({ x: num((s as Spot).x, 50, 0, 100), y: num((s as Spot).y, 50, 0, 100) }))
  : [];

export function normalizeShooter(raw: unknown): ShooterConfig {
  const base = clone(DEFAULT_SHOOTER);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<ShooterConfig>;
  const cfg: ShooterConfig = { ...base, ...r, version: 1 };
  if (Array.isArray(r.prizes) && r.prizes.length > 0) cfg.prizes = r.prizes.slice(0, MAX_PRIZES).map(prizeFrom);
  const spots = spotsFrom(r.spots);
  cfg.spots = spots.length ? spots : base.spots;
  cfg.origin = { x: num(r.origin?.x, base.origin.x, 0, 100), y: num(r.origin?.y, base.origin.y, 0, 100) };
  cfg.timeLimit = num(cfg.timeLimit, 30, 5, 300);
  cfg.spawnInterval = num(cfg.spawnInterval, 1000, 250, 3000);
  cfg.visibleDuration = num(cfg.visibleDuration, 1500, 400, 4000);
  cfg.spotlight = num(cfg.spotlight, 120, 60, 260);
  cfg.night = num(cfg.night, 0.6, 0, 0.9);
  cfg.autoDismissSeconds = num(cfg.autoDismissSeconds, 8, 2, 120);
  return cfg;
}

const KNOWN: Array<[RegExp, string]> = [
  [/lego/i, "lvt-lego-set"], [/wallet/i, "lvt-wallet"], [/multi/i, "lvt-multi-tool"],
  [/coin/i, "challenge-coin"], [/divot/i, "divot-tool"], [/air fresh/i, "air-freshener"],
];
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "prize";

/** Convert the earlier page's saved settings (prizes with qty/minScore, timing, cover spots, light source, pictures). */
function fromLegacy(raw: unknown): ShooterConfig | null {
  const o = raw as Record<string, unknown> | null;
  if (!o || !Array.isArray(o.prizes) || o.prizes.length < 1) return null;
  const cfg = clone(DEFAULT_SHOOTER);
  cfg.prizes = (o.prizes as Array<Record<string, unknown>>).slice(0, MAX_PRIZES).map((p, i) => {
    const name = String(p.name ?? `PRIZE ${i + 1}`).trim();
    return prizeFrom({
      id: KNOWN.find(([re]) => re.test(name))?.[1] ?? slug(name), label: name.toUpperCase(), color: String(p.color ?? ""),
      icon: String(p.icon ?? ""), img: String(p.winImage ?? p.icon ?? ""), count: Number(p.qty) || 0, minScore: Number(p.minScore) || 0,
    }, i);
  });
  if (typeof o.title === "string" && o.title.trim()) cfg.title = o.title.toUpperCase();
  cfg.timeLimit = num(o.timeLimit, cfg.timeLimit, 5, 300);
  cfg.spawnInterval = num(o.spawnInterval, cfg.spawnInterval, 250, 3000);
  cfg.visibleDuration = num(o.visibleDuration, cfg.visibleDuration, 400, 4000);
  cfg.spotlight = num(o.spotlight, cfg.spotlight, 60, 260);
  cfg.night = num(o.night, cfg.night, 0, 0.9);
  const spots = spotsFrom(o.coverSpots);
  if (spots.length) cfg.spots = spots;
  const og = o.spotlightOrigin as Spot | undefined;
  if (og) cfg.origin = { x: num(og.x, cfg.origin.x, 0, 100), y: num(og.y, cfg.origin.y, 0, 100) };
  // Pictures are only carried over when they are custom uploads (the shipped pictures are already the defaults).
  if (typeof o.rangeImage === "string" && o.rangeImage.startsWith("data:")) cfg.rangeImage = o.rangeImage;
  if (typeof o.criminalImage === "string" && o.criminalImage.startsWith("data:")) cfg.criminalImage = o.criminalImage;
  return cfg;
}

export const withStock = (c: ShooterConfig): ShooterConfig => ({ ...c, prizes: withSharedCounts("spotlight-shooter", c.prizes) });

function loadOwn(): { config: ShooterConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeShooter(JSON.parse(raw)), hadSaved: true };
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const m = fromLegacy(JSON.parse(legacy));
      if (m) return { config: m, hadSaved: true };
    }
  } catch { /* defaults */ }
  return { config: clone(DEFAULT_SHOOTER), hadSaved: false };
}
export function loadShooter() { const f = loadOwn(); return { config: withStock(f.config), hadSaved: f.hadSaved }; }
export function saveShooter(config: ShooterConfig): boolean {
  publishCounts(config.prizes);
  try { localStorage.setItem(KEY, JSON.stringify(config)); return true; } catch { return false; }
}
export async function fetchSharedShooter(): Promise<ShooterConfig | null> {
  try {
    const res = await fetch("config/spotlight-shooter.json", { cache: "no-store" });
    return res.ok ? normalizeShooter(await res.json()) : null;
  } catch { return null; }
}

/* Top 5 on this device; not part of the exported setup. */
export function loadBoard(): BoardEntry[] {
  try { const a = JSON.parse(localStorage.getItem(BOARD_KEY) ?? "[]"); return Array.isArray(a) ? a.slice(0, 5) : []; } catch { return []; }
}
export function saveBoard(b: BoardEntry[]) { try { localStorage.setItem(BOARD_KEY, JSON.stringify(b.slice(0, 5))); } catch { /* ignore */ } }
export const qualifies = (b: BoardEntry[], s: number) => s > 0 && (b.length < 5 || s > b[b.length - 1].score);
export const addScore = (b: BoardEntry[], e: BoardEntry) => [...b, e].sort((x, y) => y.score - x.score || x.ts - y.ts).slice(0, 5);
