import { useEffect, useState } from "react";
import { cn } from "./cn";

/** Touch keypad overlay. Calls onUnlock when the right code is entered; a wrong code shakes and clears. */
export function Passcode({ code, onUnlock, onClose }: { code: string; onUnlock: () => void; onClose: () => void }) {
  const [entered, setEntered] = useState("");
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (!entered) return;
    const t = setTimeout(() => setEntered(""), 2000); // forget a half-typed code
    return () => clearTimeout(t);
  }, [entered]);

  const press = (d: string) => () => {
    if (entered.length >= code.length) return;
    const next = entered + d;
    if (next === code) { setEntered(""); onUnlock(); }
    else if (next.length === code.length) { setEntered(""); setShake(true); setTimeout(() => setShake(false), 250); }
    else setEntered(next);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90"
      onClick={(e) => { if (e.currentTarget === e.target) onClose(); }}>
      <div className={cn("mx-4 w-full max-w-md rounded-2xl bg-gray-800 p-8", shake && "animate-shake")}>
        <h2 className="mb-6 text-center text-2xl font-bold text-white">Enter Passcode</h2>
        <div className="mb-6 flex min-h-[60px] items-center justify-center rounded-lg bg-gray-900 p-4">
          <div className="flex gap-2">
            {Array.from({ length: code.length }).map((_, i) => (
              <div key={i} className={cn("h-12 w-12 rounded-full border-2", i < entered.length ? "border-[#00a19a] bg-[#00a19a]" : "border-gray-600 bg-transparent")} />
            ))}
          </div>
        </div>
        <div className="mb-6 grid grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} onClick={press(d)} className="rounded-lg bg-gray-700 py-6 text-2xl font-bold text-white active:bg-gray-600">{d}</button>
          ))}
          <button onClick={() => setEntered(entered.slice(0, -1))} className="rounded-lg bg-red-600 py-6 text-xl font-bold text-white">DEL</button>
          <button onClick={press("0")} className="rounded-lg bg-gray-700 py-6 text-2xl font-bold text-white active:bg-gray-600">0</button>
        </div>
      </div>
    </div>
  );
}
