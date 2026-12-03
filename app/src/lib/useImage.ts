import { useEffect, useState } from "react";

/** Load an image for Konva. Returns undefined until it has decoded (or if it fails). */
export function useImage(src: string | undefined): HTMLImageElement | undefined {
  const [img, setImg] = useState<HTMLImageElement>();
  useEffect(() => {
    if (!src) { setImg(undefined); return; }
    let live = true;
    const el = new Image();
    el.onload = () => { el.decode().catch(() => {}).finally(() => live && setImg(el)); };
    el.onerror = () => live && setImg(undefined);
    el.src = src;
    return () => { live = false; el.onload = null; el.onerror = null; };
  }, [src]);
  return img;
}
