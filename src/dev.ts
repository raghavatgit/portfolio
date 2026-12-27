/** Test helper, loaded only by the dev server: jump to a chapter and run frames by hand. */
import type { Stage } from './gl/stage'
export function dev(s: Stage) {
  Object.assign(window, {
    stage: s,
    go(i: number, h = 0.3, n = 120, x = 0.5, y = 0.5) {
      const e = document.querySelectorAll<HTMLElement>('.ch')[i]
      scrollTo({ top: e.offsetTop + (e.offsetHeight - innerHeight) * h, behavior: 'instant' })
      Object.assign(s.pointer, { seen: true, x, y })
      for (let k = 0; k < n; k++) s.step(1 / 60)
      return [s.at, +s.mix.toFixed(2)]
    },
    /** Reads the drawn picture behind each line of text and lists anything under the AA limit. */
    contrast(i: number) {
      const g = window as unknown as { go(i: number, h: number, n: number): void }
      g.go(i, 0.3, 90)
      const c = document.createElement('canvas'), w = (c.width = innerWidth), h = (c.height = innerHeight)
      const x = c.getContext('2d', { willReadFrequently: true })!
      s.step(1 / 60); x.drawImage(s.canvas, 0, 0, w, h)
      const L = (r: number, g: number, b: number) => { const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const bad: string[] = []
      document.querySelectorAll('.ch')[i].querySelectorAll<HTMLElement>('h2,.in>p,.in label,.links a.quiet,.links .quiet').forEach((el) => {
        if (!el.textContent?.trim()) return
        const range = document.createRange(); range.selectNodeContents(el)
        const m = getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number), t = L(m[0], m[1], m[2]), all: number[] = []
        const big = parseFloat(getComputedStyle(el).fontSize) >= 24
        for (const r of range.getClientRects()) {
          if (r.width < 4 || r.bottom < 0 || r.top > h) continue
          const d = x.getImageData(Math.max(0, r.left), Math.max(0, r.top), Math.max(1, r.width), Math.max(1, r.height)).data
          for (let k = 0; k < d.length; k += 28) { const b = L(d[k], d[k + 1], d[k + 2]); all.push((Math.max(b, t) + 0.05) / (Math.min(b, t) + 0.05)) }
        }
        all.sort((a, b) => a - b)
        const low = all[Math.floor(all.length * 0.03)]
        if (low < (big ? 3 : 4.5)) bad.push(`${el.className || el.tagName} ${low.toFixed(1)} "${el.textContent.trim().slice(0, 24)}"`)
      })
      return bad
    },
  })
}
