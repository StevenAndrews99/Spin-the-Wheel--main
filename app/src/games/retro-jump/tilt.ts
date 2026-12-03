/** Optional tilt steering (device orientation). `dir` is -1, 0 or 1. */
export const tilt = { dir: 0, enabled: false };
let attached = false;

export function attachTilt() {
  if (attached) return;
  attached = true;
  window.addEventListener("deviceorientation", (e) => {
    if (!tilt.enabled) { tilt.dir = 0; return; }
    const g = e.gamma || 0;
    tilt.dir = g > 6 ? 1 : g < -6 ? -1 : 0;
  });
}

type Perm = { requestPermission?: () => Promise<string> };
export const needsMotionPermission = () => typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as unknown as Perm).requestPermission === "function";
export async function requestMotion() {
  try {
    const r = await (DeviceOrientationEvent as unknown as Perm).requestPermission?.();
    if (r === "granted") { attachTilt(); return true; }
  } catch { /* declined */ }
  return false;
}
