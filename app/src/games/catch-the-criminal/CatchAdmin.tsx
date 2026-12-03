import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_CATCH, STOCK_PER_FIGURE } from "./defaults";
import { figuresFor } from "./engine";
import { normalizeCatch } from "./store";
import type { CatchConfig, CatchPrize, LookStyle, Speed } from "./types";

const MAX_PRIZES = 12;

export interface MusicControls { hasTrack: boolean; playing: boolean; load: (f: File) => void; toggle: () => void }

/** Keypad -> Catch the Criminal settings (same flow and styling as the other games). */
export function CatchAdmin({ open, config, onSave, onClose, saveFailed, music }: {
  open: boolean; config: CatchConfig; onSave: (c: CatchConfig) => void; onClose: () => void; saveFailed: boolean; music: MusicControls;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_CATCH.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} music={music} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

function Editor({ draft, setDraft, onCancel, onSave, saveFailed, music }: {
  draft: CatchConfig; setDraft: (c: CatchConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean; music: MusicControls;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const musicRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState("");
  const total = draft.prizes.reduce((s, p) => s + p.count, 0);
  const runners = draft.prizes.reduce((s, p) => s + figuresFor(p.count), 0);

  const set = (patch: Partial<CatchConfig>) => setDraft({ ...draft, ...patch });
  const setPrize = (i: number, patch: Partial<CatchPrize>) => set({ prizes: draft.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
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
    const base: CatchPrize = { id: `prize-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) Object.assign(base, { label: known.label, winText: known.winText, color, icon: known.icon, img: known.img, imgSize: known.imgSize });
    set({ prizes: [...draft.prizes, base] });
  };

  const radio = (name: string, on: boolean, label: string, pick: () => void) => (
    <label key={name} className="flex items-center gap-2 text-sm text-gray-200">
      <input type="radio" className="h-5 w-5 accent-[#00a19a]" checked={on} onChange={pick} /> {label}
    </label>
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Catch the Criminal Settings</h2>
        {saveFailed && <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">Settings couldn't be saved in this browser — images may be too large.</div>}
        <div className="mb-4 text-center text-sm text-gray-400">
          {total > 0 ? `Total prizes remaining: ${total}. One criminal roams for every ${STOCK_PER_FIGURE} left of a prize (${runners} now, up to ${draft.maxFigures} on screen).` : "Everything is out of stock — set a count above 0 to send criminals out."}
        </div>

        <div className="mb-6 space-y-4">
          {draft.prizes.map((p, i) => (
            <div key={p.id} className="rounded-lg bg-gray-900 p-4">
              <div className="flex items-center gap-4">
                {p.icon ? <img src={p.icon} alt="" className="h-12 w-12 rounded p-1" style={{ background: p.color }} /> : <div className="h-12 w-12 rounded" style={{ background: p.color }} />}
                <input className={cn(textField, "grow text-lg font-semibold")} value={p.label} maxLength={18}
                  onChange={(e) => setPrize(i, { label: e.target.value.toUpperCase(), winText: p.winText === p.label ? e.target.value.toUpperCase() : p.winText })} />
                <button aria-label="Move up" className={cn(subtle, "px-3")} onClick={() => move(i, -1)}>↑</button>
                <button aria-label="Move down" className={cn(subtle, "px-3")} onClick={() => move(i, 1)}>↓</button>
                <button aria-label="Remove prize" className="rounded-lg bg-red-600 px-4 py-3 font-bold text-white" onClick={() => set({ prizes: draft.prizes.filter((_, k) => k !== i) })}>✕</button>
              </div>
              <div className="mt-4">
                <label className="mb-2 block text-sm text-gray-400">Count</label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPrize(i, { count: Math.max(0, p.count - 1) })} className="h-10 w-10 rounded bg-red-600 font-bold text-white">-</button>
                  <input type="number" min={0} inputMode="numeric" value={p.count} onChange={(e) => setPrize(i, { count: num(e.target.value) })} className={cn(field, "w-[80px]")} />
                  <button onClick={() => setPrize(i, { count: p.count + 1 })} className={cn("h-10 w-10 rounded font-bold text-white", TEAL)}>+</button>
                  <span className="ml-3 text-sm text-gray-500">{figuresFor(p.count)} criminal{figuresFor(p.count) === 1 ? "" : "s"}</span>
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={p.winText} onChange={(e) => setPrize(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <label className="block text-sm text-gray-400">Box colour (the prize being carried)
                    <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={p.color} onChange={(e) => setPrize(i, { color: e.target.value })} />
                  </label>
                  <ImagePick label="Carried picture" hint="small, transparent PNG/SVG" value={p.icon} maxDim={256} onChange={(v) => setPrize(i, { icon: v })} />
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
          <label className="block text-sm text-gray-400">Criminal speed
            <select className={cn(textField, "mt-1")} value={draft.speed} onChange={(e) => set({ speed: e.target.value as Speed })}>
              <option value="easy">Easy (slow)</option><option value="medium">Medium</option><option value="hard">Hard (fast)</option>
            </select>
          </label>
          <label className="block text-sm text-gray-400">Most criminals on screen
            <input type="number" min={1} max={30} value={draft.maxFigures} className={cn(field, "mt-1 block w-[100px]")}
              onChange={(e) => set({ maxFigures: Math.min(30, Math.max(1, num(e.target.value) || 1)) })} />
          </label>
          <label className="col-span-2 block text-sm text-gray-400">Spotlight radius: <b className="text-white">{draft.spotlight}</b> px
            <input type="range" min={40} max={220} step={1} value={draft.spotlight} onChange={(e) => set({ spotlight: parseInt(e.target.value, 10) })} className="mt-2 w-full accent-[#00a19a]" />
          </label>
          <div className="col-span-2 flex flex-wrap items-center gap-6">
            <span className="text-sm text-gray-400">Criminal look</span>
            {(["figure", "pixel", "emoji"] as LookStyle[]).map((l) => radio(l, draft.look === l, l[0].toUpperCase() + l.slice(1), () => set({ look: l })))}
          </div>
          <label className="col-span-2 block text-sm text-gray-400">Instruction text
            <input className={cn(textField, "mt-1")} value={draft.hint} onChange={(e) => set({ hint: e.target.value })} />
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Appearance</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <ImagePick label="Night scene image" hint="empty = dark gradient" value={draft.bgImage} maxDim={2000} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <label className="block text-sm text-gray-400">Background colour (when no image)
            <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.bgColor} onChange={(e) => set({ bgColor: e.target.value })} />
          </label>
          <ImagePick label="Criminal figure" hint="light/grey background is removed" value={draft.figureImg} maxDim={600} onChange={(v) => set({ figureImg: v })} />
          <ImagePick label="Searchlight unit" hint="black background is removed" value={draft.unitImg} maxDim={900} onChange={(v) => set({ unitImg: v })} />
          <label className="block text-sm text-gray-400">Beam colour
            <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.accent} onChange={(e) => set({ accent: e.target.value })} />
          </label>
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
          <button className={subtle} onClick={() => downloadJson("catch-the-criminal.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizeCatch(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Catch the Criminal setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizeCatch(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/catch-the-criminal.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", TEAL)}>Save</button>
        </div>
      </div>
    </div>
  );
}
