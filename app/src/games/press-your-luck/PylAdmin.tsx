import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { downloadJson } from "../../lib/image";
import { Passcode } from "../../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../../lib/ui";
import { APPROVED_PRIZES, SLICE_COLORS, SPARE_ARTWORK } from "../prize-wheel/defaults";
import { DEFAULT_PYL, PERIM } from "./defaults";
import { normalizePyl } from "./store";
import type { PylConfig, PylPrize } from "./types";

const MAX_PRIZES = 12;

/** Keypad -> Press Your Luck settings (same flow and styling as the other games). */
export function PylAdmin({ open, config, onSave, onClose, saveFailed }: {
  open: boolean; config: PylConfig; onSave: (c: PylConfig) => void; onClose: () => void; saveFailed: boolean;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || DEFAULT_PYL.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} saveFailed={saveFailed} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

function Editor({ draft, setDraft, onCancel, onSave, saveFailed }: {
  draft: PylConfig; setDraft: (c: PylConfig) => void; onCancel: () => void; onSave: () => void; saveFailed: boolean;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState("");
  const [picking, setPicking] = useState<number | null>(null);

  const set = (patch: Partial<PylConfig>) => setDraft({ ...draft, ...patch });
  const setPrize = (i: number, patch: Partial<PylPrize>) => set({ prizes: draft.prizes.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const num = (v: string) => { const n = parseInt(v, 10); return Number.isNaN(n) || n < 0 ? 0 : n; };
  const setCell = (i: number, cell: PylConfig["layout"][number]) => set({ layout: draft.layout.map((c, k) => (k === i ? cell : c)) });
  const byId = new Map(draft.prizes.map((p) => [p.id, p]));
  const total = draft.prizes.reduce((s, p) => s + p.count, 0);
  const whammies = draft.layout.filter((c) => c.type === "whammy").length;

  const remove = (i: number) => {
    const id = draft.prizes[i].id;
    // squares that held it become Whammies, as in the earlier game
    setDraft({ ...draft, prizes: draft.prizes.filter((_, k) => k !== i), layout: draft.layout.map((c) => (c.type === "prize" && c.prizeId === id ? { type: "whammy" } : c)) });
  };
  const add = (key: string) => {
    if (draft.prizes.length >= MAX_PRIZES) return;
    const color = SLICE_COLORS[draft.prizes.length % SLICE_COLORS.length];
    const base: PylPrize = { id: `prize-${Date.now().toString(36)}`, label: "NEW PRIZE", winText: "NEW PRIZE", color, icon: "", img: "", imgSize: "contain", imgAlign: "center center", count: 0 };
    const spare = SPARE_ARTWORK.find((a) => a.file === key);
    const known = APPROVED_PRIZES.find((a) => a.id === key);
    if (spare) Object.assign(base, { label: spare.label.toUpperCase(), winText: spare.label.toUpperCase(), icon: `prizes/${spare.file}-icon.svg`, img: `prizes/${spare.file}.png` });
    else if (known) Object.assign(base, { label: known.label, winText: known.winText, color, icon: known.icon, img: known.img, imgSize: known.imgSize });
    set({ prizes: [...draft.prizes, base] });
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-4 text-center text-2xl font-bold text-white">Press Your Luck Settings</h2>
        {saveFailed && <div className="mb-4 rounded-lg bg-red-600 px-4 py-2 text-center text-white">Settings couldn't be saved in this browser — images may be too large.</div>}
        <div className="mb-4 text-center text-sm text-gray-400">
          {total > 0 ? `Total prizes remaining: ${total}. A square with no stock shows SOLD OUT and can't be landed on.` : "Everything is out of stock — set a count above 0 to bring prizes back."}
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Odds</h3>
        <div className="mb-8 rounded-lg bg-gray-900 p-4 text-white">
          <label className="block text-sm text-gray-400">Whammy chance: <b className="text-white">{Math.round(draft.whammyProb * 100)}%</b>
            <input type="range" min={0} max={40} step={1} value={Math.round(draft.whammyProb * 100)} onChange={(e) => set({ whammyProb: parseInt(e.target.value, 10) / 100 })} className="mt-2 w-full accent-[#00a19a]" />
          </label>
          <p className="mt-2 text-xs text-gray-500">The total chance of landing on any Whammy ({whammies} Whammy square{whammies === 1 ? "" : "s"} on the board). The rest is split evenly across the live prize squares, so a prize on more squares wins more often.</p>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Board squares</h3>
        <div className="mb-8 rounded-lg bg-gray-900 p-4">
          <p className="mb-3 text-center text-sm text-gray-400">Tap a square to choose a prize or a Whammy.</p>
          <div className="mx-auto grid h-[490px] w-[280px] gap-1" style={{ gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: "repeat(7, 1fr)" }}>
            {draft.layout.map((cell, i) => {
              const p = cell.type === "prize" ? byId.get(cell.prizeId) : undefined;
              const [row, col] = PERIM[i];
              const icon = p ? p.icon : draft.whammyIcon;
              return (
                <button key={i} type="button" onClick={() => setPicking(i)}
                  className="flex flex-col items-center justify-center gap-px overflow-hidden rounded-md p-0.5 text-center text-[8px] font-bold leading-none text-white ring-1 ring-black/30"
                  style={{ gridRow: row, gridColumn: col, backgroundColor: p ? p.color : draft.whammyColor }}>
                  {icon && <img src={icon} alt="" className="min-h-0 w-full grow object-contain" />}
                  <span className="w-full truncate">{p ? p.label : "WHAMMY"}</span>
                </button>
              );
            })}
            <div className="flex items-center justify-center rounded-md bg-black/30 text-xs text-gray-500" style={{ gridColumn: "2 / 4", gridRow: "2 / 7" }}>SPIN</div>
          </div>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Prizes</h3>
        <div className="mb-6 space-y-4">
          {draft.prizes.map((p, i) => (
            <div key={p.id} className="rounded-lg bg-gray-900 p-4">
              <div className="flex items-center gap-4">
                {p.icon ? <img src={p.icon} alt="" className="h-12 w-12 rounded p-1" style={{ background: p.color }} /> : <div className="h-12 w-12 rounded" style={{ background: p.color }} />}
                <input className={cn(textField, "grow text-lg font-semibold")} value={p.label} maxLength={18}
                  onChange={(e) => setPrize(i, { label: e.target.value.toUpperCase(), winText: p.winText === p.label ? e.target.value.toUpperCase() : p.winText })} />
                <button aria-label="Remove prize" className="rounded-lg bg-red-600 px-4 py-3 font-bold text-white" onClick={() => remove(i)}>✕</button>
              </div>
              <div className="mt-4">
                <label className="mb-2 block text-sm text-gray-400">Count</label>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPrize(i, { count: Math.max(0, p.count - 1) })} className="h-10 w-10 rounded bg-red-600 font-bold text-white">-</button>
                  <input type="number" min={0} inputMode="numeric" value={p.count} onChange={(e) => setPrize(i, { count: num(e.target.value) })} className={cn(field, "w-[80px]")} />
                  <button onClick={() => setPrize(i, { count: p.count + 1 })} className={cn("h-10 w-10 rounded font-bold text-white", TEAL)}>+</button>
                  <span className="ml-3 text-sm text-gray-500">on {draft.layout.filter((c) => c.type === "prize" && c.prizeId === p.id).length} square(s)</span>
                </div>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm text-gray-400">Customize look</summary>
                <div className="mt-3 grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Win screen text
                    <input className={cn(textField, "mt-1")} value={p.winText} onChange={(e) => setPrize(i, { winText: e.target.value.toUpperCase() })} />
                  </label>
                  <label className="block text-sm text-gray-400">Card colour (and win screen)
                    <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={p.color} onChange={(e) => setPrize(i, { color: e.target.value })} />
                  </label>
                  <ImagePick label="Card picture" hint="small, transparent PNG/SVG" value={p.icon} maxDim={256} onChange={(v) => setPrize(i, { icon: v })} />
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

        <h3 className="mb-3 text-lg font-bold text-white">Appearance</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4 text-white">
          <label className="col-span-2 block text-sm text-gray-400">Line under the SPIN button
            <input className={cn(textField, "mt-1")} value={draft.tagline} maxLength={70} onChange={(e) => set({ tagline: e.target.value })} />
          </label>
          <ImagePick label="Background image" hint="empty = approved pixel background" value={draft.bgImage} maxDim={2200} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Background colour
              <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.bgColor || "#101318"} onChange={(e) => set({ bgColor: e.target.value })} />
            </label>
            {draft.bgColor && <button className={subtle} onClick={() => set({ bgColor: "" })}>Reset</button>}
          </div>
          <ImagePick label="SPIN button picture" hint="empty = the approved SPIN lettering" value={draft.spinImg} maxDim={600} onChange={(v) => set({ spinImg: v })} />
          <ImagePick label="Whammy card picture" value={draft.whammyIcon} maxDim={256} onChange={(v) => set({ whammyIcon: v })} />
          <ImagePick label="Whammy character" value={draft.whammyChar} maxDim={1200} onChange={(v) => set({ whammyChar: v })} />
          <label className="block text-sm text-gray-400">Whammy colour (card &amp; screen)
            <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.whammyColor} onChange={(e) => set({ whammyColor: e.target.value })} />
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

        <h3 className="mb-3 text-lg font-bold text-white">Setup file</h3>
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={subtle} onClick={() => downloadJson("press-your-luck.json", draft)}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizePyl(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid Press Your Luck setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset everything to the defaults?</span>
              <button className={danger} onClick={() => { setDraft(normalizePyl(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset to defaults</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/press-your-luck.json</code> next to this app and any browser with nothing saved starts from it.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={cn("flex-1 rounded-lg py-4 text-xl font-bold text-white", TEAL)}>Save</button>
        </div>
      </div>

      {picking !== null && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 p-6" onClick={() => setPicking(null)}>
          <div className="max-h-full w-full max-w-md overflow-auto rounded-2xl bg-gray-800 p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-1 text-lg font-bold text-white">Square {picking + 1}</h3>
            <p className="mb-4 text-sm text-gray-400">Choose what lands on this square.</p>
            <button className={cn(subtle, "mb-2 flex w-full items-center gap-3 text-left", draft.layout[picking].type === "whammy" && "ring-2 ring-[#00a19a]")}
              onClick={() => { setCell(picking, { type: "whammy" }); setPicking(null); }}>
              <span className="h-8 w-8 rounded" style={{ background: draft.whammyColor }} /> Whammy
            </button>
            {draft.prizes.map((p) => {
              const sel = draft.layout[picking].type === "prize" && (draft.layout[picking] as { prizeId: string }).prizeId === p.id;
              return (
                <button key={p.id} className={cn(subtle, "mb-2 flex w-full items-center gap-3 text-left", sel && "ring-2 ring-[#00a19a]")}
                  onClick={() => { setCell(picking, { type: "prize", prizeId: p.id }); setPicking(null); }}>
                  <span className="h-8 w-8 rounded bg-cover" style={{ background: p.color }} />
                  <span className="grow">{p.label}</span>
                  <span className="text-xs text-gray-400">{p.count} left</span>
                </button>
              );
            })}
            <button className={cn(subtle, "mt-2 w-full")} onClick={() => setPicking(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
