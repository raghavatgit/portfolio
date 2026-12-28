// The logo keeps the time of the place you are in: a sun travels behind the R, and at night it is a moon.
// One entry a place: where it stands on its way across (0 rises, 1 sets), and whether it is night.
const SKY: [number, number][] = [[0.08, 0], [0.22, 0], [0.5, 0], [0.94, 0], [0.7, 0], [0.8, 0], [0.55, 0], [0.92, 0], [0.18, 1], [0.27, 1], [0.92, 1], [0.2, 1], [0.93, 1]]

export class Mark {
  private orb: SVGElement
  private shade: SVGElement
  private last = -1
  constructor(private svg: SVGElement) {
    this.orb = svg.querySelector('.orb')!
    this.shade = svg.querySelector('.shade')!
  }
  draw(pos: number) {
    if (pos === this.last) return
    this.last = pos
    const i = Math.min(SKY.length - 1, Math.floor(pos)), f = Math.min(1, Math.max(0, (pos - i - 0.25) / 0.5)), e = f * f * (3 - 2 * f)
    const a = SKY[i], b = SKY[i + 1] ?? a, t = a[0] + (b[0] - a[0]) * e, n = a[1] + (b[1] - a[1]) * e, r = Math.PI * (1 - t)
    this.orb.setAttribute('transform', `translate(${(380 + 330 * Math.cos(r)).toFixed(1)} ${(-250 - 370 * Math.sin(r)).toFixed(1)})`)
    this.shade.setAttribute('transform', `translate(${((430 - 320 * n) * (1 - 2 * t)).toFixed(1)} ${(-430 + 370 * n).toFixed(1)})`)
    this.svg.style.setProperty('--n', n.toFixed(3))
  }
}
