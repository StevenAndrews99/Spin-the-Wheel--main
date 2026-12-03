export interface Sprite { canvas: HTMLCanvasElement; sx: number; sy: number; sw: number; sh: number }

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Clear the background that touches the image border (flood fill), then trim to what's left. The figure
 * ships on a flat light-grey haze and the searchlight unit on solid black; interior pixels of the same
 * colour (a white shirt, a black outline) stay because they aren't connected to the border.
 */
async function keyOut(src: string, isBg: (d: Uint8ClampedArray, i: number) => boolean): Promise<Sprite | null> {
  const img = await load(src);
  if (!img) return null;
  const w = img.naturalWidth, h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const cx = canvas.getContext("2d")!;
  cx.drawImage(img, 0, 0);
  let id: ImageData;
  try { id = cx.getImageData(0, 0, w, h); } catch { return { canvas, sx: 0, sy: 0, sw: w, sh: h }; }
  const d = id.data;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (px: number, py: number) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return;
    const p = py * w + px;
    if (seen[p]) return;
    seen[p] = 1;
    const i = p * 4;
    if (d[i + 3] !== 0 && isBg(d, i)) { d[i + 3] = 0; stack.push(px, py); }
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
  while (stack.length) { const py = stack.pop()!, px = stack.pop()!; seed(px + 1, py); seed(px - 1, py); seed(px, py + 1); seed(px, py - 1); }
  cx.putImageData(id, 0, 0);
  let minX = w, minY = h, maxX = 0, maxY = 0, found = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 20) { found = true; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (!found) { minX = 0; minY = 0; maxX = w - 1; maxY = h - 1; }
  return { canvas, sx: minX, sy: minY, sw: maxX - minX + 1, sh: maxY - minY + 1 };
}

export const processFigure = (src: string) => keyOut(src, (d, i) => {
  const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
  return mx > 150 && mx - mn < 52;
});
export const processUnit = (src: string) => keyOut(src, (d, i) => d[i] < 32 && d[i + 1] < 32 && d[i + 2] < 32);
