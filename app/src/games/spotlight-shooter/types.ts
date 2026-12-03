export interface ShooterPrize {
  id: string;
  label: string;
  winText: string;
  color: string;
  /** Picture on the prize card in the start screen. */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left (shared with the other games). */
  count: number;
  /** Criminals to catch to qualify for this prize. */
  minScore: number;
}

export interface Spot { x: number; y: number }

export interface ShooterConfig {
  version: 1;
  title: string;
  hint: string;
  prizes: ShooterPrize[];
  timeLimit: number;
  /** ms between pop-ups. */
  spawnInterval: number;
  /** ms a criminal stays up. */
  visibleDuration: number;
  /** Searchlight size (relative to the scene width). */
  spotlight: number;
  /** Night darkness 0..0.9. */
  night: number;
  /** Cover spots, % of the range picture. */
  spots: Spot[];
  /** Where the beam starts (the lamp in the picture), % of the range picture. */
  origin: Spot;
  accent: string;
  rangeImage: string;
  criminalImage: string;
  bgColor: string;
  bgImage: string;
  passcode: string;
  confetti: boolean;
  autoDismissSeconds: number;
}

export interface BoardEntry { name: string; score: number; prize: string; ts: number }
