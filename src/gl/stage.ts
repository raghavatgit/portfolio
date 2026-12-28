import * as THREE from 'three'
import { calm, clamp, damp, initKit, low, quality, type Frame, type Fx, type Set3 } from './kit'
import { arrivals, settled } from './media'
import { airBlur, airPass, blurPass, brightPass, copyPass, lensPass, outPass, way } from './passes'
import './shadows'

export interface Chapter { el: HTMLElement; way: string; make: () => Set3 }

const ZERO = new THREE.Vector3()
const HALF = { type: THREE.HalfFloatType, depthBuffer: false }

/** Draws the place in view, and the next one while you pass between them. */
export class Stage {
  r: THREE.WebGLRenderer
  sets: (Set3 | undefined)[]
  /** Where we are: chapter index, how far through its stay, and how far into the next. */
  at = 0; hold = 0; mix = 0
  /** The scroll position to draw. Set by the scroller before each step. */
  y = 0
  look = 0
  pointer = { x: 0.5, y: 0.5, seen: false, down: false }
  onChapter?: (i: number) => void
  private A; private B; private blend; private wiped; private snap
  /** What the camera makes of A and B: the plain drawings go in, the photographs come out. */
  private pa; private pb; private air: THREE.WebGLRenderTarget[]
  private airs = airPass(low ? 8 : 14, low ? 6 : 14); private soft = airBlur(); private lens = lensPass(low ? 8 : 18)
  private pv = new THREE.Matrix4(); private box = new THREE.Box3()
  private g: THREE.WebGLRenderTarget[]; private h: THREE.WebGLRenderTarget[]
  private copy = copyPass(); private bright = brightPass(); private blur = blurPass(); private final = outPass()
  private ray = new THREE.Raycaster()
  m = { x: 0, y: 0 }
  private t = 0
  private wipe = { q: 1, way: 'mist', time: 1 }
  private preview = -1
  private lastTex: THREE.Texture | null = null
  private dpr = Math.min(devicePixelRatio, low ? 1.5 : 1.75)
  private slow = 0
  private shown = -1
  private queue: number[]
  private busy = false
  private jobs: (Promise<void> | undefined)[] = []; private ready: boolean[] = []
  /** Waiting for a place that is not ready: `held` keeps the last picture, `late` keeps the place you are leaving. */
  private held = false; private late = false
  /** Seconds the place you asked for has kept you waiting; 0 when it is on screen. */
  waited = 0
  private tops: { top: number; hold: number }[] = []

  constructor(public canvas: HTMLCanvasElement, public chapters: Chapter[]) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })
    this.r.shadowMap.enabled = true
    this.r.shadowMap.type = THREE.PCFShadowMap
    this.r.toneMapping = THREE.NoToneMapping
    this.r.info.autoReset = false
    initKit(this.r)
    const rt = (samples: number, depth: boolean) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth })
    const deep = () => { const t = rt(low ? 2 : 4, true); t.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType); return t }
    this.A = deep(); this.B = deep(); this.pa = rt(0, false); this.pb = rt(0, false)
    this.air = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, HALF))
    this.blend = rt(0, false); this.wiped = rt(0, false); this.snap = rt(0, false)
    this.g = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, HALF)); this.h = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, HALF))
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
    for (const t of [this.A, this.B, this.pa, this.pb, this.blend, this.wiped, this.snap]) t.setSize(W, H)
    this.air.forEach((t) => t.setSize(W >> 1, H >> 1))
    const gw = Math.round(w / 3), gh = Math.round(h / 3)
    this.g.forEach((t) => t.setSize(gw, gh)); this.h.forEach((t) => t.setSize(gw >> 2, gh >> 2))
    this.wipe.q = 1 // resizing empties the snapshot a cut reveals from
    this.measure()
  }
  measure() {
    this.tops = this.chapters.map((c) => ({ top: c.el.offsetTop, hold: Math.max(1, c.el.offsetHeight - this.height) }))
  }
  /** Scroll position of a chapter, `h` of the way through its stay. */
  stop(i: number, h = 0) { const c = this.tops[i]; return c.top + c.hold * h }
  /** Chapter and fraction for any scroll position: 2.4 is 40% of the way from the third to the fourth. */
  where(y: number) {
    let i = 0
    while (i < this.tops.length - 1 && y >= this.tops[i + 1].top - 0.5) i++
    const s = y - this.tops[i].top, { hold } = this.tops[i]
    const gap = i < this.tops.length - 1 ? this.tops[i + 1].top - this.tops[i].top - hold : 1
    return { i, hold: clamp(s / hold, 0, 1), mix: i < this.tops.length - 1 ? clamp((s - hold) / gap, 0, 1) : 0 }
  }

  private set(i: number) { return (this.sets[i] ??= this.chapters[i].make()) }

  /** Builds one place and readies it for the graphics card a little at a time, so no frame has to wait for it. */
  prepare(i: number) {
    return (this.jobs[i] ??= this.build(i).catch((e) => console.warn('A place was not ready in time.', e)).then(() => { this.ready[i] = true }))
  }
  private async build(i: number) {
    const rest = (ms: number) => new Promise((r) => setTimeout(r, ms))
    await rest(30)
    this.set(i)
    await Promise.race([settled(), rest(12000)]) // a file that never comes must not keep the place shut
    // a rehearsal: everything that would be drawn has its shaders built instead, off to the side
    await this.rehearse(() => { this.draw(i, this.B, this.frame(0, 1, 0, 0, false)); this.join(this.chapters[i].way, this.pa.texture, this.pb.texture, 0.5, this.spare) })
    for (const t of arrivals()) { this.r.initTexture(t); await rest(8) }
    // one drawing nobody sees sends the rest over: shapes, shadows, small pictures
    this.draw(i, this.B, this.frame(0, 1, 0, 0, false))
    this.join(this.chapters[i].way, this.pa.texture, this.pb.texture, 0.5, this.spare)
    this.r.setRenderTarget(null)
  }
  private async rehearse(run: () => void) {
    const r = this.r, render = r.render, jobs: Promise<unknown>[] = []
    r.render = (s, c) => { jobs.push(r.compileAsync(s as THREE.Scene, c)) }
    try { run() } finally { r.render = render; r.setRenderTarget(null) }
    await Promise.all(jobs)
  }
  /** A target the picture on screen does not come from, so drawing to it between frames harms nothing. */
  private get spare() { return this.wipe.q < 1 ? this.blend : this.wiped }

  /** Freezes the picture, makes a change, and brings in the result through one of the ways. */
  cut(id: string, change: () => void, time = 1.1) {
    if (!this.lastTex) { change(); return }
    // still waiting from an earlier jump: the picture to leave from is already the kept one
    if (this.lastTex !== this.snap.texture) { this.copy.u.tA.value = this.lastTex; this.copy.render(this.r, this.snap) }
    this.wipe = { q: 0, way: calm ? 'fade' : id, time: calm ? 0.25 : time }
    change()
  }
  /** Shows another chapter without moving the page. -1 returns to the page. */
  peek(i: number) { this.preview = i }

  private frame(dt: number, enter: number, hold: number, leave: number, active: boolean): Frame {
    return { t: this.t, dt, enter, hold, leave, mx: active ? this.m.x : 0, my: active ? this.m.y : 0, ray: this.ray, aspect: this.aspect, active, calm }
  }
  private draw(i: number, target: THREE.WebGLRenderTarget, f: Frame) {
    const s = this.set(i)
    s.update(f)
    s.pre?.(this.r)
    this.r.setRenderTarget(target)
    this.r.clear()
    this.r.render(s.scene, s.camera)
    return this.photograph(s, target, f)
  }
  /** Contact shading, light in the air, focus, shutter and print. */
  private photograph(s: Set3, from: THREE.WebGLRenderTarget, f: Frame) {
    const to = from === this.A ? this.pa : this.pb, fx = s.scene.userData.fx as Fx, cam = s.camera, sh = fx.key.shadow
    const a = this.airs.u, W = this.air[0].width, H = this.air[0].height
    a.tD.value = from.depthTexture; a.tS.value = sh.map?.depthTexture ?? null
    a.uIP.value.copy(cam.projectionMatrixInverse); a.uIV.value.copy(cam.matrixWorld); a.uSM.value.copy(sh.matrix)
    a.uPx.value.set(1 / W, 1 / H); a.uAO.value.set(fx.ao[0], fx.ao[1]); a.uH.value = cam.projectionMatrix.elements[5] * 0.5
    a.uHaze.value.set(fx.key.castShadow && sh.map ? fx.haze : 0, 34, fx.open, 0.12)
    a.uL.value.copy(fx.key.position).sub(fx.key.target.position).normalize()
    this.airs.render(this.r, this.air[0])
    this.soft.u.tA.value = this.air[0].texture; this.soft.u.uPx.value.set(1 / W, 1 / H)
    this.soft.render(this.r, this.air[1])
    const u = this.lens.u, d = cam.userData, aim = fx.focus || (d.aim as number) || 6
    u.tA.value = from.texture; u.tD.value = from.depthTexture; u.tO.value = this.air[1].texture
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const last = d.pv as THREE.Matrix4 | undefined, at = d.pp as THREE.Vector3 | undefined
    const jump = !last || !at || at.distanceTo(cam.position) > 1.5
    u.uIVP.value.copy(this.pv).invert(); u.uPVP.value.copy(jump ? this.pv : last)
    d.pv = (last ?? new THREE.Matrix4()).copy(this.pv); d.pp = (at ?? new THREE.Vector3()).copy(cam.position)
    // a shutter open for about half of a 60 Hz frame, whatever the screen's own rate
    u.uShut.value = calm || !f.dt || !quality.fine ? 0 : (0.55 / 60) / f.dt
    u.uMove.value.copy(fx.move ?? ZERO).multiplyScalar(f.dt); const b = fx.still ?? this.box; u.uB0.value.copy(b.min); u.uB1.value.copy(b.max)
    u.uPx.value.set(1 / from.width, 1 / from.height); u.uDof.value.set(quality.fine ? fx.dof : 0, aim); u.uAsp.value = this.aspect; u.uNF.value.set(cam.near, cam.far)
    u.uHC.value.copy(fx.hazeColor); u.uSh.value.copy(fx.shadows); u.uLi.value.copy(fx.lights); u.uTone.value.set(fx.exp, fx.con, fx.sat)
    this.lens.render(this.r, to)
    return to.texture
  }
  private aim(i: number) {
    this.ray.setFromCamera(new THREE.Vector2(this.pointer.x * 2 - 1, 1 - this.pointer.y * 2), this.set(i).camera)
  }
  private join(id: string, a: THREE.Texture, b: THREE.Texture, p: number, to: THREE.WebGLRenderTarget) {
    const w = way(id)
    w.u.tA.value = a; w.u.tB.value = b; w.u.uP.value = p; w.u.uAsp.value = this.aspect
    w.render(this.r, to)
    return to.texture
  }

  step(raw: number) {
    const dt = Math.min(raw, 1 / 24)
    this.t += dt
    this.r.info.reset()
    const w = this.where(this.y)
    this.at = w.i; this.hold = w.hold; this.mix = w.mix
    const p = this.pointer
    this.m.x = damp(this.m.x, p.seen ? p.x * 2 - 1 : 0, 4, dt); this.m.y = damp(this.m.y, p.seen ? 1 - p.y * 2 : 0, 4, dt)

    const near = this.mix < 0.5 ? this.at : this.at + 1
    const look = this.preview >= 0 ? this.preview : near
    this.aim(look)
    let tex: THREE.Texture
    // a place is never drawn before it is ready: the last picture stays, and the way in plays once it is
    const main = this.preview >= 0 ? this.preview : this.at, next = this.preview < 0 && this.mix > 0.0005
    if (!this.ready[main] && this.lastTex) {
      if (this.wipe.q > 0) this.cut(this.chapters[main].way, () => {}, 0.9)
      this.held = true; this.late = false
    } else {
      this.held = false
      if (next && !this.ready[this.at + 1]) this.late = true
      else if (this.late) { this.late = false; if (next) this.cut(this.chapters[this.at + 1].way, () => {}, 0.9) }
    }
    this.waited = this.held || (this.late && this.mix > 0.8) ? this.waited + raw : 0
    if (this.held) tex = this.snap.texture
    else if (this.preview >= 0) {
      tex = this.draw(look, this.A, this.frame(dt, 1, 0.4, 0, true))
    } else {
      tex = this.draw(this.at, this.A, this.frame(dt, 1, this.hold, this.mix, near === this.at))
      if (next && !this.late) {
        const n = this.at + 1
        const b = this.draw(n, this.B, this.frame(dt, this.mix, 0, 0, near === n))
        tex = this.join(calm ? 'fade' : this.chapters[n].way, tex, b, this.mix, this.blend)
      }
    }
    if (look !== this.shown) { this.shown = look; this.onChapter?.(look) }
    if (this.wipe.q < 1 && !this.held) {
      const q = (this.wipe.q = Math.min(1, this.wipe.q + dt / this.wipe.time))
      tex = this.join(this.wipe.way, this.snap.texture, tex, q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, this.wiped)
    }
    this.lastTex = tex
    this.shine(tex)
    const o = this.final.u
    o.tA.value = tex; o.tG.value = this.g[0].texture; o.tH.value = this.h[0].texture
    o.uLook.value = this.look; o.uAsp.value = this.aspect; o.uSeed.value = calm ? 0 : Math.floor(this.t * 24) % 97
    this.final.render(this.r, null)
    this.watch(raw)
    this.warm()
  }
  private shine(tex: THREE.Texture) {
    const b = this.bright.u, d = this.blur.u
    b.tA.value = tex; b.uPx.value.set(0.8 / this.g[0].width, 0.8 / this.g[0].height)
    this.bright.render(this.r, this.g[0])
    for (const [s, k] of [[this.g, 1], [this.h, 1.4]] as const) {
      const [x, y] = s, W = x.width, H = x.height
      d.tA.value = s === this.h ? this.g[0].texture : x.texture; d.uD.value.set(k / W, 0); this.blur.render(this.r, y)
      d.tA.value = y.texture; d.uD.value.set(0, k / H); this.blur.render(this.r, x)
    }
  }
  private lookAt() { return this.preview >= 0 ? this.preview : this.mix < 0.5 ? this.at : this.at + 1 }
  press() {
    const i = this.lookAt()
    this.aim(i)
    this.set(i).click?.(this.frame(0, 1, this.hold, 0, true))
  }
  key(e: KeyboardEvent, down: boolean) { this.sets[this.lookAt()]?.key?.(e, down) }

  /** Lowers the resolution, never the motion, when a device can't keep up. */
  private watch(raw: number) {
    if (this.t < 4 || document.hidden || raw > 0.4 || this.busy) return
    this.slow = clamp(this.slow + (raw > 1 / 42 ? 1 : -0.6), 0, 60)
    if (this.slow >= 55 && quality.fine) { this.slow = 0; quality.fine = false } else if (this.slow >= 55 && this.dpr > 0.8) { this.slow = 0; this.dpr = Math.max(0.75, this.dpr * 0.82); this.resize() }
  }
  /** Builds the other places one by one, nearest first; the one you are waiting for before any other. */
  private warm() {
    if (this.busy || this.t < 1.2 || (this.wipe.q < 1 && !this.held)) return
    const at = this.preview >= 0 ? this.preview : this.at
    this.queue = this.queue.filter((i) => !this.jobs[i]).sort((a, b) => Math.abs(a - at - 0.4) - Math.abs(b - at - 0.4))
    const i = this.queue.shift()
    if (i === undefined) return
    this.busy = true
    this.prepare(i).finally(() => setTimeout(() => (this.busy = false), 60))
  }
}
