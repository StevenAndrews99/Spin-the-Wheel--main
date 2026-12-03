/** Procedural searchlight "zap" (as in the earlier game). Needs a user gesture before it can start. */
let ctx: AudioContext | null = null;
let last = 0;

export function wakeAudio() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  if (ctx?.state === "suspended") void ctx.resume();
}

export function zap() {
  if (!ctx) return;
  const t = performance.now();
  if (t - last < 30) return;
  last = t;
  const now = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "square";
  o.frequency.setValueAtTime(880, now);
  o.frequency.exponentialRampToValueAtTime(160, now + 0.06);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.18, now + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  o.connect(g).connect(ctx.destination);
  o.start(now);
  o.stop(now + 0.1);
}
