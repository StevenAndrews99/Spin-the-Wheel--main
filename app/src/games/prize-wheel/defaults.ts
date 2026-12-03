import type { Prize, WheelConfig } from "./types";

/** LVT brand palette used for the six approved slices (plus spares for new ones). */
export const SLICE_COLORS = ["#00A19A", "#5B388E", "#2196F3", "#00726D", "#995CD7", "#0C69A8"];

const approved = (
  id: string, label: string, winText: string, color: string, file: string, imgSize: string,
): Prize => ({
  id, label, winText, color, textColor: "",
  icon: `prizes/${file}-icon.svg`,
  img: `prizes/${file}.png`,
  imgSize, imgAlign: "center center",
  count: 0, winPerc: 0,
});

/** The six prizes shipped in the Branding-approved build, in approved wheel order. */
export const APPROVED_PRIZES: Prize[] = [
  approved("challenge-coin", "CHALLENGE COIN", "CHALLENGE COIN", SLICE_COLORS[0], "challenge-coin", "1080px 1271px"),
  approved("lvt-lego-set", "LEGO SET", "LVT LEGO SET", SLICE_COLORS[1], "lvt-lego-set", "702px 1106px"),
  approved("lvt-multi-tool", "MULTI-TOOL", "MULTI-TOOL", SLICE_COLORS[2], "multi-tool", "982px 1579px"),
  approved("lvt-wallet", "LVT WALLET", "LVT WALLET", SLICE_COLORS[3], "lvt-wallet", "1080px 1168px"),
  approved("divot-tool", "DIVOT TOOL", "DIVOT TOOL", SLICE_COLORS[4], "divot-tool", "1080px 1684px"),
  approved("air-freshener", "AIR FRESHENER", "AIR FRESHENER", SLICE_COLORS[5], "air-freshener", "711px 1184px"),
];

/** Artwork that shipped inside the approved build but wasn't on its wheel — offered when adding a prize. */
export const SPARE_ARTWORK: { label: string; file: string }[] = [
  { label: "Gun safe", file: "gun-safe" },
  { label: "LVT flashlight", file: "lvt-flashlight" },
  { label: "LVT golf ball", file: "lvt-golf-ball" },
  { label: "LVT hat", file: "lvt-hat" },
  { label: "Pocket magazine holder", file: "pocket-magazine-holder" },
  { label: "Solo Stove", file: "solo-stove" },
];

export const DEFAULT_CONFIG: WheelConfig = {
  version: 1,
  prizes: APPROVED_PRIZES,
  passcode: "32465",
  headerImg: "",
  hideHeader: false,
  bgColor: "",
  bgImage: "",
  spinImg: "",
  confetti: false,
  autoDismissSeconds: 8,
};
