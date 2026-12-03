import { useEffect, useRef, useState } from "react";
import { downloadJson } from "../lib/image";
import { Passcode } from "../lib/Passcode";
import { ImagePick, TEAL, danger, field, subtle, textField } from "../lib/ui";
import { GAMES } from "./registry";
import { HUB_DEFAULTS, normalizeHub } from "./store";
import type { GameOverride, HubConfig } from "./types";

/** Keypad -> hub settings. Same panel styling as the prize wheel's settings. */
export function HubAdmin({ open, config, onSave, onClose }: {
  open: boolean; config: HubConfig; onSave: (c: HubConfig) => void; onClose: () => void;
}) {
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState(config);
  useEffect(() => { if (open) setDraft(config); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const close = () => { setUnlocked(false); onClose(); };
  if (!unlocked) return <Passcode code={config.passcode || HUB_DEFAULTS.passcode} onUnlock={() => setUnlocked(true)} onClose={close} />;
  return <Editor draft={draft} setDraft={setDraft} onCancel={close} onSave={() => { onSave(draft); close(); }} />;
}

function Editor({ draft, setDraft, onCancel, onSave }: {
  draft: HubConfig; setDraft: (c: HubConfig) => void; onCancel: () => void; onSave: () => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState("");
  const set = (patch: Partial<HubConfig>) => setDraft({ ...draft, ...patch });
  const setGame = (id: string, patch: Partial<GameOverride>) =>
    set({ games: { ...draft.games, [id]: { ...draft.games[id], ...patch } } });

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-8">
      <div className="max-h-full w-full max-w-4xl overflow-auto rounded-2xl bg-gray-800 p-6">
        <h2 className="mb-6 text-center text-2xl font-bold text-white">Hub Settings</h2>

        <h3 className="mb-3 text-lg font-bold text-white">General</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4">
          <label className="block text-sm text-gray-400">Hub title
            <input className={`${textField} mt-1`} value={draft.hubTitle} onChange={(e) => set({ hubTitle: e.target.value.toUpperCase() })} />
          </label>
          <label className="block text-sm text-gray-400">Subtitle
            <input className={`${textField} mt-1`} value={draft.hubSubtitle} onChange={(e) => set({ hubSubtitle: e.target.value })} />
          </label>
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Button colour
              <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.accent || "#00a19a"} onChange={(e) => set({ accent: e.target.value })} />
            </label>
            {draft.accent && <button className={subtle} onClick={() => set({ accent: "" })}>Reset to LVT teal</button>}
          </div>
          <div className="flex items-end gap-3">
            <label className="block text-sm text-gray-400">Background colour
              <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={draft.bgColor || "#101318"} onChange={(e) => set({ bgColor: e.target.value })} />
            </label>
            {draft.bgColor && <button className={subtle} onClick={() => set({ bgColor: "" })}>Reset</button>}
          </div>
          <ImagePick label="Background image" hint="empty = approved pixel background" value={draft.bgImage} maxDim={2200} quality={0.8} onChange={(v) => set({ bgImage: v })} />
          <label className="flex items-center gap-3 text-sm text-gray-400">Passcode (digits only)
            <input inputMode="numeric" className={`${field} w-[160px] tracking-widest`} value={draft.passcode}
              onChange={(e) => set({ passcode: e.target.value.replace(/\D/g, "").slice(0, 8) })} />
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Screensaver</h3>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-lg bg-gray-900 p-4">
          <ImagePick label="Screensaver image" hint="shown full-screen when idle; empty = off" value={draft.screensaverImg} maxDim={1600} onChange={(v) => set({ screensaverImg: v })} />
          <label className="flex items-center gap-3 text-sm text-gray-400">Show after
            <input type="number" min={1} value={Math.round(draft.idleSeconds / 60)} className={`${field} w-[80px]`}
              onChange={(e) => set({ idleSeconds: Math.max(1, parseInt(e.target.value, 10) || 3) * 60 })} /> minutes idle
          </label>
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Games</h3>
        <div className="mb-8 space-y-4">
          {GAMES.map((g) => {
            const o = draft.games[g.id] ?? {};
            return (
              <div key={g.id} className="rounded-lg bg-gray-900 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-lg font-semibold text-white">{g.title}{g.kind === "legacy" && <span className="ml-3 text-sm font-normal text-gray-500">earlier version — not yet rebuilt</span>}</span>
                  <label className="flex items-center gap-3 text-white">
                    <input type="checkbox" className="h-6 w-6 accent-[#00a19a]" checked={o.visible !== false} onChange={(e) => setGame(g.id, { visible: e.target.checked })} />
                    Show on hub
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <label className="block text-sm text-gray-400">Title
                    <input className={`${textField} mt-1`} placeholder={g.title} value={o.title ?? ""} onChange={(e) => setGame(g.id, { title: e.target.value })} />
                  </label>
                  <label className="block text-sm text-gray-400">Description
                    <input className={`${textField} mt-1`} placeholder={g.description} value={o.description ?? ""} onChange={(e) => setGame(g.id, { description: e.target.value })} />
                  </label>
                  <div className="flex items-end gap-3">
                    <label className="block text-sm text-gray-400">Accent
                      <input type="color" className="mt-1 block h-12 w-20 rounded bg-gray-800" value={o.accent || g.accent} onChange={(e) => setGame(g.id, { accent: e.target.value })} />
                    </label>
                    {o.accent && <button className={subtle} onClick={() => setGame(g.id, { accent: "" })}>Reset</button>}
                  </div>
                  <ImagePick label="Card image" value={o.image ?? ""} maxDim={512} onChange={(v) => setGame(g.id, { image: v })} />
                </div>
              </div>
            );
          })}
        </div>

        <h3 className="mb-3 text-lg font-bold text-white">Setup file</h3>
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg bg-gray-900 p-4">
          <button className={subtle} onClick={() => downloadJson("hub.json", { ...draft, updatedAt: Date.now() })}>Export setup</button>
          <button className={subtle} onClick={() => importRef.current?.click()}>Import setup</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { setDraft(normalizeHub(JSON.parse(await f.text()))); setNotice("Imported — review, then Save."); }
              catch { setNotice("That file isn't a valid hub setup."); }
            }} />
          {confirmReset ? (
            <>
              <span className="text-white">Reset all hub settings?</span>
              <button className={danger} onClick={() => { setDraft(normalizeHub(null)); setConfirmReset(false); setNotice("Reset — review, then Save."); }}>Yes, reset</button>
              <button className={subtle} onClick={() => setConfirmReset(false)}>Keep</button>
            </>
          ) : <button className={danger} onClick={() => setConfirmReset(true)}>Reset hub settings</button>}
          {notice && <span className="w-full text-sm text-gray-300">{notice}</span>}
          <p className="w-full text-xs text-gray-500">Put an exported file at <code>config/hub.json</code> next to this app and kiosks pick it up when it's newer than what they have saved.</p>
        </div>

        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 rounded-lg bg-gray-600 py-4 text-xl font-bold text-white">Cancel</button>
          <button onClick={onSave} className={`flex-1 rounded-lg py-4 text-xl font-bold text-white ${TEAL}`}>Save</button>
        </div>
      </div>
    </div>
  );
}
