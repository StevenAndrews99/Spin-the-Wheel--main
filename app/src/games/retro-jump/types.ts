export type Difficulty = "easy" | "medium" | "hard";
export type Tier = 1 | 2 | 3;

export interface JumpPrize {
  id: string;
  label: string;
  winText: string;
  color: string;
  /** Picture shown in the settings list and leaderboard-free; kept for parity with the other games. */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left (shared with the other games). */
  count: number;
  /** Which height tier hands this prize out. */
  tier: Tier;
}

export interface JumpConfig {
  version: 1;
  title: string;
  hint: string;
  prizes: JumpPrize[];
  /** Metres to climb to unlock each tier (strictly increasing). */
  tiers: { t1: number; t2: number; t3: number };
  difficulty: Difficulty;
  tilt: boolean;
  /** Player + highlight colour. */
  accent: string;
  platColor: string;
  playerImg: string;
  platImg: string;
  bgColor: string;
  bgImage: string;
  volume: number;
  passcode: string;
  confetti: boolean;
  autoDismissSeconds: number;
}

export interface BoardEntry { name: string; metres: number; tier: number; ts: number }
