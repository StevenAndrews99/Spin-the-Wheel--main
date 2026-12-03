import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { processFigure } from "../catch-the-criminal/sprites";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_SHOOTER, MAX_PRIZES } from "./defaults";
import { sceneRect, visibleBand } from "./logic";
import { normalizeShooter } from "./store";
import type { ShooterConfig, ShooterPrize } from "./types";

/** Keypad -> Spotlight Shooter settings (same flow and styling as the other games). */
export function SpotlightAdmin({ open, config, onSave, onClose, saveFailed, onResetBoard }: {
  open: boolean; config: ShooterConfig; onSave: (c: ShooterConfig) => void; onClose: () => void; saveFailed: boolean; onResetBoard: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_SHOOTER.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} onResetBoard={onResetBoard} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

const colorField = "mt-1 block h-12 w-20 rounded bg-gray-800";

/** Clear the light background of an uploaded criminal and trim it, as the earlier page did. */
async function cleanFigure(src: string): Promise<string> {
  const s = await processFigure(src);
  if (!s) return src;
  const k = Math.min(1, 512 / Math.max(s.sw, s.sh));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(s.sw * k)); c.height = Math.max(1, Math.round(s.sh * k));
  c.getContext("2d")!.drawImage(s.canvas, s.sx, s.sy, s.sw, s.sh, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

function SpotEditor({ draft, set }: { draft: ShooterConfig; set: (p: Partial<ShooterConfig>) => void }) {
  const [mode, setMode] = useState<"add" | "origin">("add");
  const [nat, setNat] = useState({ w: 1400, h: 763 });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!draft.rangeImage) return;
    const im = new Image();
    im.onload = () => im.naturalWidth && setNat({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = draft.rangeImage;
  }, [draft.rangeImage]);
  const band = visibleBand(sceneRect(nat.w, nat.h));
  const place = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) * 10) / 10;
    const y = Math.round(Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)) * 10) / 10;
    if (mode === "origin") set({ origin: { x, y } });
    else set({ spots: [...draft.spots, { x, y }] });
  };
  return (
    <div className="mb-8 rounded-lg bg-gray-900 p-4 text-white">
      <p className="mb-3 text-sm text-gray-400">Tap the picture to place. Spots are locked to the picture, so they stay put at any screen size. The shaded sides are cut off on the portrait screen — spots there never show.</p>
      <div className="mb-3 flex flex-wrap gap-3">
        <button className={cn(subtle, mode === "add" && "ring-2 ring-[#00a19a]")} onClick={() => setMode("add")}>Add cover spot</button>
        <button className={cn(subtle, mode === "origin" && "ring-2 ring-[#00a19a]")} onClick={() => setMode("origin")}>Set light source</button>
        <button className={danger} onClick={() => set({ spots: [] })}>Clear all</button>
        <button className={subtle} onClick={() => set({ spots: DEFAULT_SHOOTER.spots, origin: DEFAULT_SHOOTER.origin })}>Reset to default</button>
      </div>
      <div ref={box} onPointerDown={place} className="relative w-full cursor-crosshair touch-manipulation overflow-hidden rounded bg-gray-800"
        style={{ aspectRatio: `${nat.w} / ${nat.h}`, backgroundImage: draft.rangeImage ? `url("${draft.rangeImage}")` : undefined, backgroundSize: "100% 100%" }}>
        <div className="pointer-events-none absolute inset-y-0 left-0 bg-black/60" style={{ width: `${band.from}%` }} />
        <div className="pointer-events-none absolute inset-y-0 right-0 bg-black/60" style={{ width: `${100 - band.to}%` }} />
        {draft.spots.map((s, i) => (
          <button key={i} aria-label={`Remove spot ${i + 1}`} onPointerDown={(e) => { e.stopPropagation(); set({ spots: draft.spots.filter((_, k) => k !== i) }); }}
            className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#00a19a] text-sm font-bold text-white"
            style={{ left: `${s.x}%`, top: `${s.y}%` }}>{i + 1}</button>
        ))}
        <div className="pointer-events-none absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-yellow-400 text-xs font-bold text-black"
          style={{ left: `${draft.origin.x}%`, top: `${draft.origin.y}%` }}>LAMP</div>
      </div>
      <p className="mt-2 text-sm text-gray-400">{draft.spots.length} cover spot{draft.spots.length === 1 ? "" : "s"}. Tap a numbered marker to remove it; LAMP is where the beam starts.</p>
    </div>
  );
}

function Editor({ draft, setDraft, onCancel, onSave, saveFailed, onResetBoard }: {
  draft: ShooterConfig; setDraft: (c: ShooterConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean; onResetBoard: () => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [boardCleared, setBoardCleared] = useState(false);
  const [notice, setNotice] = useState("");

  const set = (patch: Partial<ShooterConfig>) => setDraft({ ...draft, ...patch });
  const setPrize = (i: number, patch: Partial<ShooterPrize>) => set({ prizes: draft.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const num = (v: string) => { const n = parseInt(v, 10); return Number.isNaN(n) || n < 0 ? 0 : n; };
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
    const base: ShooterPrize = { id: `prize-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0, minScore: 0 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) { const { winPerc: _w, textColor: _t, ...k } = known; Object.assign(base, { ...k, id: base.id, color, count: 0 }); }
    set({ prizes: [...draft.prizes, base] });
  };
  const slider = (label: string, value: number, min: number, max: number, step: number, unit: string, key: keyof ShooterConfig) => (
    <label className="block text-sm text-gray-400">{label} — <span className="text-white">{value}{unit}</span>
      <input type="range" min={min} max={max} step={step} value={value} className="mt-2 block w-full accent-[#00a19a]" onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<ShooterConfig>)} />
    </label>
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Spot Light Shooter Settings</h2>
        {saveFailed && <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">Settings couldn't be saved in this browser — images may be too large.</div>}

        <h3 className="mb-1 text-lg font-bold text-white">Prizes & tiers</h3>
        <p className="mb-3 text-sm text-gray-400">The winner is the highest tier whose “catch” count was reached and that is still in stock. Equal counts share a tier and one is drawn at random.</p>
        <div className="mb-4 space-y-4">
          {draft.prizes.map((p, i) => (
            <div key={p.id} className="rounded-lg bg-gray-900 p-4">
              <div className="flex items-center gap-4">
                {p.icon ? <img src={p.icon} alt="" className="h-12 w-12 object-contain" /> : <div className="h-12 w-12 rounded" style={{ background: p.color }} />}
                <input className={cn(textField, "grow text-lg font-semibold")} value={p.label} maxLength={18}
                  onChange={(e) => setPrize(i, { label: e.target.value.toUpperCase(), winText: p.winText === p.label ? e.target.value.toUpperCase() : p.winText })} />
                <button aria-label="Move up" className={cn(subtle, "px-3")} onClick={() => move(i, -1)}>↑</button>
                <button aria-label="Move down" className={cn(subtle, "px-3")} onClick={() => move(i, 1)}>↓</button>
                <button aria-label="Remove prize" className="rounded-lg bg-red-600 px-4 py-3 font-bold text-white" onClick={() => set({ prizes: draft.prizes.filter((_, k) => k !== i) })}>✕</button>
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
                <label className="block text-sm text-gray-400">Criminals to catch
                  <input type="number" min={0} inputMode="numeric" value={p.minScore} onChange={(e) => setPrize(i, { minScore: num(e.target.value) })} className={cn(field, "mt-1 block w-[100px]")} />
                </label>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={p.winText} onChange={(e) => setPrize(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <label className="block text-sm text-gray-400">Card & win screen colour
                    <input type="color" className={colorField} value={p.color} onChange={(e) => setPrize(i, { color: e.target.value })} />
                  </label>
                  <ImagePick label="Card picture" hint="small, transparent PNG/SVG" value={p.icon} maxDim={512} onChange={(v) => setPrize(i, { icon: v })} />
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

        <h3 className="mb-3 text-lg font-bold text-white">Timing & light</h3>
        <div className="mb-8 grid grid-cols-2 gap-6 rounded-lg bg-gray-900 p-4 text-white">
          <label className="block text-sm text-gray-400">Time limit
            <div className="mt-1 flex items-center gap-2"><input type="number" min={5} max={300} value={draft.timeLimit} className={cn(field, "w-[100px]")}
              onChange={(e) => set({ timeLimit: Math.min(300, Math.max(5, num(e.target.value) || 30)) })} /> seconds</div>
          </label>
          <div />
          {slider("Time between pop-ups", draft.spawnInterval, 250, 3000, 50, " ms", "spawnInterval")}
          {slider("Criminal stays up for", draft.visibleDuration, 400, 4000, 50, " ms", "visibleDuration")}
          {slider("Searchlight size", draft.spotlight, 60, 260, 5, "", "spotlight")}
          <label className="block text-sm text-gray-400">Night darkness — <span className="text-white">{Math.round(draft.night * 100)}%</span>
            <input type="range" min={0} max={0.9} step={0.05} value={draft.night} className="mt-2 block w-full accent-[#00a19a]" onChange={(e) => set({ night: Number(e.target.value) })} />
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Cover spots & light source</h3>
        <SpotEditor draft={draft} set={set} />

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
          <ImagePick label="Range picture" hint="the scene; caps at 1400 px" value={draft.rangeImage} maxDim={1400} onChange={(v) => set({ rangeImage: v })} />
          <ImagePick label="Criminal" hint="light backgrounds are removed" value={draft.criminalImage} maxDim={512} onChange={async (v) => set({ criminalImage: v ? await cleanFigure(v) : "" })} />
          <label className="block text-sm text-gray-400">Searchlight colour
            <input type="color" className={colorField} value={draft.accent} onChange={(e) => set({ accent: e.target.value })} />
          </label>
          <div />
          <ImagePick label="Background image" hint="behind the scene; empty = approved pixel background" value={draft.bgImage} maxDim={2200} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Background colour
              <input type="color" className={colorField} value={draft.bgColor || "#101318"} onChange={(e) => set({ bgColor: e.target.value })} />
            </label>
            {draft.bgColor && <button className={subtle} onClick={() => set({ bgColor: "" })}>Reset</button>}
          </div>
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
          <button className={subtle} onClick={() => downloadJson("spotlight-shooter.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizeShooter(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Spot Light Shooter setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizeShooter(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/spotlight-shooter.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", TEAL)}>Save</button>
        </div>
      </div>
    </div>
  );
}
