import { calm, clamp, damp } from '../gl/kit'
import { Route } from './route'

const files = import.meta.glob<string>('../media/view-*.webp', { eager: true, query: '?url', import: 'default' })

/** The same thirteen places as finished pictures, for machines that can't hold the 3D. Stands in for the stage. */
export class Album {
  at = 0; hold = 0; mix = 0; y = 0; waited = 0; idle = false
  m = { x: 0, y: 0 }
  pointer = { x: 0.5, y: 0.5, seen: false, down: false }
  onChapter?: (i: number) => void
  private route: Route
  private pics: HTMLImageElement[]
  private preview = -1
  private shown = -1
  private cutting = { from: -1, q: 1, time: 1 }
  private tall = false

  constructor(private box: HTMLElement, private els: HTMLElement[]) {
    this.route = new Route(els, box)
    this.pics = els.map((e) => {
      const i = new Image()
      i.alt = ''; i.decoding = 'async'; i.dataset.side = e.dataset.side
      box.append(i)
      return i
    })
    this.tall = this.aspect < 1
    addEventListener('resize', () => {
      this.measure()
      if (this.tall !== (this.tall = this.aspect < 1)) this.pics.forEach((p, i) => { if (p.src) this.load(i) })
    })
    this.measure()
  }
  set look(n: number) { this.box.dataset.look = String(n) }
  get aspect() { return innerWidth / this.height }
  get height() { return this.route.height }
  measure() { this.route.measure() }
  stop(i: number, h = 0) { return this.route.stop(i, h) }
  where(y: number) { return this.route.where(y) }

  private load(i: number) {
    const p = this.pics[i]
    if (p) p.src = files[`../media/view-${this.els[i].id}${this.tall ? '-tall' : ''}.webp`]
    return p
  }
  async prepare(i: number) { await this.load(i).decode().catch(() => {}) }
  private get now() { return this.preview >= 0 ? this.preview : this.mix < 0.5 ? this.at : this.at + 1 }
  cut(_way: string, change: () => void, time = 1.1) {
    this.cutting = { from: this.now, q: 0, time: calm ? 0.2 : Math.min(time, 0.7) }
    change()
  }
  peek(i: number) { this.preview = i }
  press() {}
  key() {}

  step(raw: number) {
    const dt = Math.min(raw, 1 / 24), p = this.pointer, w = this.where(this.y), c = this.cutting
    this.at = w.i; this.hold = w.hold; this.mix = w.mix
    this.m.x = damp(this.m.x, p.seen ? p.x * 2 - 1 : 0, 4, dt); this.m.y = damp(this.m.y, p.seen ? 1 - p.y * 2 : 0, 4, dt)
    const look = this.now
    for (const i of [look, look + 1, look - 1]) if (this.pics[i] && !this.pics[i].src) this.load(i)
    // the picture you are leaving stays until the next one has arrived
    if (this.pics[look].complete) c.q = Math.min(1, c.q + dt / c.time)
    if (look !== this.shown) { this.shown = look; this.onChapter?.(look) }
    const base = this.preview >= 0 ? this.preview : this.at, over = this.preview < 0 && this.mix > 0.0005 ? base + 1 : -1
    const ease = (q: number) => q * q * (3 - 2 * q)
    this.pics.forEach((img, i) => {
      let o = i === base ? 1 : i === over ? ease(clamp((this.mix - 0.15) / 0.7, 0, 1)) : 0, z = i === over ? 1 : 0
      if (c.q < 1 && i === c.from && c.from !== look) { o = 1 - ease(c.q); z = 2 }
      const s = img.style, on = o > 0.002
      const put = (k: 'visibility' | 'opacity' | 'zIndex' | 'transform', v: string) => { if (s[k] !== v) s[k] = v }
      put('visibility', on ? 'visible' : 'hidden')
      if (!on) return
      const far = i === over ? this.mix - 1 : i === this.at && this.preview < 0 ? this.mix : 0
      put('opacity', o.toFixed(3)); put('zIndex', String(z))
      put('transform', calm ? 'none' : `translate3d(${(-this.m.x * 0.6).toFixed(2)}%,${(this.m.y * 0.5 - far * 1.2).toFixed(2)}%,0) scale(${(1.035 + 0.02 * (i === this.at ? this.hold : 0)).toFixed(4)})`)
    })
  }
}
