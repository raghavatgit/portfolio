import { emit } from './bus'
import { calm, clamp, view, type Role } from './gl/kit'
import { Stage } from './gl/stage'
import { SETS } from './sets'
import { drop, haptic, setSound, soundOn } from './ui/sound'
import { INK, PAPER, THEMES, inkOn } from './ui/themes'

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const all = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)]
const root = document.documentElement
const els = all<HTMLElement>('.ch')
let theme = THEMES.find((t) => t.id === root.dataset.theme) ?? THEMES[0]

function paint() {
  root.dataset.theme = theme.id
  for (const k of ['a', 'b', 'c', 'd', 'pop'] as Role[]) root.style.setProperty(`--${k}`, theme[k])
  for (const el of els) {
    const g = theme[el.dataset.ground as Role], auto = inkOn(g)
    const ink = el.dataset.ink === 'paper' ? PAPER : auto
    const wet = el.dataset.ink === 'paper'
    const fill = wet || el.dataset.ground === 'c' || el.dataset.ground === 'd' ? theme.pop : ink === INK ? PAPER : INK
    el.style.setProperty('--ground', ink === INK ? PAPER : INK)
    el.style.setProperty('--auto', auto)
    el.style.setProperty('--bg', g)
    el.style.setProperty('--ink', ink)
    el.style.setProperty('--fill', fill)
    el.style.setProperty('--onfill', inkOn(fill))
  }
  $('#theme span').textContent = theme.name
  $('#theme').setAttribute('aria-label', `Theme: ${theme.name}. Change theme`)
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', theme.a)
}
paint()

// liquid buttons remember where the pointer came in
for (const b of all('.btn, .drop')) {
  const at = (e: PointerEvent) => {
    const r = b.getBoundingClientRect()
    b.style.setProperty('--x', `${e.clientX - r.left}px`)
    b.style.setProperty('--y', `${e.clientY - r.top}px`)
  }
  b.addEventListener('pointerenter', at)
  b.addEventListener('pointerleave', at)
}

// chapter rail
const rail = $('.rail')
const names = els.map((e) => e.dataset.name!)
rail.innerHTML = `<div class="goo" aria-hidden="true"><s></s><s></s></div>${names.map((_, i) => `<b aria-hidden="true" style="top:calc(var(--pad) + ${i + 0.5} * var(--row))"></b>`).join('')}` +
  names.map((n, i) => `<a href="#${els[i].id}" data-go="${i}" aria-label="${n}"><span>${n}</span></a>`).join('')
const sizeRail = () => {
  rail.style.setProperty('--row', `${(rail.querySelector('a') as HTMLElement).offsetHeight}px`)
  rail.style.setProperty('--pad', getComputedStyle(rail).paddingTop)
}
sizeRail()
addEventListener('resize', sizeRail)
function mark(i: number) {
  rail.querySelectorAll('a').forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
  rail.querySelectorAll<HTMLElement>('s').forEach((s) => (s.style.top = `calc(var(--pad) + ${i + 0.5} * var(--row))`))
}
mark(0)

// index
const dlg = $<HTMLDialogElement>('#index')
$('#index ol').innerHTML = names.map((n, i) => (i ? `<li><a href="#${els[i].id}" data-go="${i}">${i === names.length - 2 ? 'My desk' : n}</a></li>` : '')).join('')

let stage: Stage | undefined
try {
  if (import.meta.env.DEV && location.search.includes('nogl')) throw new Error('asked for the plain page')
  stage = new Stage($<HTMLCanvasElement>('#stage'), els.map((el, i) => ({ el, ground: el.dataset.ground as Role, make: SETS[i] })))
  stage.theme = theme
} catch (e) {
  console.warn('3D is not available here, showing the plain page.', e)
  root.classList.add('no-gl')
  $('#index-open').addEventListener('click', () => dlg.showModal())
  $('[data-close]').addEventListener('click', () => dlg.close())
}

const go = (i: number, x: number, y: number) => {
  const jump = () => scrollTo({ top: els[i].offsetTop, behavior: 'instant' })
  history.replaceState(null, '', i ? `#${els[i].id}` : location.pathname)
  if (!stage) return jump()
  root.classList.add('jumping')
  stage.liquidTo(x, y, () => { view.list = false; stage!.peek(-1); jump() })
  setTimeout(() => root.classList.remove('jumping'), calm ? 0 : 420)
}

document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement
  const link = el.closest<HTMLElement>('[data-go]')
  if (link && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
    e.preventDefault()
    const r = link.getBoundingClientRect()
    if (dlg.open) dlg.close('go')
    drop(1.1); haptic()
    go(+link.dataset.go!, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2)
    return
  }
  const act = el.closest<HTMLElement>('[data-act]')
  if (act) { drop(0.9); haptic(); emit(act.dataset.act!, act) }
  const city = el.closest<HTMLElement>('[data-city]')
  if (city) {
    drop(0.8 + +city.dataset.city! * 0.12); haptic()
    all('[data-city]').forEach((b) => b.setAttribute('aria-pressed', String(b === city)))
    emit('city', +city.dataset.city!)
  }
  const copy = el.closest<HTMLElement>('[data-copy]')
  if (copy) {
    const s = copy.querySelector('span')!, was = (copy.dataset.was ??= s.textContent!)
    navigator.clipboard.writeText(copy.dataset.copy!).then(() => (s.textContent = 'Copied'), () => (s.textContent = copy.dataset.copy!))
    drop(1.3); haptic()
    setTimeout(() => (s.textContent = was), 2200)
  }
})

const water = $<HTMLInputElement>('#water')
const pour = () => { water.style.setProperty('--v', `${water.value}%`); emit('water', +water.value / 100) }
water.addEventListener('input', pour)
queueMicrotask(pour)

const sounds = all('.sound')
for (const b of sounds) b.addEventListener('click', () => {
  setSound(!soundOn())
  for (const s of sounds) {
    s.setAttribute('aria-pressed', String(soundOn()))
    s.querySelector('span')!.textContent = soundOn() ? 'Sound on' : 'Sound off'
  }
})

if (stage) {
  const st = stage
  let shown = 0
  st.onChapter = (i) => {
    emit('chapter', i)
    if (!dlg.open) mark(i)
    if (i !== shown && !dlg.open) drop(0.7 + i * 0.05, 0.05)
    shown = i
  }
  $('#theme').addEventListener('click', (e) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    st.liquidTo(r.left + r.width / 2, r.top + r.height / 2, () => {
      theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
      st.theme = theme
      paint()
      try { localStorage.setItem('showcase-theme', theme.id) } catch { /* private mode */ }
    })
    drop(1.4); haptic()
  })

  const ink = (i: number) => {
    dlg.style.setProperty('--ink', els[i].style.getPropertyValue('--ink'))
    dlg.style.setProperty('--under', theme[els[i].dataset.ground as Role])
  }
  $('#index-open').addEventListener('click', () => {
    const i = shown
    ink(i); dlg.returnValue = ''; dlg.showModal(); root.classList.add('indexing'); drop(1)
    st.liquidTo(innerWidth - 80, 40, () => { view.list = true; st.peek(i) })
  })
  $('[data-close]').addEventListener('click', () => dlg.close())
  dlg.addEventListener('close', () => {
    root.classList.remove('indexing')
    if (dlg.returnValue !== 'go') st.liquidTo(innerWidth / 2, innerHeight / 2, () => { view.list = false; st.peek(-1) })
  })
  let wait = 0
  const look = (e: Event) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')
    if (!a || matchMedia('(hover: none)').matches) return
    clearTimeout(wait)
    wait = window.setTimeout(() => {
      const i = +a.dataset.go!, r = a.getBoundingClientRect()
      if (!dlg.open || i === shown) return
      st.liquidTo(r.left + Math.min(r.width, 300), r.top + r.height / 2, () => st.peek(i))
      ink(i); drop(0.8 + i * 0.05, 0.05)
    }, 110)
  }
  $('#index ol').addEventListener('pointerover', look)
  $('#index ol').addEventListener('focusin', look)

  // pointer
  const p = st.pointer
  const point = (e: PointerEvent) => { p.x = e.clientX / innerWidth; p.y = e.clientY / st.height; p.seen = true }
  addEventListener('pointermove', point, { passive: true })
  addEventListener('pointerdown', (e) => {
    point(e); p.down = true
    if ((e.target as HTMLElement).closest('a, button, input, dialog')) return
    st.press()
  }, { passive: true })
  addEventListener('pointerup', () => (p.down = false))
  addEventListener('pointercancel', () => (p.down = false))
  const key = (down: boolean) => (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || dlg.open || (e.target as HTMLElement).closest?.('a, button, input')) return
    st.key(e, down)
  }
  addEventListener('keydown', key(true))
  addEventListener('keyup', key(false))
  // tabbing into a chapter brings it into view
  document.addEventListener('focusin', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.ch')
    if (!c || !(e.target as HTMLElement).matches(':focus-visible')) return
    const i = els.indexOf(c)
    if (i !== shown) scrollTo({ top: c.offsetTop, behavior: 'instant' })
  })

  // titles melt with the scroll
  const heads = els.map((e) => e.querySelector<HTMLElement>('h2'))
  const years = els.map(() => 1979), seen = els.map(() => 1)
  const melt = () => {
    els.forEach((el, i) => {
      const o = i === st.at ? 1 - clamp((st.mix - 0.22) / 0.3, 0, 1) : 1
      if (o !== seen[i]) el.style.setProperty('--seen', String((seen[i] = o)))
      const y = calm ? 1979 : i === st.at ? 1979 + 71 * clamp(st.mix * 1.5, 0, 1) : i === st.at + 1 ? 2050 - 71 * clamp((st.mix - 0.35) * 1.8, 0, 1) : 1979
      if (Math.abs(y - years[i]) > 0.4) heads[i]?.style.setProperty('--year', String((years[i] = y)))
    })
    requestAnimationFrame(melt)
  }
  melt()

  const start = () => {
    const i = els.findIndex((e) => `#${e.id}` === location.hash)
    if (i > 0) scrollTo({ top: els[i].offsetTop, behavior: 'instant' })
    st.tick()
    requestAnimationFrame(() => root.classList.add('ready'))
  }
  // screens inside the 3D sets are drawn with the page's own fonts
  Promise.race([
    Promise.all([document.fonts.load("600 20px 'Google Sans Flex'"), document.fonts.load("20px 'Climate Crisis'")]),
    new Promise((r) => setTimeout(r, 900)),
  ]).finally(start)
  if (import.meta.env.DEV) void import('./dev').then((m) => m.dev(st))
}
