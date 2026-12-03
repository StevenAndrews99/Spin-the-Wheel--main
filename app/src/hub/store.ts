import type { HubConfig } from "./types";

const KEY = "lvt_game_hub_v1"; // same key as the earlier hub, so saved settings carry over

export const HUB_DEFAULTS: HubConfig = {
  hubTitle: "LVT GAME HUB",
  hubSubtitle: "Tap a game to play",
  accent: "",
  bgColor: "",
  bgImage: "",
  screensaverImg: "",
  idleSeconds: 180,
  passcode: "2005",
  games: {},
};

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function normalizeHub(raw: unknown): HubConfig {
  const base = clone(HUB_DEFAULTS);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<HubConfig>;
  return {
    ...base,
    ...r,
    idleSeconds: Math.max(10, Number(r.idleSeconds) || base.idleSeconds),
    passcode: /^\d{3,8}$/.test(String(r.passcode ?? "")) ? String(r.passcode) : base.passcode,
    games: r.games && typeof r.games === "object" ? r.games : {},
  };
}

export function loadHub(): { config: HubConfig; hadSaved: boolean } {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { config: normalizeHub(JSON.parse(raw)), hadSaved: true };
  } catch { /* defaults */ }
  return { config: clone(HUB_DEFAULTS), hadSaved: false };
}

export function saveHub(config: HubConfig): HubConfig {
  const stamped = { ...config, updatedAt: Date.now() }; // newest setup wins when a shared file exists
  try { localStorage.setItem(KEY, JSON.stringify(stamped)); } catch { /* storage full */ }
  return stamped;
}

/** Shared setup published next to the app; adopted when it's newer than this browser's copy (or nothing is saved here). */
export async function fetchSharedHub(): Promise<HubConfig | null> {
  try {
    const res = await fetch("config/hub.json", { cache: "no-store" });
    if (!res.ok) return null;
    return normalizeHub(await res.json());
  } catch {
    return null;
  }
}
