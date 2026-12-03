export interface MatchPrize {
  id: string;
  label: string;
  winText: string;
  /** Card-face tint. */
  color: string;
  /** Optional label colour; empty = dark. */
  textColor: string;
  /** Picture on the card face (URL or data URI). */
  icon: string;
  /** Win-screen artwork. */
  img: string;
  imgSize: string;
  imgAlign: string;
  /** Prizes left (shared with the other games). */
  count: number;
}

export interface MatchConfig {
  version: 1;
  prizes: MatchPrize[];
  /** Line under the logo. */
  subhead: string;
  /** Face-down colour (used when there is no card-back image). */
  backColor: string;
  /** Optional card-back artwork. */
  cardBack: string;
  passcode: string;
  bgColor: string;
  bgImage: string;
  confetti: boolean;
  autoDismissSeconds: number;
}
