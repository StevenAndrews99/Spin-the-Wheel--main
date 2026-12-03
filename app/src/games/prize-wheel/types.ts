export interface Prize {
  id: string;
  /** Short name drawn on the wheel and shown in the editor. */
  label: string;
  /** Text shown on the win screen (defaults to the label). */
  winText: string;
  /** Slice colour (hex). The darker rim shade is derived from it. */
  color: string;
  /** Optional slice label colour; empty = white (brand default). */
  textColor: string;
  /** Small icon drawn on the slice (URL or data URI). */
  icon: string;
  /** Large artwork shown on the win screen (URL or data URI). */
  img: string;
  /** CSS background-size for the win artwork, e.g. "1080px 1271px" or "contain". */
  imgSize: string;
  imgAlign: string;
  /** Units left in stock. A prize with 0 can't be won. */
  count: number;
  /** Relative chance of winning, in percent. All prizes together must stay <= 100. */
  winPerc: number;
}

export interface WheelConfig {
  version: 1;
  prizes: Prize[];
  /** Keypad code that unlocks the settings panel (tap the small logo). */
  passcode: string;
  /** Optional replacement for the big header artwork. */
  headerImg: string;
  hideHeader: boolean;
  /** Optional background overrides; empty = approved pixel background. */
  bgColor: string;
  bgImage: string;
  /** Optional image for the centre SPIN button face. */
  spinImg: string;
  confetti: boolean;
  /** Seconds before the win screen closes by itself. */
  autoDismissSeconds: number;
}
