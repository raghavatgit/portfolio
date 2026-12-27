import * as THREE from 'three'
import { base, canvasTex, damp, frameCam, low, mat, mesh, rng, type Set3 } from '../gl/kit'

type C = CanvasRenderingContext2D
const FW = 744, FH = 418
const bokeh = (c: C, n: number, seed: number, cols: string[], y0 = 0, y1 = 1) => {
  const r = rng(seed)
  for (let i = 0; i < n; i++) { const x = r() * FW, y = (y0 + r() * (y1 - y0)) * FH, s = 6 + r() * 30; c.globalAlpha = 0.14 + r() * 0.4; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill() }
  c.globalAlpha = 1
}
const sky = (c: C, ...cols: string[]) => { const g = c.createLinearGradient(0, 0, 0, FH); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.fillStyle = g; c.fillRect(0, 0, FW, FH) }
const flower = (c: C, x: number, y: number, s: number, a: string, b: string) => { for (let k = 3; k > 0; k--) { c.fillStyle = k % 2 ? a : b; for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.28 + k; c.beginPath(); c.arc(x + Math.cos(t) * s * k * 0.27, y + Math.sin(t) * s * k * 0.27, s * 0.3, 0, 7); c.fill() } } c.fillStyle = b; c.beginPath(); c.arc(x, y, s * 0.25, 0, 7); c.fill() }

/** Frames of a film that was never shot: drawn here, so no client's wedding is on show. */
const FRAMES: ((c: C) => void)[] = [
  (c) => { // two rings
    sky(c, '#3a1410', '#a8431f', '#f2a65a'); bokeh(c, 46, 11, ['#ffd58a', '#ff9d5c', '#fff0cf'])
    for (const [x, y, r] of [[318, 232, 92], [440, 206, 78]]) for (const [w, col] of [[26, '#8a4d12'], [18, '#e8a93c'], [6, '#fff3c9']] as [number, string][]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, r, r * 0.86, -0.3, 0, 7); c.stroke() }
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(466, 104); c.lineTo(500, 128); c.lineTo(472, 164); c.lineTo(436, 132); c.fill()
  },
  (c) => { // canopy at dusk
    sky(c, '#251a4a', '#b34d6d', '#ffb469'); c.fillStyle = '#fff0c4'; c.beginPath(); c.arc(372, 300, 62, 0, 7); c.fill()
    c.fillStyle = '#1a0f1e'; c.fillRect(0, 350, FW, 80); for (const x of [214, 508]) c.fillRect(x, 128, 16, 230)
    c.beginPath(); c.moveTo(176, 132); c.quadraticCurveTo(372, 18, 562, 132); c.lineTo(562, 154); c.quadraticCurveTo(372, 60, 176, 154); c.fill()
    for (let i = 0; i < 25; i++) { const t = i / 24, x = 196 + t * 346; flower(c, x, 152 + Math.sin(t * Math.PI * 4) ** 2 * 26, 13, '#ff8a1f', '#ffd23f') }
  },
  (c) => { // marigolds
    sky(c, '#5b1230', '#8f1f3d'); for (let k = 0; k < 9; k++) for (let i = 0; i < 9; i++) flower(c, 44 + k * 84, i * 54 - (k % 2) * 26, 28, k % 3 ? '#ff9a1f' : '#ffd23f', k % 3 ? '#ffc93c' : '#fff2b0')
  },
  (c) => { // strings of light
    sky(c, '#0b1230', '#1c2c5e', '#3f4d8a'); bokeh(c, 26, 5, ['#ffd58a', '#ff9d5c'], 0.55, 1)
    for (let k = 0; k < 5; k++) { c.strokeStyle = '#0a0d1c'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= FW; x += 6) c.lineTo(x, 34 + k * 48 + Math.sin((x / FW) * Math.PI * (2 + k * 0.5)) ** 2 * 60); c.stroke(); for (let x = 14; x < FW; x += 42) { const y = 46 + k * 48 + Math.sin((x / FW) * Math.PI * (2 + k * 0.5)) ** 2 * 60; c.globalAlpha = 0.25; c.fillStyle = '#ffcf7a'; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = '#fff6da'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill() } }
  },
  (c) => { // lamps
    sky(c, '#1b0b07', '#4a1c0d'); bokeh(c, 20, 21, ['#ff9d3c', '#ffd58a'], 0, 0.5)
    for (let i = 0; i < 6; i++) { const x = 72 + i * 120, y = 318 + (i % 2) * 24, g = c.createRadialGradient(x, y - 58, 3, x, y - 58, 100); g.addColorStop(0, '#ffdf8aee'); g.addColorStop(1, '#ff8a1f00'); c.fillStyle = g; c.fillRect(x - 100, y - 160, 200, 200); c.fillStyle = '#fff6da'; c.beginPath(); c.moveTo(x, y - 94); c.quadraticCurveTo(x + 24, y - 44, x, y - 26); c.quadraticCurveTo(x - 24, y - 44, x, y - 94); c.fill(); c.fillStyle = '#c4582a'; c.beginPath(); c.moveTo(x - 50, y - 28); c.quadraticCurveTo(x, y + 48, x + 50, y - 28); c.fill() }
  },
  (c) => { // fireworks
    sky(c, '#080a1c', '#1b1440', '#4c2355'); const r = rng(77)
    for (const [x, y, s, col] of [[210, 150, 130, '#ffb84a'], [520, 120, 110, '#ff6f91'], [396, 248, 84, '#8fe3ff']] as [number, number, number, string][]) for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.28, l = s * (0.7 + r() * 0.4); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * l * 0.25, y + Math.sin(a) * l * 0.25); c.quadraticCurveTo(x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l + 16); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + Math.cos(a) * l, y + Math.sin(a) * l + 16, 3.5, 0, 7); c.fill() }
    c.fillStyle = '#05060f'; c.fillRect(0, 372, FW, 60)
  },
]

export function brandnest(): Set3 {
  const b = base({ fov: 28, floor: 0, shadow: 0.34, area: 6, key: 2.6, from: [-4, 8, 5] })
  const n = FRAMES.length, step = 470
  const film = canvasTex(1024, step * n, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#160d09'; c.fillRect(0, 0, w, h)
    FRAMES.forEach((d, i) => { c.save(); c.translate(140, i * step + 26); c.beginPath(); c.roundRect(0, 0, FW, FH, 14); c.clip(); d(c); c.restore() })
    c.globalCompositeOperation = 'destination-out'
    for (let y = 0; y < h; y += step / 5) for (const x of [38, w - 98]) { c.beginPath(); c.roundRect(x, y + 24, 60, 44, 12); c.fill() }
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = '#e8902f'; c.font = "700 24px 'Google Sans Flex', sans-serif"
    for (let i = 0; i < n; i++) { c.save(); c.translate(126, i * step + 240); c.rotate(-Math.PI / 2); c.fillText('BRANDNEST', 0, 0); c.restore() }
  })
  film.wrapT = THREE.RepeatWrapping; film.flipY = false
  const M = low ? 420 : 760, W = 1.42
  const g = new THREE.BufferGeometry(), P = new Float32Array((M + 1) * 6), N = new Float32Array((M + 1) * 6), U = new Float32Array((M + 1) * 4), I: number[] = []
  for (let i = 0; i < M; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I)
  const m = mat('#ffffff', 0.16, { map: film, alphaTest: 0.5, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#ffffff', emissiveMap: film, emissiveIntensity: 0.5, envMapIntensity: 0.5 })
  const ribbon = mesh(g, m); ribbon.frustumCulled = false
  b.scene.add(ribbon)
  let run = 0, breath = 0
  const TURNS = 3.7, p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3()
  /** The film hangs in loose loops, each a little different, and its two ends curl away. */
  const at = (s: number, to: THREE.Vector3) => {
    const a = (s - 0.5) * TURNS * Math.PI * 2 + 0.5, e = Math.max(0, Math.abs(s - 0.5) * 2 - 0.72) / 0.28
    const r = 1.2 + 0.16 * Math.sin(s * 9 + breath) + e * e * 0.9
    return to.set((s - 0.5) * 6.3 + 0.12 * Math.sin(a * 0.7 + breath), 2.08 + Math.cos(a) * r + 0.1 * Math.sin(s * 5 + breath * 0.8), Math.sin(a) * r)
  }
  const build = () => {
    let len = run
    for (let i = 0; i <= M; i++) {
      const s = i / M
      at(s, p); at(s + 0.0008, q); t.copy(q).sub(p)
      const speed = t.length() / 0.0008; t.normalize()
      out.set(0, p.y - 2.08, p.z).normalize(); out.addScaledVector(t, -out.dot(t)).normalize()
      side.crossVectors(t, out)
      const k = i * 6
      for (const [j, d] of [[0, -0.5], [3, 0.5]]) {
        P[k + j] = p.x + side.x * W * d; P[k + j + 1] = p.y + side.y * W * d; P[k + j + 2] = p.z + side.z * W * d
        N[k + j] = out.x; N[k + j + 1] = out.y; N[k + j + 2] = out.z
      }
      U[i * 4] = 1; U[i * 4 + 1] = len; U[i * 4 + 2] = 0; U[i * 4 + 3] = len
      len += (speed / M) / (W * (step * n) / 1024)
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true
  }
  build()
  let last = 0, v = 0.03
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.c, 0.7) },
    click() { v += 0.9 },
    update(f) {
      const cam = b.camera
      cam.position.set(1.2 + f.mx * 1.1, 2.9 + f.my * 0.5, 12.2 + (1 - f.enter) * 3)
      cam.lookAt(0, 1.95, 0)
      frameCam(cam, f.aspect, -1, 1.38)
      v = damp(v, f.calm ? 0 : 0.028, 1.4, f.dt) + (f.mx - last) * 0.55
      last = f.mx
      run += THREE.MathUtils.clamp(v, -1.4, 1.4) * f.dt
      breath = f.calm ? 0 : f.t * 0.5
      ribbon.rotation.y = 0.12 + f.mx * 0.1 - (1 - f.enter) * 0.8
      build()
    },
  }
}
