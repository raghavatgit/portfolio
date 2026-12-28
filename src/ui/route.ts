import { clamp } from '../gl/kit'

/** The road through the places: which one a scroll position belongs to, and where each begins. */
export class Route {
  private tops: { top: number; hold: number }[] = []
  constructor(private els: HTMLElement[], private box: HTMLElement) {}
  get height() { return this.box.clientHeight || innerHeight }
  measure() {
    this.tops = this.els.map((e) => ({ top: e.offsetTop, hold: Math.max(1, e.offsetHeight - this.height) }))
  }
  /** Scroll position of a place, `h` of the way through its stay. */
  stop(i: number, h = 0) { const c = this.tops[i]; return c.top + c.hold * h }
  /** Place and fraction for any scroll position: 2.4 is 40% of the way from the third to the fourth. */
  where(y: number) {
    let i = 0
    while (i < this.tops.length - 1 && y >= this.tops[i + 1].top - 0.5) i++
    const s = y - this.tops[i].top, { hold } = this.tops[i]
    const gap = i < this.tops.length - 1 ? this.tops[i + 1].top - this.tops[i].top - hold : 1
    return { i, hold: clamp(s / hold, 0, 1), mix: i < this.tops.length - 1 ? clamp((s - hold) / gap, 0, 1) : 0 }
  }
}
