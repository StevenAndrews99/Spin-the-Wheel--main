import { useEffect, useMemo, useRef, useState } from "react";
import Konva from "konva";
import { Circle, Group, Image as KImage, Layer, Shape, Stage, TextPath } from "react-konva";
import { cn } from "../../lib/cn";
import { useImage } from "../../lib/useImage";
import { Pointer } from "../../art/Art";
import { SpinButton } from "./SpinButton";
import { dividerPhase, hexToRgba, planSpin, totalStock } from "./logic";
import type { Prize } from "./types";

const STAGE = 1144;          // canvas edge; wider than the 1080 screen on purpose (wheel bleeds off both sides)
const RING = 8;
const ICON_BOX = 84;         // slice icon height
const ICON_HALF = ICON_BOX / 2;
const SHADOW_R = ICON_HALF * 1.7;
const FONT = "Pathway Gothic One";

const rad = (deg: number) => (deg * Math.PI) / 180;
const polar = (r: number, deg: number): [number, number] => [Math.cos(rad(deg)) * r, Math.sin(rad(deg)) * r];
const heading = (x1: number, y1: number, x2: number, y2: number) => {
  const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return a < 0 ? a + 360 : a;
};

/** Annular sector from inner radius to outer radius, `angle` degrees wide. */
function sector(ctx: Konva.Context | CanvasRenderingContext2D, inner: number, outer: number, angle: number) {
  ctx.beginPath();
  ctx.arc(0, 0, outer, rad(0), rad(angle), false);
  ctx.arc(0, 0, inner, rad(angle), rad(0), true);
  ctx.closePath();
}

function SliceIcon({ icon, segmentAngle, rotation, offsetX, offsetY }: {
  icon: string; segmentAngle: number; rotation: number; offsetX: number; offsetY: number;
}) {
  const image = useImage(icon);
  const [x, y] = polar(250, segmentAngle * 0.5);
  return (
    <Group rotation={rotation} offsetX={offsetX} offsetY={offsetY}>
      <Shape
        fill="rgba(0,0,0,0.15)"
        sceneFunc={(ctx, shape) => {
          sector(ctx, 170, 400, segmentAngle);
          (ctx as unknown as CanvasRenderingContext2D).clip();
          const [ax, ay] = polar(150, segmentAngle * 0.18);
          const [mx, my] = polar(150, segmentAngle * 0.82);
          const [vx, vy] = polar(289, segmentAngle * 0.5);
          const skew = heading(ax, ay, vx, vy) * 0.35;
          ctx.fillStyle = "rgba(255,0,0,0.7)";
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.arc(vx, vy, SHADOW_R, rad(212 + skew), rad(208 - skew), false);
          ctx.lineTo(mx, my);
          ctx.fillStrokeShape(shape);
        }}
      />
      {image && (
        <Group x={x} y={y} rotation={segmentAngle / 2} offsetY={ICON_HALF}>
          <KImage image={image} rotation={90} offsetY={ICON_BOX} />
        </Group>
      )}
    </Group>
  );
}

export function Wheel({
  prizes, prizeVisible, spinImage, onWin,
}: {
  prizes: Prize[];
  prizeVisible: boolean;
  spinImage?: string;
  onWin: (prize: Prize) => void;
}) {
  const n = prizes.length;
  const seg = 360 / n;
  const mid = STAGE / 2;
  const edge = (STAGE - 50) / 2;
  const hasStock = useMemo(() => totalStock(prizes) > 0, [prizes]);

  const tick = useMemo(() => {
    const a = new Audio("sounds/tick.mp3");
    a.preload = "auto";
    return a;
  }, []);

  const wheelRef = useRef<Konva.Group>(null);
  const ringRef = useRef<Konva.Circle>(null);
  const kickRef = useRef<Konva.Shape>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const resting = useRef(seg);
  const [spinning, setSpinning] = useState(false);
  const [font, setFont] = useState("");

  // Wait for the display font so slice labels never paint in a fallback face.
  useEffect(() => {
    let live = true;
    const ready = () => live && setFont(FONT);
    document.fonts.load(`52px "${FONT}"`).then(() => document.fonts.ready).then(() => {
      if (document.fonts.check(`1em "${FONT}"`)) ready(); else setTimeout(ready, 500);
    }).catch(ready);
    return () => { live = false; };
  }, []);

  // New slice count -> park the wheel at the first slice.
  useEffect(() => {
    resting.current = seg;
    wheelRef.current?.rotation(seg);
    ringRef.current?.rotation(seg);
    setPointer(0);
  }, [seg]);

  const setPointer = (deg: number) => {
    if (pointerRef.current) pointerRef.current.style.transform = `translate(-50%, -5rem) rotate(${-deg}deg)`;
  };

  const spin = () => {
    const wheel = wheelRef.current;
    if (spinning || !wheel || !pointerRef.current) return;
    const plan = planSpin(resting.current, prizes);
    if (!plan) return;
    setSpinning(true);

    let last = Math.floor(dividerPhase(wheel.rotation() || 0, n));
    let flick: Konva.Tween | null = null;

    new Konva.Tween({
      node: wheel,
      rotation: plan.finalAngle,
      duration: plan.finalAngle / 360,
      easing: Konva.Easings.EaseOut,
      onFinish: () => {
        flick?.destroy();
        wheel.rotation(plan.nextRotation);
        ringRef.current?.rotation(plan.nextRotation);
        resting.current = plan.nextRotation;
        setSpinning(false);
        onWin(prizes[plan.prizeIndex]);
      },
      onUpdate: () => {
        const rot = wheel.rotation();
        const pos = dividerPhase(rot, n);
        const frac = pos % 1;
        const cell = Math.floor(pos);
        ringRef.current?.rotation(rot);
        if (frac > 0.85) {
          // pointer is being lifted by the approaching peg
          const lift = ((0.15 - (1 - frac)) / 0.15) * 20;
          kickRef.current?.rotation(lift);
          setPointer(lift);
        }
        if (cell !== last) {
          if (tick.paused) void tick.play().catch(() => {}); else tick.currentTime = 0;
          last = cell;
          kickRef.current?.rotation(20);
          setPointer(20);
          flick?.destroy();
          flick = new Konva.Tween({
            node: kickRef.current!, rotation: 0, duration: 0.2, easing: Konva.Easings.EaseOut,
            onUpdate: () => setPointer(kickRef.current!.rotation()),
          });
          flick.play();
        }
      },
    }).play();
  };

  return (
    <div className={cn(
      "absolute w-full transition-all duration-500 ease-in-bounce",
      prizeVisible ? "-bottom-[1200px]" : "bottom-[10px]",
    )}>
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Stage width={STAGE} height={STAGE}>
            <Layer>
              {/* gradient rim, clipped to a thin ring */}
              <Group clipFunc={(ctx) => {
                ctx.arc(mid, mid, mid, 0, Math.PI * 2, false);
                ctx.arc(mid, mid, mid - RING, 0, Math.PI * 2, true);
              }}>
                <Circle ref={ringRef} radius={mid} x={mid} y={mid}
                  fillLinearGradientStartPoint={{ x: 0, y: -mid }} fillLinearGradientEndPoint={{ x: 0, y: mid }}
                  fillLinearGradientColorStops={[0, "#2196F3", 0.45, "#995CD7", 1, "#00A19A"]} />
              </Group>

              <Group ref={wheelRef} x={mid} y={mid} width={STAGE - RING} height={STAGE - RING} rotation={seg}>
                {prizes.map((p, k) => {
                  const start = 180 + k * -seg;
                  const r = (edge - 40) * 0.8;
                  const pad = seg * 0.15;
                  const [x1, y1] = polar(r, start + pad);
                  const [x2, y2] = polar(r, start + seg - pad);
                  const large = rad(seg) > Math.PI ? 1 : 0;
                  const arc = r * 0.8;
                  const textPath = `M ${x1} ${y1} A ${arc} ${arc} 0 ${large} 1 ${x2} ${y2}`;
                  const shade = hexToRgba(p.color, 0.25);
                  return (
                    <Group key={p.id}>
                      <Shape
                        width={edge * 2} height={edge * 2} fill={p.color}
                        rotation={start} offsetX={-n} offsetY={-n / 2}
                        stroke="rgba(0,0,0,0.15)" strokeWidth={30}
                        sceneFunc={(ctx, shape) => {
                          const c = ctx as unknown as CanvasRenderingContext2D;
                          ctx.save();
                          sector(ctx, edge - 45, edge, seg); c.clip();
                          sector(ctx, edge - 45, edge, seg);
                          ctx.fillStyle = shade; c.fill();
                          ctx.restore();
                          sector(ctx, 170, edge - 40, seg); c.clip();
                          sector(ctx, 170, edge - 40, seg);
                          ctx.fillStrokeShape(shape);
                        }}
                      />
                      {!!font && (
                        <TextPath
                          text={p.label} data={textPath} fontSize={52} fontFamily={font}
                          letterSpacing={0.5} fontStyle="bolder" fill={p.textColor || "white"} align="center"
                        />
                      )}
                      <SliceIcon icon={p.icon} segmentAngle={seg} rotation={start} offsetX={-n} offsetY={-n / 2} />
                    </Group>
                  );
                })}
              </Group>

              {hasStock && <SpinButton radius={mid} image={spinImage} onPressed={spin} />}
              <Shape ref={kickRef} />
            </Layer>
          </Stage>

          {!hasStock && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-full bg-[#101318] px-12 py-10 text-center font-display text-[64px] leading-none tracking-[4px] text-white">
                ALL PRIZES CLAIMED
              </div>
            </div>
          )}

          <div ref={pointerRef} className="absolute top-0 left-1/2" style={{ transform: "translate(-50%, -5rem)" }}>
            <Pointer className="block" />
          </div>
        </div>
      </div>
    </div>
  );
}
