import * as THREE from 'three'
import { calm, clamp, damp, initKit, low, type Frame, type Role, type Set3, type Theme } from './kit'
import { copyPass, liquidPass, outPass, wavePass } from './passes'

export interface Chapter { el: HTMLElement; ground: Role; make: () => Set3 }

/** Draws the chapter in view, and the next one when the two are meeting. */
export class Stage {
  r: THREE.WebGLRenderer
  sets: (Set3 | undefined)[]
  theme!: Theme
  /** Where we are: chapter index, and how far the liquid has risen to the next. */
  at = 0; mix = 0
  pointer = { x: 0.5, y: 0.5, seen: false, down: false }
  onChapter?: (i: number) => void
  private A; private B; private blend; private wiped; private snap
  private W: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  private liquid = liquidPass(); private wave = wavePass(); private copy = copyPass(); private final = outPass()
  private ray = new THREE.Raycaster()
  private m = { x: 0, y: 0 }
  private last = { x: 0.5, y: 0.5 }
  private clock = performance.now()
  private t = 0
  private wipe = { q: 1, ox: 0.5, oy: 0.5 }
  private preview = -1
  private lastTex: THREE.Texture | null = null
  private themed = new Map<Set3, string>()
  private dpr = Math.min(devicePixelRatio, low ? 1.5 : 1.75)
  private slow = 0
  private shown = -1
  private queue: number[]
  private busy = false

  constructor(public canvas: HTMLCanvasElement, public chapters: Chapter[]) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })
    this.r.shadowMap.enabled = true
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.r.toneMapping = THREE.NoToneMapping
    initKit(this.r)
    const rt = (samples: number, depth: boolean) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth })
    this.A = rt(low ? 2 : 4, true); this.B = rt(low ? 2 : 4, true)
    this.blend = rt(0, false); this.wiped = rt(0, false); this.snap = rt(0, false)
    const w = () => new THREE.WebGLRenderTarget(256, 144, { type: THREE.HalfFloatType, depthBuffer: false })
    this.W = [w(), w()]
    this.sets = chapters.map(() => undefined)
    this.queue = chapters.map((_, i) => i)
    addEventListener('resize', () => this.resize())
    this.resize()
  }

  get aspect() { return innerWidth / this.height }
  get height() { return this.canvas.clientHeight || innerHeight }

  resize() {
    const w = innerWidth, h = this.height
    this.r.setPixelRatio(this.dpr)
    this.r.setSize(w, h, false)
    const W = Math.round(w * this.dpr), H = Math.round(h * this.dpr)
    for (const t of [this.A, this.B, this.blend, this.wiped, this.snap]) t.setSize(W, H)
    this.wipe.q = 1 // resizing empties the snapshot a wipe reveals from
    const ww = 256, wh = Math.max(32, Math.round((256 * h) / w))
    this.W.forEach((t) => t.setSize(ww, wh))
    this.wave.u.uPx.value.set(1 / ww, 1 / wh)
    this.final.u.uPx.value.set(1 / ww, 1 / wh)
  }

  private set(i: number) {
    const s = (this.sets[i] ??= this.chapters[i].make())
    if (this.themed.get(s) !== this.theme.id) { s.theme?.(this.theme); this.themed.set(s, this.theme.id) }
    return s
  }

  /** Reads the scroll position. Each chapter holds, then meets the next one. */
  private locate() {
    const vh = this.height, y = scrollY
    let i = 0
    while (i < this.chapters.length - 1 && y >= this.chapters[i + 1].el.offsetTop) i++
    const top = this.chapters[i].el.offsetTop, h = this.chapters[i].el.offsetHeight
    const hold = Math.max(1, h - vh)
    const s = y - top
    this.at = i
    this.mix = i < this.chapters.length - 1 ? clamp((s - hold) / vh, 0, 1) : 0
    return { hold: clamp(s / hold, 0, 1) }
  }

  /** Freezes the picture, makes a change, and lets the liquid reveal it. */
  liquidTo(x: number, y: number, change: () => void) {
    if (calm || !this.lastTex) { change(); return }
    this.copy.u.tA.value = this.lastTex
    this.copy.render(this.r, this.snap)
    this.wipe = { q: 0, ox: x / innerWidth, oy: 1 - y / this.height }
    change()
  }
  /** Shows another chapter without moving the page. -1 returns to the page. */
  peek(i: number) { this.preview = i }

  private frame(i: number, dt: number, enter: number, hold: number, leave: number, active: boolean): Frame {
    return { t: this.t, dt, enter, hold, leave, mx: active ? this.m.x : 0, my: active ? this.m.y : 0, ray: this.ray, aspect: this.aspect, active, calm }
  }
  private draw(i: number, target: THREE.WebGLRenderTarget, f: Frame) {
    const s = this.set(i)
    s.update(f)
    s.pre?.(this.r)
    this.r.setRenderTarget(target)
    this.r.clear()
    this.r.render(s.scene, s.camera)
  }
  private aim(i: number) {
    this.ray.setFromCamera(new THREE.Vector2(this.pointer.x * 2 - 1, 1 - this.pointer.y * 2), this.set(i).camera)
  }

  tick = () => {
    const now = performance.now()
    this.step((now - this.clock) / 1000)
    this.clock = now
    requestAnimationFrame(this.tick)
  }
  step(raw: number) {
    const dt = Math.min(raw, 1 / 24)
    this.t += dt
    const { hold } = this.locate()
    const p = this.pointer
    const tx = p.seen ? p.x * 2 - 1 : 0, ty = p.seen ? 1 - p.y * 2 : 0
    this.m.x = damp(this.m.x, tx, 5, dt); this.m.y = damp(this.m.y, ty, 5, dt)

    let tex: THREE.Texture
    const near = this.mix < 0.5 ? this.at : this.at + 1
    const look = this.preview >= 0 ? this.preview : near
    this.aim(look)
    if (this.preview >= 0) {
      this.draw(look, this.A, this.frame(look, dt, 1, 0.4, 0, true))
      tex = this.A.texture
    } else {
      this.draw(this.at, this.A, this.frame(this.at, dt, 1, hold, this.mix, near === this.at))
      tex = this.A.texture
      if (this.mix > 0.001) {
        const n = this.at + 1
        this.draw(n, this.B, this.frame(n, dt, this.mix, 0, 0, near === n))
        const u = this.liquid.u
        u.tA.value = this.A.texture; u.tB.value = this.B.texture
        u.uP.value = this.mix; u.uMode.value = 0
        this.liquidCommon(n)
        this.liquid.render(this.r, this.blend)
        tex = this.blend.texture
      }
    }
    if (look !== this.shown) { this.shown = look; this.onChapter?.(look) }
    if (this.wipe.q < 1) {
      this.wipe.q = Math.min(1, this.wipe.q + dt / 1.15)
      const q = this.wipe.q, u = this.liquid.u
      u.tA.value = this.snap.texture; u.tB.value = tex
      u.uP.value = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2
      u.uMode.value = 1
      u.uO.value.set(this.wipe.ox, this.wipe.oy)
      this.liquidCommon(look)
      this.liquid.render(this.r, this.wiped)
      tex = this.wiped.texture
    }
    this.lastTex = tex

    const w = this.wave.u, dx = p.x - this.last.x, dy = p.y - this.last.y
    w.tW.value = this.W[0].texture; w.uAsp.value = this.aspect
    w.uFrom.value.set(this.last.x, 1 - this.last.y); w.uTo.value.set(p.x, 1 - p.y)
    w.uForce.value = calm || !p.seen ? 0 : Math.min(0.32, Math.hypot(dx * this.aspect, dy) * 5) + (p.down ? 0.12 : 0)
    this.last.x = p.x; this.last.y = p.y
    this.wave.render(this.r, this.W[1])
    this.W.reverse()
    this.final.u.tA.value = tex; this.final.u.tW.value = this.W[0].texture
    this.final.render(this.r, null)

    this.watch(raw)
    this.warm()
  }
  private look() { return this.preview >= 0 ? this.preview : this.mix < 0.5 ? this.at : this.at + 1 }
  press() {
    const i = this.look()
    this.aim(i)
    this.set(i).click?.(this.frame(i, 0, 1, 0, 0, true))
  }
  key(e: KeyboardEvent, down: boolean) { this.set(this.look()).key?.(e, down) }
  private liquidCommon(i: number) {
    const u = this.liquid.u
    u.uT.value = this.t; u.uAsp.value = this.aspect
    u.uTintB.value.set(this.theme[this.chapters[i].ground])
  }

  /** Lowers the resolution, never the motion, when a device can't keep up. */
  private watch(raw: number) {
    if (this.t < 4 || document.hidden || raw > 0.4 || this.busy) return
    this.slow = clamp(this.slow + (raw > 1 / 42 ? 1 : -0.6), 0, 60)
    if (this.slow >= 55 && this.dpr > 0.8) { this.slow = 0; this.dpr = Math.max(0.75, this.dpr * 0.82); this.resize() }
  }
  /** Builds the other chapters one by one while nothing else is happening. */
  private warm() {
    if (this.busy || this.t < 1.6 || this.wipe.q < 1 || this.mix > 0) return
    const i = this.queue.shift()
    if (i === undefined) return
    this.busy = true
    const s = this.set(i)
    this.r.compileAsync(s.scene, s.camera).catch(() => {}).finally(() => setTimeout(() => (this.busy = false), 60))
  }
}
