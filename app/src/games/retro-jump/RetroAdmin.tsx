import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_JUMP, MAX_PRIZES, TIER_META } from "./defaults";
import { hasMusic, musicPlaying, setMusicFile, setMusicVolume, toggleMusic } from "./sound";
import { normalizeJump } from "./store";
import { needsMotionPermission, requestMotion } from "./tilt";
import type { Difficulty, JumpConfig, JumpPrize, Tier } from "./types";

/** Keypad -> Retro Jump settings (same flow and styling as the other games). */
export function RetroAdmin({ open, config, onSave, onClose, saveFailed, onResetBoard }: {
  open: boolean; config: JumpConfig; onSave: (c: JumpConfig) => void; onClose: () => void; saveFailed: boolean; onResetBoard: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_JUMP.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} onResetBoard={onResetBoard} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

const colorField = "mt-1 block h-12 w-20 rounded bg-gray-800";

function Editor({ draft, setDraft, onCancel, onSave, saveFailed, onResetBoard }: {
  draft: JumpConfig; setDraft: (c: JumpConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean; onResetBoard: () => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const musicRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [boardCleared, setBoardCleared] = useState(false);
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(musicPlaying());
  const [musicName, setMusicName] = useState(hasMusic() ? "(file loaded)" : "");

  const set = (patch: Partial<JumpConfig>) => setDraft({ ...draft, ...patch });
  const setPrize = (i: number, patch: Partial<JumpPrize>) => set({ prizes: draft.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const num = (v: string) => { const n = parseInt(v, 10); return Number.isNaN(n) || n < 0 ? 0 : n; };
  const setTier = (k: "t1" | "t2" | "t3", v: number) => set({ tiers: { ...draft.tiers, [k]: Math.max(1, v) } });
  const tiersOk = draft.tiers.t1 < draft.tiers.t2 && draft.tiers.t2 < draft.tiers.t3;
  const stock = (t: number) => draft.prizes.filter((p) => p.tier === t).reduce((a, p) => a + p.count, 0);

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= draft.prizes.length) return;
    const next = draft.prizes.slice();
    [next[i], next[j]] = [next[j], next[i]];
    set({ prizes: next });
  };
  const add = (key: string) => {
    if (draft.prizes.length >= MAX_PRIZES) return;
    const color = SLICE_COLORS[draft.prizes.length % SLICE_COLORS.length];
    const base: JumpPrize = { id: `prize-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0, tier: 1 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) { const { winPerc: _w, textColor: _t, ...k } = known; Object.assign(base, { ...k, id: base.id, color, count: 0 }); }
    set({ prizes: [...draft.prizes, base] });
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Retro Jump Settings</h2>
        {saveFailed && <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">Settings couldn't be saved in this browser — images may be too large.</div>}
        <div className="mb-4 text-center text-sm text-gray-400">
          In stock: Tier 1 — {stock(1)} · Tier 2 — {stock(2)} · Tier 3 — {stock(3)}. A tier with nothing left hands out the next lower tier's prize.
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Height tiers</h3>
        <div className="mb-8 rounded-lg bg-gray-900 p-4 text-white">
          <p className="mb-3 text-sm text-gray-400">Metres a player must climb to unlock each tier.</p>
          <div className="flex flex-wrap gap-6">
            {(["t1", "t2", "t3"] as const).map((k, i) => (
              <label key={k} className="text-sm text-gray-400">Tier {i + 1} at
                <div className="mt-1 flex items-center gap-2">
                  <input type="number" min={1} inputMode="numeric" value={draft.tiers[k]} onChange={(e) => setTier(k, num(e.target.value))} className={cn(field, "w-[100px]")} /> m
                </div>
              </label>
            ))}
          </div>
          {!tiersOk && <div className="mt-3 rounded bg-yellow-600/30 px-3 py-2 text-sm text-yellow-200">Thresholds must increase (Tier 1 &lt; Tier 2 &lt; Tier 3). They'll be sorted when you save.</div>}
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Prizes</h3>
        <div className="mb-4 space-y-4">
          {draft.prizes.map((p, i) => (
            <div key={p.id} className="rounded-lg bg-gray-900 p-4">
              <div className="flex items-center gap-4">
                {p.icon ? <img src={p.icon} alt="" className="h-12 w-12 object-contain" /> : <div className="h-12 w-12 rounded" style={{ background: p.color }} />}
                <input className={cn(textField, "grow text-lg font-semibold")} value={p.label} maxLength={18}
                  onChange={(e) => setPrize(i, { label: e.target.value.toUpperCase(), winText: p.winText === p.label ? e.target.value.toUpperCase() : p.winText })} />
                <button aria-label="Move up" className={cn(subtle, "px-3")} onClick={() => move(i, -1)}>↑</button>
                <button aria-label="Move down" className={cn(subtle, "px-3")} onClick={() => move(i, 1)}>↓</button>
                <button aria-label="Remove prize" className="rounded-lg bg-red-600 px-4 py-3 font-bold text-white"
                  onClick={() => set({ prizes: draft.prizes.filter((_, k) => k !== i) })}>✕</button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-6">
                <div>
                  <label className="mb-2 block text-sm text-gray-400">Count</label>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setPrize(i, { count: Math.max(0, p.count - 1) })} className="h-10 w-10 rounded bg-red-600 font-bold text-white">-</button>
                    <input type="number" min={0} inputMode="numeric" value={p.count} onChange={(e) => setPrize(i, { count: num(e.target.value) })} className={cn(field, "w-[80px]")} />
                    <button onClick={() => setPrize(i, { count: p.count + 1 })} className={cn("h-10 w-10 rounded font-bold text-white", TEAL)}>+</button>
                  </div>
                </div>
                <label className="block text-sm text-gray-400">Won at
                  <select className={cn(textField, "mt-1 w-[200px]")} value={p.tier} onChange={(e) => setPrize(i, { tier: Number(e.target.value) as Tier })}>
                    {[1, 2, 3].map((t) => <option key={t} value={t}>{TIER_META[t].name} ({[draft.tiers.t1, draft.tiers.t2, draft.tiers.t3][t - 1]} m)</option>)}
                  </select>
                </label>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={p.winText} onChange={(e) => setPrize(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <label className="block text-sm text-gray-400">Win screen colour
                    <input type="color" className={colorField} value={p.color} onChange={(e) => setPrize(i, { color: e.target.value })} />
                  </label>
                  <ImagePick label="Win screen artwork" value={p.img} maxDim={1400} onChange={(v) => setPrize(i, { img: v, imgSize: v ? "contain" : p.imgSize })} />
                </div>
              </details>
            </div>
          ))}
        </div>
        <div className="mb-8">
          <select className={cn(textField)} value="" disabled={draft.prizes.length >= MAX_PRIZES} onChange={(e) => { if (e.target.value) add(e.target.value); }}>
            <option value="">{draft.prizes.length >= MAX_PRIZES ? `Maximum ${MAX_PRIZES} prizes` : "+ Add a prize…"}</option>
            <option value="blank">Blank prize (add your own artwork)</option>
            <optgroup label="Artwork included with LVT Prizes">
              {SPARE_ARTWORK.map((a) => <option key={a.file} value={a.file}>{a.label}</option>)}
              {APPROVED_PRIZES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </optgroup>
          </select>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Gameplay</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="col-span-2 block text-sm text-gray-400">Difficulty — how fast the climb gets harder
            <select className={cn(textField, "mt-1")} value={draft.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
              <option value="easy">Easy (gentle ramp)</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard (ramps up fast)</option>
            </select>
          </label>
          <p className="col-span-2 -mt-2 text-xs text-gray-500">Every run starts easy: platforms close together, then spreading and narrowing as you climb.</p>
          <label className="col-span-2 flex items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-[#00a19a]" checked={draft.tilt} onChange={(e) => set({ tilt: e.target.checked })} />
            Tilt / motion steering
            {draft.tilt && needsMotionPermission() && <button className={subtle} onClick={() => void requestMotion()}>Grant motion access</button>}
          </label>
          <p className="col-span-2 -mt-2 text-xs text-gray-500">Holding the left or right side of the screen (or the arrow keys) always works. Tilt only applies on devices with a motion sensor.</p>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Text</h3>
        <div className="mb-8 grid grid-cols-1 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="block text-sm text-gray-400">Title
            <input className={cn(textField, "mt-1")} value={draft.title} onChange={(e) => set({ title: e.target.value.toUpperCase() })} />
          </label>
          <label className="block text-sm text-gray-400">Start-screen instruction
            <input className={cn(textField, "mt-1")} value={draft.hint} onChange={(e) => set({ hint: e.target.value })} />
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Appearance</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <ImagePick label="Background image" hint="empty = approved pixel background" value={draft.bgImage} maxDim={2200} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Background colour
              <input type="color" className={colorField} value={draft.bgColor || "#101318"} onChange={(e) => set({ bgColor: e.target.value })} />
            </label>
            {draft.bgColor && <button className={subtle} onClick={() => set({ bgColor: "" })}>Reset</button>}
          </div>
          <label className="block text-sm text-gray-400">Player colour
            <input type="color" className={colorField} value={draft.accent} onChange={(e) => set({ accent: e.target.value })} />
          </label>
          <label className="block text-sm text-gray-400">Platform colour
            <input type="color" className={colorField} value={draft.platColor} onChange={(e) => set({ platColor: e.target.value })} />
          </label>
          <ImagePick label="Player sprite" hint="empty = built-in 8-bit character" value={draft.playerImg} maxDim={256} onChange={(v) => set({ playerImg: v })} />
          <ImagePick label="Platform sprite" hint="empty = built-in platform" value={draft.platImg} maxDim={512} onChange={(v) => set({ platImg: v })} />
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Background music</h3>
        <div className="mb-8 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4 text-white">
          <button className={subtle} onClick={() => musicRef.current?.click()}>Load an audio file</button>
          <input ref={musicRef} type="file" accept="audio/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setMusicFile(f); setMusicName(f.name); } }} />
          <button className={subtle} disabled={!musicName} onClick={() => setPlaying(toggleMusic())}>{playing ? "Pause" : "Play"}</button>
          <input type="range" min={0} max={1} step={0.01} value={draft.volume} className="accent-[#00a19a]"
            onChange={(e) => { const v = Number(e.target.value); set({ volume: v }); setMusicVolume(v); }} />
          <span className="text-sm text-gray-400">{musicName || "No file loaded"}</span>
          <p className="w-full text-xs text-gray-500">Browsers can't keep a chosen audio file between visits, so it lasts until the page is reloaded. Every other setting is saved.</p>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Behavior</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="flex items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-[#00a19a]" checked={draft.confetti} onChange={(e) => set({ confetti: e.target.checked })} />
            Confetti on a win
          </label>
          <label className="flex items-center gap-3 text-sm text-gray-400">Close win screen after
            <input type="number" min={2} max={120} value={draft.autoDismissSeconds} className={cn(field, "w-[80px]")}
              onChange={(e) => set({ autoDismissSeconds: Math.min(120, Math.max(2, num(e.target.value) || 8)) })} /> seconds
          </label>
          <label className="col-span-2 flex items-center gap-3 text-sm text-gray-400">Passcode (digits only)
            <input inputMode="numeric" className={cn(field, "w-[160px] tracking-widest")} value={draft.passcode}
              onChange={(e) => set({ passcode: e.target.value.replace(/\D/g, "").slice(0, 8) })} />
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Leaderboard</h3>
        <div className="mb-8 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={danger} onClick={() => { onResetBoard(); setBoardCleared(true); }}>Clear top-5 scores</button>
          {boardCleared && <span className="text-sm text-gray-300">Cleared.</span>}
          <p className="w-full text-xs text-gray-500">Scores stay on this device and aren't part of the exported setup.</p>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Setup file</h3>
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={subtle} onClick={() => downloadJson("retro-jump.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizeJump(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Retro Jump setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizeJump(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/retro-jump.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", TEAL)}>Save</button>
        </div>
      </div>
    </div>
  );
}
