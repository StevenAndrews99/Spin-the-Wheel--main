let ctx: AudioContext | null = null;
let lastBounce = 0;

export function wakeAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { /* no audio */ }
}

function blip(a: number, b: number | null, dur: number, vol: number, type: OscillatorType = "square") {
  if (!ctx) return;
  const now = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, now);
  if (b) o.frequency.exponentialRampToValueAtTime(b, now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g).connect(ctx.destination);
  o.start(now); o.stop(now + dur + 0.02);
}

export function bounceSound() {
  const t = performance.now();
  if (t - lastBounce < 40) return;
  lastBounce = t;
  blip(320, 720, 0.09, 0.14);
}
export const tierSound = () => [660, 880, 1180].forEach((f, i) => setTimeout(() => blip(f, null, 0.14, 0.16), i * 70));
export const fallSound = () => blip(300, 80, 0.4, 0.18, "sawtooth");

/* Background music: a local file chosen in settings. Browsers can't keep it between visits, so it lasts until reload. */
const music = new Audio();
music.loop = true;
let musicUrl = "";
export function setMusicFile(f: File) {
  if (musicUrl) URL.revokeObjectURL(musicUrl);
  musicUrl = URL.createObjectURL(f);
  music.src = musicUrl;
}
export const hasMusic = () => !!musicUrl;
export const musicPlaying = () => !music.paused;
export function toggleMusic() { if (music.paused) void music.play().catch(() => {}); else music.pause(); return !music.paused; }
export function setMusicVolume(v: number) { music.volume = Math.min(1, Math.max(0, v)); }
