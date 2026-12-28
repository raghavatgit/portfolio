import { calm, clamp } from '../gl/kit'

/** Smooths the wheel, finishes moves that stop between two places, and travels to a place on request.
 *  The page keeps its real scroll position, so find, links, touch and the keyboard still work. */
export class Scroller {
  /** Where the picture is drawn. Follows the page closely. */
  y = scrollY
  dir = 1
  private v = 0
  private to: number | null = null
  private pull = 90
  private quiet = 0
  private last = scrollY
  private ride: { a: number; b: number; q: number; time: number } | null = null
  held = false
  constructor(private o: { settle(y: number, dir: number): number | null; blocked(): boolean }) {
    addEventListener('wheel', (e) => {
      if (calm || e.ctrlKey || o.blocked()) return
      e.preventDefault()
      const d = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY
      if (!d) return
      this.ride = null
      const from = this.to !== null && Math.sign(d) === Math.sign(this.to - scrollY) ? this.to : scrollY
      this.pull = 90
      this.to = this.fit(from + clamp(d, -260, 260))
      this.dir = Math.sign(d); this.quiet = 0
    }, { passive: false })
    addEventListener('touchstart', () => { this.held = true; this.stop() }, { passive: true })
    const up = () => { this.held = false; this.quiet = 0 }
    addEventListener('touchend', up, { passive: true }); addEventListener('touchcancel', up, { passive: true })
  }
  private fit(y: number) { return clamp(y, 0, document.documentElement.scrollHeight - innerHeight) }
  stop() { this.to = null; this.ride = null; this.v = 0 }
  /** Eased travel over a fixed time: used to pass through one way in at an even pace. */
  travel(y: number, time = 1.5) {
    y = this.fit(y)
    if (calm) { this.jump(y); return }
    this.to = null
    this.dir = Math.sign(y - scrollY) || 1
    this.ride = { a: scrollY, b: y, q: 0, time }
  }
  /** Follows a finger or pointer directly. */
  scrub(y: number) { this.ride = null; this.pull = 260; this.to = this.fit(y); this.dir = Math.sign(this.to - scrollY) || this.dir; this.quiet = 0 }
  jump(y: number) { this.stop(); y = this.fit(y); scrollTo({ top: y, behavior: 'instant' }); this.y = this.last = scrollY }
  get moving() { return !!this.ride || this.to !== null }

  step(dt: number) {
    dt = Math.min(dt, 1 / 24)
    let y = scrollY
    if (this.ride) {
      const r = this.ride
      r.q = Math.min(1, r.q + dt / r.time)
      const q = r.q, e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2
      y = r.a + (r.b - r.a) * e
      if (q >= 1) this.ride = null
      this.y = y
      scrollTo({ top: y, behavior: 'instant' })
    } else if (this.to !== null) {
      // a critically damped spring: quick to start, no overshoot
      const w = Math.sqrt(this.pull) * 1.25, x = this.y - this.to, k = (this.v + w * x) * dt, ex = Math.exp(-w * dt)
      this.v = (this.v - w * k) * ex
      this.y = this.to + (x + k) * ex
      if (Math.abs(this.y - this.to) < 0.4 && Math.abs(this.v) < 6) { this.y = this.to; this.v = 0; this.to = null }
      scrollTo({ top: this.y, behavior: 'instant' })
    } else {
      if (Math.abs(y - this.last) > 0.5) { this.dir = Math.sign(y - this.last); this.quiet = 0 }
      this.y += (y - this.y) * (calm ? 1 : 1 - Math.exp(-22 * dt))
      if (Math.abs(this.y - y) < 0.3) this.y = y
      this.v = 0
    }
    this.last = scrollY
    this.quiet += dt
    if (this.quiet > 0.16 && !this.held && !this.moving && !this.o.blocked()) {
      const s = this.o.settle(scrollY, this.dir)
      if (s !== null) this.travel(s, 0.35 + 0.75 * Math.min(1, Math.abs(s - scrollY) / innerHeight))
      else this.quiet = -0.1
    }
  }
}
