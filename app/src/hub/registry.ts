import { SLICE_COLORS } from "../games/prize-wheel/defaults";

export interface GameDef {
  id: string;
  title: string;
  description: string;
  /** Default card accent (LVT palette). */
  accent: string;
  /** "react" games are part of this app; "legacy" games are the earlier standalone pages, opened full-screen until they're rebuilt. */
  kind: "react" | "legacy";
  /** URL for legacy games, relative to the app. */
  path?: string;
  /** Short key for the line icon. */
  icon: "wheel" | "plinko" | "board" | "magnifier" | "cards" | "jump" | "spotlight";
}

const c = SLICE_COLORS;

export const GAMES: GameDef[] = [
  { id: "prize-wheel", title: "Prize Wheel", description: "Give it a spin and see what you win.", accent: c[0], kind: "react", icon: "wheel" },
  { id: "plinko", title: "Plinko", description: "Drop the chip and watch it fall.", accent: c[1], kind: "react", icon: "plinko" },
  { id: "press-your-luck", title: "Press Your Luck", description: "Spin the board, dodge the Whammy, win a prize", accent: c[2], kind: "react", icon: "board" },
  { id: "catch-the-criminal", title: "Catch the Criminal", description: "Tap the screen to flash your spotlight and apprehend the moving targets!", accent: c[3], kind: "react", icon: "magnifier" },
  { id: "match-win", title: "Match & Win", description: "Test your memory and flip cards to find a matching pair of prizes!", accent: c[4], kind: "react", icon: "cards" },
  { id: "retro-jump", title: "Retro Jump & Win", description: "Bounce up the 8-bit platforms — the higher you climb, the better the prize tier!", accent: c[5], kind: "legacy", path: "legacy/retro-jump/index.html", icon: "jump" },
  { id: "spotlight-shooter", title: "Spot Light Shooter", description: "Catch as many criminals with the spotlight before time runs out!", accent: c[0], kind: "legacy", path: "legacy/spotlight-shooter/index.html", icon: "spotlight" },
];
