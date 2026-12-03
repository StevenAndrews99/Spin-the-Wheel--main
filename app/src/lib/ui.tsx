import { useRef } from "react";
import { fileToDataUrl } from "./image";

/** Shared look for the settings panels (same dark-gray / kingfisher styling as the approved build). */
export const TEAL = "bg-[#00a19a]";
export const field = "bg-gray-800 text-white font-bold px-4 py-2 rounded text-center focus:outline-none focus:ring-2 focus:ring-[#00a19a]";
export const textField = "bg-gray-800 text-white px-4 py-3 rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-[#00a19a]";
export const subtle = "bg-gray-700 text-white font-semibold px-4 py-3 rounded-lg";
export const danger = "rounded-lg bg-red-600 px-4 py-3 font-semibold text-white";

export function ImagePick({ label, hint, value, maxDim, onChange, quality }: {
  label: string; hint?: string; value: string; maxDim: number; quality?: number; onChange: (v: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className="mb-1 block text-sm text-gray-400">{label}{hint && <span className="text-gray-500"> — {hint}</span>}</span>
      <div className="flex items-center gap-3">
        {value ? <img src={value} alt="" className="h-12 w-12 rounded bg-gray-900 object-contain" /> : <div className="h-12 w-12 rounded bg-gray-900" />}
        <button className={subtle} onClick={() => input.current?.click()}>Choose image</button>
        {value && <button className={danger} onClick={() => onChange("")}>Remove</button>}
        <input ref={input} type="file" accept="image/*" className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onChange(await fileToDataUrl(f, maxDim, quality));
          }} />
      </div>
    </div>
  );
}
