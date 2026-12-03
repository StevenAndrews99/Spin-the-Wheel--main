/**
 * Plinko physics and board geometry, ported value-for-value from the earlier standalone game so the
 * drop feels the same (about five seconds, a wide random spread). Pure functions: no DOM, so it can be tested.
 */
export const BOARD_W = 720;
export const BOARD_H = 820;
export const SLOT_H = 132;
const FRAME = 28;
export const PLAY_L = FRAME;
export const PLAY_R = BOARD_W - FRAME;
export const PLAY_W = BOARD_W - FRAME * 2;
export const TOP_FRAME = FRAME;
export const PEG_R = 9;
export const BALL_R = 15;

const GRAV = 0.18;
const REST = 0.5;       // wall restitution
const PEG_REST = 0.3;   // pegs are less bouncy so the ball plops down
const VY_MAX = 11;
const VX_MAX = 10;
export const PHYS_STEP = 1000 / 60; // fixed 60 Hz, independent of the display refresh rate

export interface Peg { x: number; y: number; hit: number }
export interface Board {
  slots: number;
  slotWidth: number;
  firstPegY: number;
  slotTopY: number;
  floorY: number;
  pegs: Peg[];
}
export interface Ball { x: number; y: number; vx: number; vy: number; r: number; maxY: number; stuck: number }

export function buildBoard(slotCount: number, ballRadius: number): Board {
  const S = Math.max(1, slotCount);
  const slotWidth = PLAY_W / S;
  const rows = Math.max(6, Math.min(9, S + 2));
  const topMargin = 150;
  const slotTopY = BOARD_H - SLOT_H;
  const floorY = BOARD_H - 14;
  const pegBottom = slotTopY - 70;
  const rowGap = (pegBottom - topMargin) / (rows - 1);

  // Same number of pegs on every row, odd rows offset by half a cell. The gap is a bit wider than the ball,
  // so each row is a fresh left/right coin flip (a Galton board) without jamming.
  const inset = PEG_R + 8;
  const usable = PLAY_W - 2 * inset;
  const ballDia = 2 * Math.max(4, ballRadius || BALL_R);
  const desired = Math.max(30, ballDia + 2 * PEG_R + 16);
  const columns = Math.max(5, Math.min(12, Math.round(usable / desired + 0.5)));
  const spacing = usable / (columns - 0.5);

  const pegs: Peg[] = [];
  for (let r = 0; r < rows; r++) {
    const y = topMargin + r * rowGap;
    const offset = r % 2 ? spacing / 2 : 0;
    for (let i = 0; i < columns; i++) pegs.push({ x: PLAY_L + inset + offset + i * spacing, y, hit: 0 });
  }
  return { slots: S, slotWidth, firstPegY: topMargin, slotTopY, floorY, pegs };
}

export function launchBall(x: number, radius: number): Ball {
  const r = Math.max(4, radius || BALL_R);
  const y = TOP_FRAME + r + 8;
  return { x: Math.max(PLAY_L + r + 1, Math.min(PLAY_R - r - 1, x)), y, vx: 0, vy: 0, r, maxY: y, stuck: 0 };
}

/** Advance one fixed step. Returns the landing bin index once the ball reaches the floor, otherwise null. */
export function step(board: Board, ball: Ball, now: number, onPeg?: () => void, rand = Math.random): number | null {
  ball.vy += GRAV;
  if (ball.vy > VY_MAX) ball.vy = VY_MAX;
  ball.vx *= 0.99;
  ball.vx = Math.max(-VX_MAX, Math.min(VX_MAX, ball.vx));
  ball.x += ball.vx;
  ball.y += ball.vy;

  if (ball.x < PLAY_L + ball.r) { ball.x = PLAY_L + ball.r; ball.vx = Math.abs(ball.vx) * REST; }
  if (ball.x > PLAY_R - ball.r) { ball.x = PLAY_R - ball.r; ball.vx = -Math.abs(ball.vx) * REST; }
  if (ball.y < TOP_FRAME + ball.r) { ball.y = TOP_FRAME + ball.r; ball.vy = Math.abs(ball.vy) * REST; }

  for (const p of board.pegs) {
    const dx = ball.x - p.x, dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = ball.r + PEG_R;
    if (d < min && d > 0.0001) {
      const nx = dx / d, ny = dy / d;
      const overlap = min - d;
      ball.x += nx * overlap;
      ball.y += ny * overlap;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= (1 + PEG_REST) * vn * nx;
        ball.vy -= (1 + PEG_REST) * vn * ny;
        if (ball.vy < 0) ball.vy *= 0.5;
        // decisive random kick toward the struck side (22% chance to flip) — keeps any channel from being stable
        const side = nx > 0.05 ? 1 : nx < -0.05 ? -1 : rand() < 0.5 ? -1 : 1;
        const dir = rand() < 0.78 ? side : -side;
        ball.vx += dir * (1.85 + rand() * 2.25);
        p.hit = now;
        onPeg?.();
      }
    }
  }

  // anti-stuck watchdog
  if (ball.y > ball.maxY + 0.3) { ball.maxY = ball.y; ball.stuck = 0; }
  else if (++ball.stuck > 45) {
    ball.vy = Math.max(ball.vy, 1.8);
    ball.vx += (ball.x > BOARD_W / 2 ? -1 : 1) * (1.4 + rand() * 1.4);
    ball.stuck = 0;
  }

  // divider posts + walls between bins
  const S = board.slots;
  for (let i = 1; i < S; i++) {
    const dxPos = PLAY_L + i * board.slotWidth;
    const cdx = ball.x - dxPos, cdy = ball.y - board.slotTopY;
    const cd = Math.hypot(cdx, cdy), cmin = ball.r + 5;
    if (cd < cmin && cd > 0.0001) {
      const nx = cdx / cd, ny = cdy / cd;
      ball.x += nx * (cmin - cd);
      ball.y += ny * (cmin - cd);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) { ball.vx -= (1 + REST) * vn * nx; ball.vy -= (1 + REST) * vn * ny; }
    }
    if (ball.y > board.slotTopY && Math.abs(ball.x - dxPos) < ball.r) {
      if (ball.x < dxPos) { ball.x = dxPos - ball.r; if (ball.vx > 0) ball.vx = -ball.vx * REST; }
      else { ball.x = dxPos + ball.r; if (ball.vx < 0) ball.vx = -ball.vx * REST; }
    }
  }

  if (ball.x < PLAY_L + ball.r) ball.x = PLAY_L + ball.r;
  if (ball.x > PLAY_R - ball.r) ball.x = PLAY_R - ball.r;

  if (ball.y + ball.r >= board.floorY) {
    ball.y = board.floorY - ball.r;
    return Math.max(0, Math.min(S - 1, Math.floor((ball.x - PLAY_L) / board.slotWidth)));
  }
  return null;
}
