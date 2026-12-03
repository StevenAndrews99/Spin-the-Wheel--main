import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_MATCH, ITEMS_PER_MATCH, MAX_PAIRS } from "./defaults";
import { planBoard } from "./logic";
import { normalizeMatch } from "./store";
import type { MatchConfig, MatchPrize } from "./types";

const MAX_PRIZES = 12;

/** Keypad -> Match & Win settings (same flow and styling as the other games). */
export function MatchAdmin({ open, config, onSave, onClose, saveFailed }: {
  open: boolean; config: MatchConfig; onSave: (c: MatchConfig) => void; onClose: () => void; saveFailed: boolean;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_MATCH.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

function Editor({ draft, setDraft, onCancel, onSave, saveFailed }: {
  draft: MatchConfig; setDraft: (c: MatchConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState("");
  const plan = planBoard(draft.prizes);

  const set = (patch: Partial<MatchConfig>) => setDraft({ ...draft, ...patch });
  const setPrize = (i: number, patch: Partial<MatchPrize>) => set({ prizes: draft.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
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
    const base: MatchPrize = { id: `prize-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, textColor: "", icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) { const { winPerc: _w, ...k } = known; Object.assign(base, { ...k, id: base.id, color, count: 0 }); }
    set({ prizes: [...draft.prizes, base] });
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Match & Win Settings</h2>
        {saveFailed && <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">Settings couldn't be saved in this browser — images may be too large.</div>}
        <div className="mb-4 text-center text-sm text-gray-400">
          {plan.distinct === 0
            ? "Everything is out of stock — set a count above 0 to put cards on the board."
            : `${plan.totalInv} prize${plan.totalInv === 1 ? "" : "s"} across ${plan.distinct} item${plan.distinct === 1 ? "" : "s"} → ${plan.pairs} match${plan.pairs === 1 ? "" : "es"} (${plan.pairs * 2} cards). One pair per ${ITEMS_PER_MATCH} in stock, at least one per prize, up to ${MAX_PAIRS}.${plan.capped ? ` ${plan.wantedPairs} wanted; showing ${plan.pairs}.` : ""}`}
        </div>

        <div className="mb-6 space-y-4">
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
              <div className="mt-4">
                <label className="mb-2 block text-sm text-gray-400">Count</label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPrize(i, { count: Math.max(0, p.count - 1) })} className="h-10 w-10 rounded bg-red-600 font-bold text-white">-</button>
                  <input type="number" min={0} inputMode="numeric" value={p.count} onChange={(e) => setPrize(i, { count: num(e.target.value) })} className={cn(field, "w-[80px]")} />
                  <button onClick={() => setPrize(i, { count: p.count + 1 })} className={cn("h-10 w-10 rounded font-bold text-white", TEAL)}>+</button>
                  <span className="ml-3 text-sm text-gray-500">{p.count > 0 ? `${Math.max(1, Math.floor(p.count / ITEMS_PER_MATCH))} pair${Math.max(1, Math.floor(p.count / ITEMS_PER_MATCH)) === 1 ? "" : "s"} on the board` : "not on the board"}</span>
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={p.winText} onChange={(e) => setPrize(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <div className="flex items-end gap-4">
                    <label className="block text-sm text-gray-400">Card colour
                      <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={p.color} onChange={(e) => setPrize(i, { color: e.target.value })} />
                    </label>
                    <label className="block text-sm text-gray-400">Label colour
                      <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={p.textColor || "#ffffff"} onChange={(e) => setPrize(i, { textColor: e.target.value })} />
                    </label>
                    {p.textColor && <button className={subtle} onClick={() => setPrize(i, { textColor: "" })}>Reset label</button>}
                  </div>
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

        <h3 className="mb-3 text-lg font-bold text-white">Cards</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="col-span-2 block text-sm text-gray-400">Line under the logo
            <input className={cn(textField, "mt-1")} value={draft.subhead} onChange={(e) => set({ subhead: e.target.value })} />
          </label>
          <label className="block text-sm text-gray-400">Card back colour
            <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.backColor} onChange={(e) => set({ backColor: e.target.value })} />
          </label>
          <ImagePick label="Card back image" hint="empty = solid colour" value={draft.cardBack} maxDim={512} onChange={(v) => set({ cardBack: v })} />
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

        <h3 className="mb-3 text-lg font-bold text-white">Setup file</h3>
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={subtle} onClick={() => downloadJson("match-win.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizeMatch(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Match & Win setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizeMatch(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/match-win.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", TEAL)}>Save</button>
        </div>
      </div>
    </div>
  );
}
