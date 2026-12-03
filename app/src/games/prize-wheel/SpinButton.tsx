import { useRef } from "react";
import Konva from "konva";
import { Circle, Group, Image as KImage, Path } from "react-konva";
import { useImage } from "../../lib/useImage";
import { SPIN_PATHS } from "./spinArt";

const PRESS_SECONDS = 0.2;

/** Centre SPIN button — the approved press animation: squash + gradient flip, then fire. */
export function SpinButton({ radius, image, onPressed }: { radius: number; image?: string; onPressed: () => void }) {
  const root = useRef<Konva.Group>(null);
  const outer = useRef<Konva.Circle>(null);
  const inner = useRef<Konva.Circle>(null);
  const cancel = useRef<null | (() => void)>(null);
  const busy = useRef(false);
  const face = useImage(image);

  const animate = (down: boolean) => {
    if (!root.current || !outer.current || !inner.current) return;
    cancel.current?.();
    const t1 = new Konva.Tween({
      node: root.current, scaleX: down ? 0.89 : 1, scaleY: down ? 0.89 : 1,
      duration: PRESS_SECONDS, easing: Konva.Easings.EaseInOut,
      onFinish: () => { requestAnimationFrame(() => (down ? animate(false) : (busy.current = false))); },
    });
    const t2 = new Konva.Tween({
      node: outer.current,
      fillLinearGradientStartPointY: down ? 100 : -100,
      fillLinearGradientEndPointY: down ? -100 : 100,
      duration: PRESS_SECONDS, easing: Konva.Easings.EaseInOut,
    });
    const t3 = new Konva.Tween({
      node: inner.current,
      fillLinearGradientStartPointX: down ? 165 : -165,
      fillLinearGradientEndPointX: down ? -165 : 165,
      duration: PRESS_SECONDS, easing: Konva.Easings.EaseInOut,
    });
    t1.play(); t2.play(); t3.play();
    cancel.current = () => { [t1, t2, t3].forEach((t) => { t.pause(); t.destroy(); }); };
    if (down) setTimeout(onPressed, 120);
  };

  const press = () => {
    if (busy.current) return; // Konva can report both a tap and a synthetic click
    busy.current = true;
    animate(true);
  };

  return (
    <Group ref={root} id="spin-btn" x={radius} y={radius} offsetX={radius} offsetY={radius} onClick={press} onTap={press}>
      <Circle ref={outer} x={radius} y={radius} radius={152.5}
        fillLinearGradientStartPoint={{ x: 0, y: -100 }} fillLinearGradientEndPoint={{ x: 0, y: 100 }}
        fillLinearGradientColorStops={[0, "#EF4438", 1, "#A01815"]} />
      <Circle ref={inner} x={radius} y={radius} radius={137.5}
        fillLinearGradientStartPoint={{ x: -165, y: 0 }} fillLinearGradientEndPoint={{ x: 165, y: 0 }}
        fillLinearGradientColorStops={[0, "#A01815", 1, "#EF4438"]} />
      {face ? (
        <Group
          clipFunc={(ctx) => { ctx.arc(radius, radius, 137.5, 0, Math.PI * 2, false); }}
        >
          <KImage image={face} x={radius - 137.5} y={radius - 137.5} width={275} height={275} />
        </Group>
      ) : (
        <Group x={radius - 95} y={radius - 70.5} width={190} height={141}>
          {SPIN_PATHS.map((d, i) => <Path key={i} data={d} fill="white" />)}
        </Group>
      )}
    </Group>
  );
}
