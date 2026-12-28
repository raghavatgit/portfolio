/** Splits running text so that it can rise line by line. The full sentence stays in the page for screen readers. */
export function rows() {
  const ps = [...document.querySelectorAll<HTMLElement>('.in > :is(.lead, .hint)')].filter((p) => !p.children.length)
  for (const p of ps) {
    const t = p.textContent!
    p.innerHTML = `<span class="sr">${t}</span><span aria-hidden="true">${t.split(' ').map((w) => `<span class="r"><i>${w}</i></span>`).join(' ')}</span>`
  }
  const measure = () => {
    const all = ps.map((p) => [...p.querySelectorAll<HTMLElement>('.r')].map((w) => [w, w.offsetTop] as const))
    for (const p of all) { let n = -1, y = NaN; for (const [w, top] of p) { if (top !== y) { n++; y = top } w.style.setProperty('--l', String(n)) } }
  }
  document.fonts.ready.then(measure)
  addEventListener('resize', measure)
}

/** The title of the place you are in, pinned beside the logo. It rolls over with the scroll itself. */
export class Here {
  private strip: HTMLElement
  private wide: number[] = []
  private last = -1
  constructor(private box: HTMLElement, names: string[]) {
    this.strip = box.firstElementChild as HTMLElement
    this.strip.innerHTML = names.map((n, i) => `<b>${i ? n : ''}</b>`).join('')
    const measure = () => { this.wide = [...this.strip.children].map((c, i) => (i ? (c as HTMLElement).offsetWidth : 0)); this.last = -1 }
    measure(); document.fonts.ready.then(measure); addEventListener('resize', measure)
  }
  draw(pos: number) {
    if (pos === this.last) return
    this.last = pos
    const i = Math.floor(pos), f = pos - i, q = Math.min(1, Math.max(0, (f - 0.3) / 0.4)), e = q * q * (3 - 2 * q)
    this.box.style.width = `${(this.wide[i] + ((this.wide[i + 1] ?? this.wide[i]) - this.wide[i]) * e).toFixed(1)}px`
    this.strip.style.transform = `translateY(${(-(i + e) * 100 / this.wide.length).toFixed(3)}%)`
  }
}
