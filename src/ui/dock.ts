import { calm, clamp, damp, lerp } from '../gl/kit'
import { ICONS } from './icons'

/** The navigation bar. Its marker is driven by the scroll itself, so it is always exactly where the picture is. */
export class Dock {
  private bar: HTMLElement
  private strip: HTMLElement
  private marker: HTMLElement
  private links: HTMLAnchorElement[] = []
  private icons: HTMLElement[] = []
  private labels: HTMLElement[] = []
  private words: number[] = []
  private lift: number[] = []
  private pointer = -1
  private grab: { x: number; pos: number; moved: boolean } | null = null
  private pos = -1
  private cell = 44
  private offset = 0
  private step = 0
  constructor(nav: HTMLElement, names: string[], ids: string[], private o: { scrub(pos: number): void; drop(): void; tick(i: number): void }) {
    nav.innerHTML = `<ol class="strip"><li class="marker" aria-hidden="true"></li>${names.map((n, i) => `<li><a href="#${ids[i]}" data-go="${i}" draggable="false">${ICONS[i]}<span>${n}</span></a></li>`).join('')}</ol>`
    this.bar = nav
    this.strip = nav.querySelector('.strip')!
    this.marker = nav.querySelector('.marker')!
    this.links = [...nav.querySelectorAll('a')]
    this.icons = this.links.map((a) => a.querySelector('svg') as unknown as HTMLElement)
    this.labels = this.links.map((a) => a.querySelector('span')!)
    this.lift = names.map(() => 0)
    this.measure()
    addEventListener('resize', () => this.measure())
    nav.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.pointer = e.clientX
      if (this.grab) this.drag(e)
    })
    nav.addEventListener('pointerleave', () => (this.pointer = -1))
    nav.addEventListener('pointerdown', (e) => { if (e.button === 0) this.grab = { x: e.clientX, pos: this.pos, moved: false } })
    const end = () => {
      if (this.grab?.moved) { this.o.drop(); this.bar.classList.remove('held') }
      const g = this.grab
      this.grab = null
      // the click that ends a drag is not a click
      if (g?.moved) nav.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation() }, { capture: true, once: true, signal: AbortSignal.timeout(80) })
    }
    addEventListener('pointerup', end); addEventListener('pointercancel', end)
  }
  measure() {
    this.words = this.labels.map((l) => l.scrollWidth)
    // on tablets the places move a little closer so that all of them fit
    const fit = (innerWidth - 188 - Math.max(...this.words)) / this.links.length
    this.cell = innerWidth < 760 ? 46 : clamp(fit, 37, 44)
    this.strip.style.setProperty('--gap', `${(this.cell - 24) / 2}px`)
    this.pos = -1
  }
  private drag(e: PointerEvent) {
    const g = this.grab!, dx = e.clientX - g.x
    if (!g.moved && Math.abs(dx) < 7) return
    if (!g.moved) { g.moved = true; this.bar.setPointerCapture(e.pointerId); this.bar.classList.add('held') }
    const pos = clamp(g.pos + dx / this.cell, 0, this.links.length - 1)
    if (Math.round(pos) !== this.step) this.o.tick((this.step = Math.round(pos)))
    this.o.scrub(pos)
  }
  current(i: number) { this.links.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'))) }

  /** `pos` is the chapter with its fraction: 2.4 is 40% of the way from the third to the fourth. */
  draw(pos: number, dt: number) {
    const box = this.pointer >= 0 && !this.grab && !calm ? this.bar.getBoundingClientRect() : null
    let still = Math.abs(pos - this.pos) < 0.0004
    const n = this.links.length, C = this.cell
    const widths = this.links.map((_, i) => {
      const k = clamp(1 - Math.abs(pos - i), 0, 1), o = k * k * (3 - 2 * k)
      return C + o * (this.words[i] + 12)
    })
    const xs: number[] = []
    let x = 0
    for (const w of widths) { xs.push(x); x += w }
    for (let i = 0; i < n; i++) {
      const c = box ? box.left + 6 + this.offset + xs[i] + widths[i] / 2 : 0
      const want = box ? Math.pow(clamp(1 - Math.abs(this.pointer - c) / 92, 0, 1), 1.6) : 0
      const l = damp(this.lift[i], want, 16, dt)
      if (Math.abs(l - this.lift[i]) > 0.0008) still = false
      this.lift[i] = l
    }
    if (still) return
    this.pos = pos
    const i = Math.floor(pos), f = pos - i, j = Math.min(n - 1, i + 1), e = f * f * (3 - 2 * f)
    // the marker stretches over both places while you pass between them
    const left = lerp(xs[i], xs[j], Math.pow(e, 1.5)), right = lerp(xs[i] + widths[i], xs[j] + widths[j], Math.pow(e, 0.66))
    this.marker.style.width = `${right - left}px`
    this.marker.style.transform = `translateX(${left}px)`
    this.links.forEach((a, m) => {
      const k = clamp(1 - Math.abs(pos - m), 0, 1), o = k * k * (3 - 2 * k), li = a.parentElement!
      li.style.transform = `translateX(${xs[m]}px)`
      a.style.width = `${widths[m]}px`
      a.style.setProperty('--on', o.toFixed(3))
      const s = this.lift[m] * (1 - o)
      this.icons[m].style.transform = `translateY(${-5 * s}px) scale(${1 + 0.42 * s})`
    })
    const room = Math.min(x, innerWidth - 2 * 12 - (innerWidth < 760 ? 124 : 152))
    this.bar.style.width = `${room + 12}px`
    this.offset = x > room ? clamp(room / 2 - (left + right) / 2, room - x, 0) : 0
    this.strip.style.transform = `translateX(${this.offset}px)`
  }
}
