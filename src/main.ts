import { emit, on } from './bus'
import { calm, view } from './gl/kit'
import { way } from './gl/passes'
import { Stage } from './gl/stage'
import { SETS } from './sets'
import { sunOnPage } from './sets/summit'
import { Album } from './ui/album'
import { Dock } from './ui/dock'
import { Here, rows } from './ui/here'
import { Glass } from './ui/glass'
import { Mark } from './ui/mark'
import { Pace } from './ui/pace'
import { previews } from './ui/preview'
import { allow, choose, guard, most, trouble, turns, wantsPictures } from './ui/rest'
import { Scroller } from './ui/scroll'
import { drop, haptic, setSound, soundOn } from './ui/sound'

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const all = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)]
const root = document.documentElement
const els = all<HTMLElement>('.ch')
const names = els.map((e) => e.dataset.name!)
const dlg = $<HTMLDialogElement>('#index'), menu = $('#menu')

/** How each place is entered, in page order. */
const WAY = ['mist', 'descend', 'blinds', 'rings', 'arch', 'light', 'fan', 'bars', 'gate', 'rivulets', 'page', 'keys', 'waterline']

/** Remembered for this visit only. */
const memo = (k: string, v?: string) => { try { if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k) } catch { return null } }

let lost = false
/** A graphics card that gave up once is not asked again: the same place comes back as a picture, and the menu keeps a way to the 3D. */
const giveUp = () => { if (lost) return; lost = true; trouble(); location.reload() }

/** The 3D places, or the same places as finished pictures where the graphics card can't hold them. */
let stage: Stage | Album | undefined
const album = () => {
  const box = document.createElement('div')
  box.id = 'album'; box.ariaHidden = 'true'
  $('#stage').after(box)
  root.classList.add('gl', 'pics')
  return new Album(box, els)
}
try {
  if (import.meta.env.DEV && location.search.includes('nogl')) throw new Error('asked for the plain page')
  if (await wantsPictures()) stage = album()
  else {
    guard()
    try {
      stage = new Stage($<HTMLCanvasElement>('#stage'), els.map((el, i) => ({ el, way: WAY[i], make: SETS[i] })), most(), (n) => allow(Math.max(1, n)), () => giveUp())
      root.classList.add('gl')
    } catch (e) {
      console.warn('3D is not available here, showing pictures.', e)
      trouble()
      stage = album()
    }
  }
} catch (e) {
  console.warn('3D is not available here, showing the plain page.', e)
  root.classList.add('no-gl')
}

// once the name is written the pen can go: a mask is work for every picture
const pen = $('.name #pen')
Promise.allSettled(pen.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => { $('.name .ink').classList.add('dry'); pen.remove() })

// titles arrive word by word; everything else line by line
for (const el of els) {
  let k = 0
  el.querySelectorAll('h2:not(.sr)').forEach((h) => {
    const t = h.textContent!
    h.setAttribute('aria-label', t)
    h.innerHTML = t.split(' ').map((w) => `<span class="w" aria-hidden="true"><i style="--k:${k++}">${w}</i></span>`).join(' ')
  })
  ;[...el.querySelector('.in')!.children].forEach((c, n) => (c as HTMLElement).style.setProperty('--n', String(n + 1)))
}

if (stage) rows()
previews()

$('#index ol').innerHTML = names.map((n, i) => `<li style="--n:${i}"><a href="#${els[i].id}" data-go="${i}">${n}</a></li>`).join('')

const sounds = all('.sound')
for (const b of sounds) b.addEventListener('click', () => {
  setSound(!soundOn()); haptic()
  for (const s of sounds) s.setAttribute('aria-pressed', String(soundOn()))
})

const water = $<HTMLInputElement>('#water')
const pour = () => { water.style.setProperty('--v', `${water.value}%`); emit('water', +water.value / 100) }
water.addEventListener('input', pour)
queueMicrotask(pour)

let shown = 0
let scroll: Scroller | undefined
const plain = (i: number) => scrollTo({ top: els[i].offsetTop, behavior: 'instant' })

const keep = (i: number) => history.replaceState(null, '', i ? `#${els[i].id}` : location.pathname + location.search)

function go(i: number) {
  const st = stage
  if (!st || !scroll) return plain(i)
  const from = view.list ? -1 : st.where(scroll.y).i
  if (from === i && !dlg.open && !view.list) return scroll.travel(st.stop(i), 0.6)
  // a neighbour is one walk away; anywhere further is a cut, through the same way in
  if (from >= 0 && Math.abs(from - i) === 1) return scroll.travel(st.stop(i, i > from ? 0 : 1), from + i === 1 ? 2.6 : 1.5)
  st.cut(WAY[i], () => { view.list = false; st.peek(-1); scroll!.jump(st.stop(i)) }, 1.25)
  keep(i) // written down at once: if the card gives up on the way, the pictures open where you were going
}

document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement
  const link = el.closest<HTMLElement>('[data-go]')
  if (link && !(e.ctrlKey || e.metaKey || e.shiftKey)) {
    e.preventDefault()
    if (dlg.open) dlg.close('go')
    if (menu.matches(':popover-open')) menu.hidePopover()
    drop(1.1); haptic()
    const i = +link.dataset.go!
    go(i)
    if (link.matches('.skip')) els[i].querySelector<HTMLElement>('a,button')?.focus({ preventScroll: true })
    return
  }
  const act = el.closest<HTMLElement>('[data-act]')
  if (act) { drop(0.9); haptic(); emit(act.dataset.act!, act) }
  const copy = el.closest<HTMLElement>('[data-copy]')
  if (copy) {
    const was = (copy.dataset.was ??= copy.textContent!)
    navigator.clipboard.writeText(copy.dataset.copy!).then(() => (copy.textContent = 'Copied'), () => (copy.textContent = copy.dataset.copy!))
    drop(1.3); haptic()
    setTimeout(() => (copy.textContent = was), 2200)
  }
})

let opener: HTMLElement | undefined
for (const b of all('#index-open, [data-list]')) b.addEventListener('click', () => { from(b); opener = b; dlg.returnValue = ''; dlg.showModal(); if (!stage) return; opened() })
// the cabin opens its doors to whoever is about to ride
for (const [k, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]] as const) $('[data-ride]').addEventListener(k, () => emit('board', !!v))
$('[data-close]').addEventListener('click', () => dlg.close())
menu.addEventListener('toggle', (e) => drop((e as ToggleEvent).newState === 'open' ? 1.1 : 0.9, 0.05))
let opened = () => {}
/** Where the list's circle grows from. */
function from(b: HTMLElement) {
  const r = b.getBoundingClientRect(), x = (r.left + r.width / 2) / innerWidth, y = (r.top + r.height / 2) / innerHeight
  dlg.style.setProperty('--ox', `${x * 100}%`); dlg.style.setProperty('--oy', `${y * 100}%`)
  if (stage instanceof Stage) (way('circle').u.uO.value as { set(x: number, y: number): void }).set(x, 1 - y)
}

const nav = $('.places')
const dock = new Dock(nav, names, els.map((e) => e.id), {
  scrub: (pos) => { const i = Math.floor(pos), f = pos - i; root.classList.add('held'); scroll?.scrub(stage!.stop(i) + (f ? (stage!.stop(i + 1) - stage!.stop(i)) * f : 0)) },
  drop: () => root.classList.remove('held'),
  tick: (i) => { drop(0.8 + i * 0.05, 0.05); haptic(8) },
})
nav.querySelectorAll('a').forEach((a, i) => (a.dataset.tip = names[i]))
dock.current(0)

const glass = new Glass(els)
if (stage) {
  const st = stage
  if (st instanceof Stage) st.panes = () => glass.panes(st.at, st.height)
  const s = (scroll = new Scroller({
    settle(y, dir) {
      const w = st.where(y)
      if (w.mix < 0.003 || w.mix > 0.997) return null
      return (dir > 0 ? w.mix > 0.1 : w.mix > 0.9) ? st.stop(w.i + 1) : st.stop(w.i, 1)
    },
    blocked: () => dlg.open || nav.classList.contains('held'),
  }))

  const text = (i: number) => els.forEach((el, j) => { el.classList.toggle('on', j === i); el.classList.toggle('soon', j !== i && i < 0) })
  st.onChapter = (i) => {
    emit('chapter', i)
    if (dlg.open) return
    dock.current(i)
    if (i !== shown) { drop(0.7 + i * 0.05, 0.04); keep(i) }
    shown = i
    document.querySelector('meta[name=theme-color]')!.setAttribute('content', els[i].dataset.ink === 'ink' ? '#c9c8c2' : '#0c0e11')
  }

  const inkOf = (i: number) => { const c = getComputedStyle(els[i]); for (const k of ['--ink', '--on']) dlg.style.setProperty(k, c.getPropertyValue(k)) }
  const markList = (i: number) => dlg.querySelectorAll('ol a').forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')))
  let peeked = 0
  opened = () => {
    peeked = shown
    inkOf(shown); markList(shown); root.classList.add('indexing'); drop(1)
    // start on the place you came from, not at the top
    dlg.querySelector<HTMLElement>('[aria-current]')?.focus()
    st.cut('circle', () => { view.list = true; st.peek(shown) }, 0.8)
  }
  dlg.addEventListener('close', () => {
    root.classList.remove('indexing')
    // the bar was hidden while the list was open, so the browser could not hand the focus back itself
    if (dlg.returnValue !== 'go') opener?.focus({ preventScroll: true })
    if (dlg.returnValue !== 'go') st.cut('fade', () => { view.list = false; st.peek(-1) }, 0.45)
  })
  let wait = 0
  const look = (e: Event) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')
    if (!a || matchMedia('(hover: none)').matches) return
    clearTimeout(wait)
    wait = window.setTimeout(() => {
      const i = +a.dataset.go!
      if (!dlg.open || i === peeked) return
      peeked = i
      st.cut(WAY[i], () => st.peek(i), 0.8)
      inkOf(i); markList(i); drop(0.8 + i * 0.05, 0.05)
    }, 120)
  }
  $('#index ol').addEventListener('pointerover', look)
  $('#index ol').addEventListener('focusin', look)

  const looks = all<HTMLButtonElement>('.look button')
  const setLook = (n: number) => {
    looks.forEach((b, i) => { b.setAttribute('aria-checked', String(i === n)); b.tabIndex = i === n ? 0 : -1 })
    $('.look').style.setProperty('--i', String(n))
    st.look = n
    try { localStorage.setItem('look', String(n)) } catch { /* private mode */ }
  }
  looks.forEach((b, i) => {
    b.addEventListener('click', () => { setLook(i); drop(1.2) })
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (d) { e.preventDefault(); const n = (i + d + 3) % 3; setLook(n); looks[n].focus() }
    })
  })
  let saved = 0
  try { saved = +(localStorage.getItem('look') ?? 0) || 0 } catch { /* private mode */ }
  setLook(saved)

  // pointer
  const p = st.pointer
  const point = (e: PointerEvent) => { p.x = e.clientX / innerWidth; p.y = e.clientY / st.height; p.seen = true }
  addEventListener('pointermove', point, { passive: true })
  let down = { x: 0, y: 0, t: 0 }
  const ui = 'a, button, input, dialog, .dock, #menu'
  addEventListener('pointerdown', (e) => {
    point(e)
    if ((e.target as HTMLElement).closest(ui)) return
    p.down = true; down = { x: e.clientX, y: e.clientY, t: performance.now() }
    if (e.pointerType === 'mouse') st.press()
  }, { passive: true })
  // on touch, a press is a tap: it must not fire while someone is scrolling
  addEventListener('pointerup', (e) => {
    if (p.down && e.pointerType !== 'mouse' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && performance.now() - down.t < 500) { point(e); st.press() }
    p.down = false
  })
  addEventListener('pointercancel', () => (p.down = false))
  document.addEventListener('pointerleave', () => (p.seen = false))
  on('cursor', (v) => (document.body.style.cursor = v ? 'pointer' : ''))
  on('go', (i) => { drop(1.1); go(i) })

  // keyboard: one place at a time; letters go to the place itself
  const walk: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowRight: 1, ' ': 1, ArrowUp: -1, PageUp: -1, ArrowLeft: -1 }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || dlg.open || menu.matches(':popover-open')) return
    const onUi = (e.target as HTMLElement).closest?.('a, button, input'), slide = (e.target as HTMLElement).closest?.('input')
    const live = shown === els.length - 2 && !onUi // the desk takes typing
    let d = walk[e.key]
    if (e.key === ' ') d = onUi || live ? 0 : e.shiftKey ? -1 : 1
    if (e.key === 'Home' || e.key === 'End') { if (!slide) { e.preventDefault(); go(e.key === 'Home' ? 0 : els.length - 1) } return }
    if (d && !slide) {
      e.preventDefault()
      if (e.repeat && s.moving) return
      const i = Math.max(0, Math.min(els.length - 1, shown + d))
      if (i !== shown) go(i)
      return
    }
    if (!onUi) { if (live && e.key === ' ') e.preventDefault(); st.key(e, true) }
  })
  addEventListener('keyup', (e) => st.key(e, false))
  // tabbing into a chapter brings it into view
  document.addEventListener('focusin', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.ch')
    if (!c || !(e.target as HTMLElement).matches(':focus-visible')) return
    const i = els.indexOf(c)
    if (i !== shown) go(i)
  })
  addEventListener('hashchange', () => { const i = els.findIndex((e) => `#${e.id}` === location.hash); if (i >= 0 && i !== shown) go(i) })
  addEventListener('resize', () => { if (!dlg.open) s.jump(st.stop(shown)) })

  // the words sit on two layers in front of the picture: titles nearer, the rest behind them
  let drift = ''
  const here = new Here($('.here'), names), mark = new Mark(document.querySelector<SVGElement>('.mark')!)
  let on_ = -2, clock = performance.now()
  if (st instanceof Stage) st.canvas.addEventListener('webglcontextlost', giveUp)
  const kind = $('[data-view]')
  kind.textContent = st instanceof Stage ? 'Still pictures' : 'Back to 3D'
  kind.addEventListener('click', () => { choose(st instanceof Stage); location.reload() })
  const frame = (dt: number) => {
    if (lost) return
    s.step(dt)
    st.y = s.y
    st.step(dt)
    // text belongs to a place only while you are in it
    // words arrive with their own place, but a slow line never keeps you from reading
    const t = dlg.open || (st.waited > 0 && st.waited < 1.6) ? -1 : st.mix < 0.16 ? st.at : st.mix > 0.8 ? st.at + 1 : -1
    if (t !== on_) text((on_ = t))
    root.classList.toggle('waiting', st.waited >= 1.6)
    dock.draw(st.at + st.mix, dt)
    here.draw(st.at + st.mix)
    mark.draw(st.at + st.mix)
    if (t >= 0 && !calm) {
      const d = `${(t === st.at ? -st.hold : 0).toFixed(3)} ${st.m.x.toFixed(3)} ${st.m.y.toFixed(3)}`
      if (d !== drift) { drift = d; const [y, a, b] = d.split(' '), c = els[t].style; c.setProperty('--py', y); c.setProperty('--px', a); c.setProperty('--pz', b) }
    }
  }
  const pace = new Pace()
  const tick = () => {
    requestAnimationFrame(tick)
    const n = performance.now()
    if (!pace.due(n, n - clock, s.moving || st.waited > 0)) return
    if (st instanceof Stage && (st.asleep || !st.load.free())) return
    st.idle = pace.idle
    frame(Math.min(0.5, (n - clock) / 1000)); clock = n
  }

  history.scrollRestoration = 'manual'
  // The loading page is a sunrise: the sun stands as high as the work is done.
  const load = $('.load')
  const sun = () => { const p = sunOnPage(st.aspect); for (const [k, v] of Object.entries(p)) load.style.setProperty(`--${k}`, v.toFixed(4)) }
  const rise = (p: number) => load.style.setProperty('--p', String(p))
  const first = Math.max(0, els.findIndex((e) => `#${e.id}` === location.hash))
  sun()
  if (!first) root.classList.add('dawn')
  if (memo('seen') || calm) load.classList.add('again')
  memo('seen', '1')
  void load.offsetWidth
  rise(0.35)
  const start = () => {
    dock.measure(); st.measure()
    s.jump(st.stop(first))
    clock = performance.now()
    pace.wake(4000)
    tick()
    if (st instanceof Stage) turns(st, () => pace.wake(1500))
    requestAnimationFrame(() => root.classList.add('ready'))
    setTimeout(() => load.remove(), 1600)
  }
  // screens inside the places are drawn with the page's own fonts
  Promise.race([
    Promise.all([document.fonts.load("600 20px 'Host Grotesk'"), document.fonts.load("400 20px 'BBH Hegarty'")]),
    new Promise((r) => setTimeout(r, 900)),
  ]).then(() => rise(0.6)).then(() => st.prepare(first)).then(async () => {
    rise(1)
    // let the sun finish its climb, then become the real one
    await Promise.race([Promise.all(load.getAnimations({ subtree: true }).map((a) => a.finished)), new Promise((r) => setTimeout(r, 1500))]).catch(() => {})
  }).finally(start)
  if (import.meta.env.DEV && st instanceof Stage) void import('./dev').then((m) => m.dev(st, s, frame))
} else {
  // no 3D: the bar still says where you are
  const mark = () => { const i = Math.max(0, els.findLastIndex((e) => e.offsetTop <= scrollY + innerHeight / 2)); if (i !== shown || !scrollY) dock.current((shown = i)); dock.draw(i, 1) }
  addEventListener('scroll', mark, { passive: true })
  document.fonts.ready.then(() => { dock.measure(); els.find((e) => `#${e.id}` === location.hash)?.scrollIntoView({ behavior: 'instant' }); mark() })
}
