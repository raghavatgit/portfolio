/** Test helper, loaded only by the dev server: jump to a chapter and run frames by hand. */
import type { Stage } from './gl/stage'
import type { Scroller } from './ui/scroll'
export function dev(s: Stage, sc: Scroller, frame: (dt: number) => void) {
  // ?still turns off CSS transitions, for screenshots
  if (location.search.includes('still')) document.head.insertAdjacentHTML('beforeend', '<style>*,*::before,*::after{transition:none!important;animation:none!important}</style>')
  Object.assign(window, {
    stage: s, scroller: sc, frame,
    go(i: number, h = 0.3, n = 120, x = 0.5, y0 = 0.5) {
      // h above 1 goes into the way to the next place: 1.5 is halfway through it
      const y = h <= 1 ? s.stop(i, h) : s.stop(i, 1) + (s.stop(i + 1) - s.stop(i, 1)) * (h - 1)
      sc.jump(y)
      Object.assign(s.pointer, { seen: true, x, y: y0 })
      sc.held = true
      const S = s as unknown as { ready: boolean[]; wipe: { q: number }; held: boolean }
      if (S.ready[i]) { frame(1 / 60); S.wipe.q = 1 }
      for (let k = 0; k < n; k++) frame(1 / 60)
      return [s.at, +s.mix.toFixed(2)]
    },
    /** Reads the drawn picture behind each line of text and lists anything under the AA limit. */
    contrast(i: number) {
      const g = window as unknown as { go(i: number, h: number, n: number): void }
      g.go(i, 0.3, 90)
      const c = document.createElement('canvas'), w = (c.width = innerWidth), h = (c.height = innerHeight)
      const x = c.getContext('2d', { willReadFrequently: true })!
      frame(1 / 60); x.drawImage(s.canvas, 0, 0, w, h)
      const L = (r: number, g: number, b: number) => { const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const bad: string[] = [], ch = document.querySelectorAll<HTMLElement>('.ch')[i], box = ch.querySelector('.in')!.getBoundingClientRect()
      const A = parseFloat(getComputedStyle(ch).getPropertyValue('--shade')) / 100 || 0, on = ch.dataset.ink === 'ink' ? [246, 244, 238] : [12, 14, 17]
      const small = matchMedia('(max-aspect-ratio:1/1),(max-width:900px) and (max-aspect-ratio:13/10)').matches && !/top|mid/.test(ch.dataset.side!), lo = parseFloat(getComputedStyle(ch).getPropertyValue('--low') || '46') / 100
      const q = getComputedStyle(ch.querySelector('.in')!, '::before'), sh = { x: parseFloat(q.left), y: parseFloat(q.top), w: parseFloat(q.width), h: parseFloat(q.height) }
      const veil = (px: number, py: number) => { if (small) return lo * Math.min(1, Math.max(0, (py - box.top + 80) / 112)); const r = Math.hypot((px - box.left - sh.x - sh.w / 2) / (sh.w / 2), (py - box.top - sh.y - sh.h / 2) / (sh.h / 2)); return A * Math.min(1, Math.max(0, (1 - r) / 0.42)) }
      document.querySelectorAll('.ch')[i].querySelectorAll<HTMLElement>('h1,h2,.in>p:not(.links),.in label').forEach((el) => {
        if (!el.textContent?.trim()) return
        const range = document.createRange(); range.selectNodeContents(el)
        const m = getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number), t = L(m[0], m[1], m[2]), all: number[] = []
        const big = parseFloat(getComputedStyle(el).fontSize) >= 24
        for (const r of range.getClientRects()) {
          if (r.width < 4 || r.bottom < 0 || r.top > h) continue
          const d = x.getImageData(Math.max(0, r.left), Math.max(0, r.top), Math.max(1, r.width), Math.max(1, r.height)).data
          for (let k = 0; k < d.length; k += 28) { const at = k / 4, W = Math.floor(Math.max(1, r.width)), v = veil(r.left + (at % W), r.top + at / W), m = (n: number) => d[k + n] * (1 - v) + on[n] * v, b = L(m(0), m(1), m(2)); all.push((Math.max(b, t) + 0.05) / (Math.min(b, t) + 0.05)) }
        }
        all.sort((a, b) => a - b)
        const low = all[Math.floor(all.length * 0.03)]
        if (low < (big ? 3 : 4.5)) bad.push(`${el.className || el.tagName} ${low.toFixed(1)} "${el.textContent.trim().slice(0, 24)}"`)
      })
      return bad
    },
  })
}
