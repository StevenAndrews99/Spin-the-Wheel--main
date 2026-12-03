/** Procedural flip / miss / match sounds (as in the earlier game). Needs a user gesture before it can start. */
let ctx: AudioContext | null = null;
let lastFlip = 0;

export function wakeAudio() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  if (ctx?.state === "suspended") void ctx.resume();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when?: number) {
  if (!ctx) return;
  const t = when ?? ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function flipSound() {
  const t = performance.now();
  if (t - lastFlip < 30) return;
  lastFlip = t;
  tone(520 + Math.random() * 160, 0.09, "triangle", 0.18);
}
export function missSound() { tone(180, 0.18, "sawtooth", 0.14); }
export function matchSound() {
  if (!ctx) return;
  [659.25, 880].forEach((f, i) => tone(f, 0.18, "square", 0.2, ctx!.currentTime + i * 0.09));
}
