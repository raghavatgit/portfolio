import { calm, clamp } from '../gl/kit'

/** A piece of glass for the stage to draw: its box, corner (`r` long, `n` its curve: 2 is a plain arc), how much of it is there, and the last wave through it. */
export interface Pane { x: number; y: number; w: number; h: number; r: number; n: number; k: number; wx: number; wy: number; age: number }

const GLASS = '.btn,.round,.logo,.places,.badge'
/** The corners in style.css: superellipse(1.7) is the curve |x|^n + |y|^n = 1 with n = 2^1.7. */
const CURVE = CSS.supports('corner-shape', 'superellipse(1.7)') ? 2 ** 1.7 : 2
/** Seconds a wave takes to cross a button and die out. */
const WAVE = 0.9

/** One button's body. It swells under the finger, leans after it, and rings a little when let go. */
interface Body { el: HTMLElement; v: number[]; s: number[]; to: number[]; wx: number; wy: number; hit: number; down?: { x: number; y: number } }

/** The buttons are drops of glass. The stage bends its picture through them (`panes`); this moves them, in every mode. */
export class Glass {
  private bodies = new Map<HTMLElement, Body>()
  private live = new Set<Body>()
  private held?: Body
  private over?: Body
  private last = 0
  private fixed: HTMLElement[]
  private byPlace: HTMLElement[][]
  constructor(places: HTMLElement[]) {
    this.byPlace = places.map((p) => [...p.querySelectorAll<HTMLElement>(GLASS)])
    this.fixed = [...document.querySelectorAll<HTMLElement>(GLASS)].filter((e) => !e.closest('.ch'))
    addEventListener('pointermove', (e) => this.move(e), { passive: true })
    addEventListener('pointerdown', (e) => { if (e.button === 0) this.press(e.target as Element, e.clientX, e.clientY) }, { passive: true })
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => this.release())
    document.addEventListener('pointerleave', () => this.leave())
    // a link would start a drag of its own and take the finger away from the glass
    addEventListener('dragstart', (e) => { if ((e.target as Element).closest?.(GLASS)) e.preventDefault() })
    // Enter and Space press a button too, in its middle
    addEventListener('click', (e) => {
      if (e.detail) return
      const el = (e.target as Element).closest<HTMLElement>(GLASS)
      if (!el) return
      const r = el.getBoundingClientRect()
      this.press(el, r.left + r.width / 2, r.top + r.height / 2); setTimeout(() => this.release(), 110)
    }, { capture: true })
  }
  private body(t: Element | null) {
    const el = t?.closest?.<HTMLElement>(GLASS)
    if (!el) return
    let b = this.bodies.get(el)
    if (!b) this.bodies.set(el, (b = { el, v: [0, 0, 0, 0], s: [0, 0, 0, 0], to: [0, 0, 0, 0], wx: 0, wy: 0, hit: -9 }))
    return b
  }
  private light(b: Body, x: number, y: number) {
    const r = b.el.getBoundingClientRect(), st = b.el.style
    st.setProperty('--gx', `${(x - r.left).toFixed(1)}px`); st.setProperty('--gy', `${(y - r.top).toFixed(1)}px`)
    return [clamp((x - r.left) / r.width - 0.5, -0.5, 0.5), clamp((y - r.top) / r.height - 0.5, -0.5, 0.5)]
  }
  private move(e: PointerEvent) {
    if (this.held) return this.pull(this.held, e.clientX, e.clientY)
    if (e.pointerType !== 'mouse') return
    const b = this.body(e.target as Element)
    if (b !== this.over) this.leave()
    if (!b) return
    this.over = b
    const [x, y] = this.light(b, e.clientX, e.clientY)
    // the long bar moves under its own marker, not under the pointer
    if (!b.el.matches('.places')) b.to = [0, 0, x * 5, y * 4]
    this.go(b)
  }
  private leave() { if (this.over) { this.over.to = [0, 0, 0, 0]; this.go(this.over); this.over = undefined } }
  private press(t: Element, x: number, y: number) {
    const b = this.body(t)
    if (!b) return
    const r = b.el.getBoundingClientRect()
    this.light(b, x, y)
    b.wx = x - r.left; b.wy = y - r.top; b.hit = performance.now(); b.down = { x, y }
    b.el.classList.add('pressed')
    this.held = b
    // the same few pixels for a small button and a long one, or the long one would seem to jump
    b.to = [Math.min(0.09, 5 / r.height), 0, 0, 0]
    b.v[1] += 1.1
    this.go(b)
  }
  private pull(b: Body, x: number, y: number) {
    this.light(b, x, y)
    if (b.el.matches('.places')) return
    const dx = x - b.down!.x, dy = y - b.down!.y, far = Math.hypot(dx, dy), soft = far / (1 + far / 70), k = far ? soft / far : 0
    b.to[1] = clamp((Math.abs(dx) - Math.abs(dy)) * k * 0.0022, -0.1, 0.1)
    b.to[2] = dx * k * 0.22; b.to[3] = dy * k * 0.22
    this.go(b)
  }
  private release() {
    const b = this.held
    if (!b) return
    this.held = undefined
    b.el.classList.remove('pressed')
    b.to = [0, 0, 0, 0]; b.v[1] -= 0.9
    this.go(b)
  }
  private go(b: Body) {
    if (calm) return
    const asleep = !this.live.size
    this.live.add(b)
    if (asleep) { this.last = performance.now(); requestAnimationFrame(this.swing) }
  }
  private swing = (now: number) => {
    let dt = Math.min(0.05, Math.max(0, now - this.last) / 1000)
    this.last = now
    for (; dt > 0; dt -= 1 / 240) for (const b of this.live) for (let i = 0; i < 4; i++) {
      const h = Math.min(dt, 1 / 240)
      b.v[i] += ((b.to[i] - b.s[i]) * (i === 1 ? 520 : 340) - b.v[i] * (i === 1 ? 15 : 21)) * h
      b.s[i] += b.v[i] * h
    }
    for (const b of this.live) {
      const [s, w, x, y] = b.s, st = b.el.style
      if (b.s.every((n, i) => Math.abs(n - b.to[i]) < (i < 2 ? 4e-4 : 0.03) && Math.abs(b.v[i]) < (i < 2 ? 0.004 : 0.3))) {
        this.live.delete(b)
        b.s = [...b.to]; b.v = [0, 0, 0, 0]
        if (b.to.every((n) => !n)) { st.scale = st.translate = ''; continue }
      }
      // what it gains in width it loses in height: a drop keeps its volume
      const wide = b.el.offsetWidth / b.el.offsetHeight > 6 ? 0.25 : 1
      st.scale = `${(1 + (s + w) * wide).toFixed(4)} ${(1 + s - w).toFixed(4)}`
      st.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`
    }
    if (this.live.size) requestAnimationFrame(this.swing)
  }

  /** Every piece of glass on screen now, for the place `at` and the one after it. */
  panes(at: number, height: number): Pane[] {
    const out: Pane[] = [], now = performance.now()
    for (const el of [...this.fixed, ...this.byPlace[at], ...this.byPlace[at + 1] ?? []]) {
      if (!el.checkVisibility({ visibilityProperty: true })) continue
      const css = getComputedStyle(el), own = +css.opacity, up = el.parentElement!.matches('.links') ? +getComputedStyle(el.parentElement!).opacity : 1, k = own * up
      if (k < 0.02) continue
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > height || !r.width) continue
      const round = el.matches('.badge'), half = Math.min(r.width, r.height) / 2
      const b = this.bodies.get(el), age = b && !calm ? (now - b.hit) / 1000 : 9
      out.push({ x: r.left, y: r.top, w: r.width, h: r.height, r: round ? half : Math.min(half, parseFloat(css.borderTopLeftRadius) * r.height / el.offsetHeight), n: round ? 2 : CURVE, k, wx: r.left + (b?.wx ?? 0), wy: r.top + (b?.wy ?? 0), age: age < WAVE ? age / WAVE : 1 })
    }
    return out
  }
}
