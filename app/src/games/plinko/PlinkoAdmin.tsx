import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_PLINKO } from "./defaults";
import { normalizePlinko } from "./store";
import type { PlinkoConfig, Slot } from "./types";

const MIN_SLOTS = 2;
const MAX_SLOTS = 12;

export interface MusicControls { hasTrack: boolean; playing: boolean; load: (f: File) => void; toggle: () => void }

/** Keypad -> Plinko settings (same flow and styling as the prize wheel). */
export function PlinkoAdmin({ open, config, onSave, onClose, saveFailed, music }: {
  open: boolean; config: PlinkoConfig; onSave: (c: PlinkoConfig) => void; onClose: () => void; saveFailed: boolean; music: MusicControls;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_PLINKO.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} music={music}
    onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

function Editor({ draft, setDraft, onCancel, onSave, saveFailed, music }: {
  draft: PlinkoConfig; setDraft: (c: PlinkoConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean; music: MusicControls;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const musicRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState("");
  const tooFew = draft.slots.length < MIN_SLOTS;
  const total = draft.slots.reduce((s, x) => s + x.count, 0);

  const set = (patch: Partial<PlinkoConfig>) => setDraft({ ...draft, ...patch });
  const setBall = (patch: Partial<PlinkoConfig["ball"]>) => set({ ball: { ...draft.ball, ...patch } });
  const setSlot = (i: number, patch: Partial<Slot>) => set({ slots: draft.slots.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const num = (v: string) => { const n = parseInt(v, 10); return Number.isNaN(n) || n < 0 ? 0 : n; };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= draft.slots.length) return;
    const next = draft.slots.slice();
    [next[i], next[j]] = [next[j], next[i]];
    set({ slots: next });
  };
  const add = (key: string) => {
    if (draft.slots.length >= MAX_SLOTS) return;
    const color = SLICE_COLORS[draft.slots.length % SLICE_COLORS.length];
    const base: Slot = { id: `slot-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, textColor: "", icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) { const { winPerc: _w, ...k } = known; Object.assign(base, { ...k, id: base.id, color, count: 0 }); }
    set({ slots: [...draft.slots, base] });
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Plinko Settings</h2>
        {(tooFew || saveFailed) && (
          <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">
            {tooFew ? `Plinko needs at least ${MIN_SLOTS} prizes.` : "Settings couldn't be saved in this browser — images may be too large."}
          </div>
        )}
        <div className="mb-4 text-center text-sm text-gray-400">
          {total > 0 ? `Total prizes remaining: ${total}. A bin leaves the board when its count hits 0.` : "Everything is out of stock — set a count above 0 to bring a bin back."}
        </div>

        <div className="mb-6 space-y-4">
          {draft.slots.map((s, i) => (
            <div key={s.id} className="rounded-lg bg-gray-900 p-4">
              <div className="flex items-center gap-4">
                {s.icon ? <img src={s.icon} alt="" className="h-12 w-12 object-contain" /> : <div className="h-12 w-12 rounded" style={{ background: s.color }} />}
                <input className={cn(textField, "grow text-lg font-semibold")} value={s.label} maxLength={18}
                  onChange={(e) => setSlot(i, { label: e.target.value.toUpperCase(), winText: s.winText === s.label ? e.target.value.toUpperCase() : s.winText })} />
                <button aria-label="Move left" className={cn(subtle, "px-3")} onClick={() => move(i, -1)}>↑</button>
                <button aria-label="Move right" className={cn(subtle, "px-3")} onClick={() => move(i, 1)}>↓</button>
                <button aria-label="Remove prize" className="rounded-lg bg-red-600 px-4 py-3 font-bold text-white" onClick={() => set({ slots: draft.slots.filter((_, k) => k !== i) })}>✕</button>
              </div>
              <div className="mt-4">
                <label className="mb-2 block text-sm text-gray-400">Count</label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setSlot(i, { count: Math.max(0, s.count - 1) })} className="h-10 w-10 rounded bg-red-600 font-bold text-white">-</button>
                  <input type="number" min={0} inputMode="numeric" value={s.count} onChange={(e) => setSlot(i, { count: num(e.target.value) })} className={cn(field, "w-[80px]")} />
                  <button onClick={() => setSlot(i, { count: s.count + 1 })} className={cn("h-10 w-10 rounded font-bold text-white", TEAL)}>+</button>
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={s.winText} onChange={(e) => setSlot(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <div className="flex items-end gap-4">
                    <label className="block text-sm text-gray-400">Bin colour
                      <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={s.color} onChange={(e) => setSlot(i, { color: e.target.value })} />
                    </label>
                    <label className="block text-sm text-gray-400">Label colour
                      <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={s.textColor || "#ffffff"} onChange={(e) => setSlot(i, { textColor: e.target.value })} />
                    </label>
                    {s.textColor && <button className={subtle} onClick={() => setSlot(i, { textColor: "" })}>Reset label</button>}
                  </div>
                  <ImagePick label="Bin icon" hint="small, transparent PNG/SVG" value={s.icon} maxDim={256} onChange={(v) => setSlot(i, { icon: v })} />
                  <ImagePick label="Win screen artwork" value={s.img} maxDim={1400} onChange={(v) => setSlot(i, { img: v, imgSize: v ? "contain" : s.imgSize })} />
                </div>
              </details>
            </div>
          ))}
        </div>
        <div className="mb-8">
          <select className={cn(textField)} value="" disabled={draft.slots.length >= MAX_SLOTS} onChange={(e) => { if (e.target.value) add(e.target.value); }}>
            <option value="">{draft.slots.length >= MAX_SLOTS ? `Maximum ${MAX_SLOTS} prizes` : "+ Add a prize…"}</option>
            <option value="blank">Blank prize (add your own artwork)</option>
            <optgroup label="Artwork included with LVT Prizes">
              {SPARE_ARTWORK.map((a) => <option key={a.file} value={a.file}>{a.label}</option>)}
              {APPROVED_PRIZES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </optgroup>
          </select>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Ball</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="col-span-2 block text-sm text-gray-400">Ball size (radius): <b className="text-white">{draft.ball.radius}</b> px
            <input type="range" min={5} max={26} step={1} value={draft.ball.radius} onChange={(e) => setBall({ radius: parseInt(e.target.value, 10) })} className="mt-2 w-full accent-[#00a19a]" />
          </label>
          <label className="block text-sm text-gray-400">Ball colour
            <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.ball.color} onChange={(e) => setBall({ color: e.target.value })} />
          </label>
          <ImagePick label="Ball image" hint="clipped to a circle; empty = solid colour" value={draft.ball.image} maxDim={256} onChange={(v) => setBall({ image: v })} />
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Appearance</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <ImagePick label="Background image" hint="empty = approved pixel background" value={draft.bgImage} maxDim={2200} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Background colour
              <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.bgColor || "#101318"} onChange={(e) => set({ bgColor: e.target.value })} />
            </label>
            {draft.bgColor && <button className={subtle} onClick={() => set({ bgColor: "" })}>Reset</button>}
          </div>
          <label className="flex items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-[#00a19a]" checked={draft.frame} onChange={(e) => set({ frame: e.target.checked })} />
            Show a trim around the board
          </label>
          {draft.frame && (
            <label className="block text-sm text-gray-400">Trim colour
              <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.frameColor} onChange={(e) => set({ frameColor: e.target.value })} />
            </label>
          )}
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

        <h3 className="mb-3 text-lg font-bold text-white">Background music</h3>
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <button className={subtle} onClick={() => musicRef.current?.click()}>{music.hasTrack ? "Change track" : "Load an audio file"}</button>
          <input ref={musicRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) music.load(f); }} />
          <button className={subtle} onClick={music.toggle} disabled={!music.hasTrack}>{music.playing ? "Pause" : "Play"}</button>
          <label className="flex grow items-center gap-3 text-sm text-gray-400">Volume
            <input type="range" min={0} max={1} step={0.01} value={draft.volume} onChange={(e) => set({ volume: parseFloat(e.target.value) })} className="grow accent-[#00a19a]" />
          </label>
          <p className="w-full text-xs text-gray-500">The track plays until the page is closed; browsers can't keep a local file between visits. Volume is saved.</p>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Setup file</h3>
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={subtle} onClick={() => downloadJson("plinko.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizePlinko(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Plinko setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizePlinko(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/plinko.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={tooFew ? undefined : onSave} disabled={tooFew}
            className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", tooFew ? "cursor-not-allowed bg-gray-600 opacity-50" : TEAL)}>Save</button>
        </div>
      </div>
    </div>
  );
}
