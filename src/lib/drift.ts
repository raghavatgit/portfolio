export interface Point { x: number; y: number }

const STOPS: Point[] = [
  { x: 40, y: 230 }, { x: 40, y: 120 }, { x: 150, y: 120 }, { x: 150, y: 50 },
  { x: 290, y: 50 }, { x: 290, y: 160 }, { x: 390, y: 160 },
]
const SPEED = 45 // px per second
const DT = 0.1
const PAUSE = 0.6 // seconds standing still at each corner
/** A constant sensor error, in px per second squared. */
const BIAS: Point = { x: -0.42, y: 0.66 }
export const PX_PER_METRE = 4

export interface Walk { truth: Point[]; guess: Point[]; stops: Point[]; missMetres: number }

/** Adds sensor error up twice, as real step tracking does. Standing still proves the
 *  speed is zero, so with `reset` on, the speed error is cleared at each stop. */
export function walk(reset: boolean): Walk {
  const truth: Point[] = []
  const guess: Point[] = []
  const v = { x: 0, y: 0 }
  const e = { x: 0, y: 0 }
  const step = (p: Point) => {
    v.x += BIAS.x * DT
    v.y += BIAS.y * DT
    e.x += v.x * DT
    e.y += v.y * DT
    truth.push(p)
    guess.push({ x: p.x + e.x, y: p.y + e.y })
  }
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [a, b] = [STOPS[i], STOPS[i + 1]]
    const n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / SPEED / DT)
    for (let s = 0; s < n; s++) step({ x: a.x + ((b.x - a.x) * s) / n, y: a.y + ((b.y - a.y) * s) / n })
    if (reset) v.x = v.y = 0
    else for (let s = 0; s < PAUSE / DT; s++) step(b)
    if (reset) for (let s = 0; s < PAUSE / DT; s++) { truth.push(b); guess.push({ x: b.x + e.x, y: b.y + e.y }) }
  }
  return { truth, guess, stops: STOPS, missMetres: Math.hypot(e.x, e.y) / PX_PER_METRE }
}
