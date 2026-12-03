export interface CatchPrize {
  id: string;
  label: string;
  winText: string;
  /** Held-prize box colour. */
  color: string;
  /** Picture the criminal carries (URL or data URI). */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left (shared with the other games). */
  count: number;
}

export type Speed = "easy" | "medium" | "hard";
export type LookStyle = "figure" | "pixel" | "emoji";

export interface CatchConfig {
  version: 1;
  prizes: CatchPrize[];
  hint: string;
  speed: Speed;
  /** Most criminals on screen at once. */
  maxFigures: number;
  /** Spotlight radius in stage pixels. */
  spotlight: number;
  look: LookStyle;
  figureImg: string;
  unitImg: string;
  /** Night background; empty = dark gradient. */
  bgImage: string;
  bgColor: string;
  accent: string;
  passcode: string;
  confetti: boolean;
  autoDismissSeconds: number;
  volume: number;
}
