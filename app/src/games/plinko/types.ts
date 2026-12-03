export interface Slot {
  id: string;
  label: string;
  winText: string;
  color: string;
  /** Optional label colour; empty = white. */
  textColor: string;
  /** Icon drawn in the bin (URL or data URI). */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left. A bin with 0 leaves the board. */
  count: number;
}

export interface PlinkoConfig {
  version: 1;
  slots: Slot[];
  ball: { radius: number; color: string; image: string };
  passcode: string;
  bgColor: string;
  bgImage: string;
  /** Draw a trim around the board (off = board blends into the background). */
  frame: boolean;
  frameColor: string;
  confetti: boolean;
  autoDismissSeconds: number;
  /** Background music volume 0..1 (the track itself can't be saved in the browser). */
  volume: number;
}
