export type Cell = { type: "prize"; prizeId: string } | { type: "whammy" };

export interface PylPrize {
  id: string;
  label: string;
  winText: string;
  /** Card colour. */
  color: string;
  /** Picture on the card (URL or data URI). */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left (shared with the other games). */
  count: number;
}

export interface PylConfig {
  version: 1;
  prizes: PylPrize[];
  /** The 18 squares around the board, clockwise from the top-left. */
  layout: Cell[];
  /** Total chance (0..0.4) of landing on any Whammy. */
  whammyProb: number;
  tagline: string;
  /** Optional picture for the SPIN button face (empty = the approved lettering). */
  spinImg: string;
  /** Picture on the Whammy card and the character on the Whammy screen. */
  whammyIcon: string;
  whammyChar: string;
  whammyColor: string;
  bgColor: string;
  bgImage: string;
  passcode: string;
  confetti: boolean;
  autoDismissSeconds: number;
}
