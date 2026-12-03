/** Procedural peg "plink" (as in the earlier game). Needs a user gesture before it can start. */
let ctx: AudioContext | null = null;
let last = 0;

export function wakeAudio() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  if (ctx?.state === "suspended") void ctx.resume();
}

export function plink() {
  if (!ctx) return;
  const t = performance.now();
  if (t - last < 22) return; // throttle
  last = t;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  const f = 420 + Math.random() * 520;
  osc.frequency.setValueAtTime(f, now);
  osc.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.09);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.25, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.13);
}
