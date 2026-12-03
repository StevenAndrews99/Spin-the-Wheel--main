let ctx: AudioContext | null = null;
export function wakeAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* no audio */ }
}
function blip(a: number, b: number | null, dur: number, vol: number, type: OscillatorType = "square", delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  if (b) o.frequency.exponentialRampToValueAtTime(b, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const flashSound = () => blip(220, 90, 0.12, 0.08, "sine");
export const catchSound = () => { blip(520, 1040, 0.1, 0.14); blip(1040, null, 0.12, 0.12, "square", 0.08); };
export const timeUpSound = () => { blip(440, 220, 0.25, 0.14, "sawtooth"); blip(330, 110, 0.4, 0.14, "sawtooth", 0.2); };
export const tickSound = () => blip(900, null, 0.05, 0.08);
