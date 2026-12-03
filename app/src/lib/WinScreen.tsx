import { ShadeBottom, ShadeTop, WinBanner } from "../art/Art";
import { cn } from "./cn";
import { Confetti } from "./Confetti";

export interface WinPrize {
  img: string;
  imgSize: string;
  imgAlign: string;
  winText: string;
}

const SLIDE = "transform transform-gpu transition delay-75 duration-500 ease-in-bounce";

/**
 * The approved win reveal (diagonal shades, WINNER! banner, prize artwork, prize name), shared by every game.
 * Sits underneath the game; the game's own layer fades/slides away to uncover it. Tap anywhere to dismiss.
 */
export function WinScreen({ prize, tint, confetti, onDismiss }: {
  prize: WinPrize | null; tint?: string; confetti: boolean; onDismiss: () => void;
}) {
  const showing = !!prize;
  return (
    <div className={cn("absolute inset-0", !showing && "pointer-events-none")} style={{ backgroundColor: tint }} onClick={onDismiss}>
      <div className={cn("absolute inset-x-0 top-0 flex flex-col items-center", SLIDE, showing ? "translate-0" : "translate-x-[0] -translate-y-[300px]")}>
        <ShadeTop className="absolute top-0 left-0" />
        <ShadeBottom className="absolute top-[300px] left-0" />
      </div>
      <div className={cn("absolute inset-x-0 top-36 flex flex-col items-center", SLIDE, showing ? "translate-0" : "translate-x-[-90px] translate-y-[40px]")}>
        <WinBanner />
      </div>
      <div className={cn("absolute inset-x-0 top-[550px] bottom-[225px]", SLIDE, showing ? "translate-0" : "translate-x-[0] translate-y-[90px]")}
        style={{
          backgroundImage: prize?.img ? `url("${prize.img}")` : undefined,
          backgroundSize: prize?.imgSize, backgroundPosition: prize?.imgAlign || "center center", backgroundRepeat: "no-repeat",
        }} />
      <div className={cn("absolute inset-x-0 bottom-[100px] text-center text-[48px] tracking-[7.2px] text-white font-sans font-semibold", SLIDE, showing ? "translate-0" : "translate-x-[0] translate-y-[90px]")}>
        {prize?.winText}
      </div>
      <Confetti run={showing && confetti} />
    </div>
  );
}
