import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { on } from '../bus'
import { base, canvasTex, damp, frameCam, mat, mesh, type Set3 } from '../gl/kit'
import { Record } from '../ui/sound'

/** Three covers, drawn here. Each lights the room in its own colours. */
const COVERS: { a: string; b: string; draw: (c: CanvasRenderingContext2D, s: number) => void }[] = [
  { a: '#ff3d2e', b: '#ffb52e', draw(c, s) {
    c.fillStyle = '#ffb52e'; c.fillRect(0, 0, s, s)
    for (let i = 9; i > 0; i--) { c.fillStyle = i % 2 ? '#e8321f' : '#ffe3b0'; c.beginPath(); c.arc(s * 0.5, s * 0.92, i * s * 0.088, 0, 7); c.fill() }
    c.fillStyle = '#1d0f2b'; c.beginPath(); c.moveTo(0, s)
    for (let x = 0; x <= s; x += 4) c.lineTo(x, s * 0.82 + Math.sin(x * 0.012) * s * 0.05 + Math.sin(x * 0.04) * s * 0.012)
    c.lineTo(s, s); c.fill()
  } },
  { a: '#1fc7a6', b: '#2f6bff', draw(c, s) {
    c.fillStyle = '#0c1f4a'; c.fillRect(0, 0, s, s)
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `hsl(${165 + i * 2.6} 82% ${62 - i * 0.7}%)`; c.lineWidth = s * 0.017; c.beginPath()
      for (let x = -10; x <= s + 10; x += 6) { const e = Math.exp(-(((x - s * 0.5) / (s * 0.22)) ** 2)); c.lineTo(x, s * (0.12 + i * 0.034) - e * s * 0.13 * Math.abs(Math.sin(i * 1.7 + x * 0.016)) ) }
      c.stroke()
    }
  } },
  { a: '#ff4fa0', b: '#8b5bff', draw(c, s) {
    c.fillStyle = '#f7d9e6'; c.fillRect(0, 0, s, s)
    const p: [string, number, number, number][] = [['#7a3cff', 0.32, 0.36, 0.3], ['#ff3f8e', 0.66, 0.44, 0.27], ['#1b1030', 0.45, 0.7, 0.24], ['#ffc24a', 0.74, 0.76, 0.13]]
    for (const [col, x, y, r] of p) { c.fillStyle = col; c.beginPath(); for (let a = 0; a <= 6.3; a += 0.05) { const q = r * (1 + 0.16 * Math.sin(a * 3 + x * 9) + 0.07 * Math.sin(a * 5)); c.lineTo(s * (x + Math.cos(a) * q), s * (y + Math.sin(a) * q)) } c.fill() }
  } },
]

export function ytm(): Set3 {
  const b = base({ fov: 27, floor: 0, shadow: 0.55, area: 5, key: 1, from: [-3, 8, 4] })
  const rig = new THREE.Group(); b.scene.add(rig)
  const body = mat('#e9e6df', 0.3, { clearcoat: 1, clearcoatRoughness: 0.12 }), steel = mat('#dadde0', 0.18, { metalness: 1 }), black = mat('#0b0c0e', 0.4)
  rig.add(mesh(new RoundedBoxGeometry(5, 0.5, 3.7, 6, 0.13), body, 0, 0.42, 0))
  for (const [x, z] of [[-2, -1.4], [2, -1.4], [-2, 1.4], [2, 1.4]]) rig.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 32), black, x, 0.09, z))
  const deck = new THREE.Group(); deck.position.set(-0.6, 0.67, 0); rig.add(deck)
  deck.add(mesh(new THREE.CylinderGeometry(1.66, 1.7, 0.13, 128), steel, 0, 0.07, 0))
  const spin = new THREE.Group(); spin.position.y = 0.14; deck.add(spin)

  // vinyl: polar uvs make the shine run across the grooves, as on a real record
  const ring = (r0: number, r1: number, y: number, m: THREE.Material) => {
    const n = 220, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
    for (let i = 0; i <= n; i++) for (const r of [r0, r1]) { const a = (i / n) * Math.PI * 2; pos.push(Math.cos(a) * r, y, -Math.sin(a) * r); nor.push(0, 1, 0); uv.push((i / n) * 12, r) }
    for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    return mesh(g, m)
  }
  const wax = mat('#08090b', 0.34, { anisotropy: 0.95, anisotropyRotation: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, specularIntensity: 1 })
  const gap = mat('#050607', 0.12)
  spin.add(mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.035, 160), gap, 0, 0.018, 0))
  const bands = [0.6, 0.83, 1.06, 1.24, 1.42, 1.55]
  for (let i = 0; i < bands.length - 1; i++) spin.add(ring(bands[i] + 0.012, bands[i + 1] - 0.006, 0.0365, wax))
  let now = 0
  const art = COVERS.map((c) => canvasTex(768, 768, (g, s) => c.draw(g, s)))
  const label = mat('#ffffff', 0.5, { map: art[0] }), sleeve = mat('#ffffff', 0.42, { map: art[0], emissive: '#ffffff', emissiveMap: art[0], emissiveIntensity: 0.42 })
  spin.add(mesh(new THREE.CircleGeometry(0.55, 64).rotateX(-Math.PI / 2), label, 0, 0.038, 0), mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 20), steel, 0, 0.08, 0))

  // sleeve, leaning at the back
  const card = new THREE.Group(); card.position.set(-0.75, 0.67, -1.25); card.rotation.x = -0.16; rig.add(card)
  const flip = new THREE.Group(); flip.position.y = 1.36; card.add(flip)
  flip.add(mesh(new RoundedBoxGeometry(2.7, 2.7, 0.06, 3, 0.02), body))
  const face = mesh(new THREE.PlaneGeometry(2.66, 2.66), sleeve, 0, 0, 0.032); face.castShadow = false; flip.add(face)

  // tonearm
  const arm = new THREE.Group(); arm.position.set(1.72, 0.67, -1.12); rig.add(arm)
  arm.add(mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.14, 48), steel, 0, 0.07, 0), mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.36, 32), black, 0, 0.26, 0))
  const reach = new THREE.Group(); reach.position.y = 0.42; arm.add(reach)
  const tube = new THREE.CatmullRomCurve3([[0, 0, -0.55], [0, 0, 0], [0.04, 0.02, 0.9], [-0.02, -0.02, 1.7], [-0.2, -0.13, 2.1]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
  const headshell = mesh(new RoundedBoxGeometry(0.17, 0.09, 0.4, 3, 0.03), black, -0.3, -0.17, 2.25); headshell.rotation.y = -0.45
  reach.add(mesh(new THREE.TubeGeometry(tube, 60, 0.032, 14), steel), mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.27, 36).rotateX(Math.PI / 2), steel, 0, 0, -0.6), headshell)
  // knobs
  const knob = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 48), steel, 1.95, 0.75, 1.35)
  const lamp = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff5a2b', emissiveIntensity: 3 })
  rig.add(knob, mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20), lamp, 1.5, 0.68, 1.35))

  const la = new THREE.PointLight('#fff', 30, 14, 1.8), lb = new THREE.PointLight('#fff', 30, 14, 1.8)
  la.position.set(-3.6, 2.4, 1.4); lb.position.set(3.4, 2.6, 0.2)
  const wall = new THREE.PointLight('#fff', 30, 14, 1.6); wall.position.set(-0.7, 1.5, -2.4)
  b.scene.add(la, lb, wall)

  const rec = new Record(0), btn = document.querySelector('[data-act=play] span')!
  const set = (p: boolean) => { if (p) rec.play(); else rec.stop(); btn.textContent = p ? 'Pause the record' : 'Play the record' }
  on('play', () => set(!rec.playing))
  let turn = 0
  on('cover', () => { now = (now + 1) % 3; turn = 1; if (rec.playing) { rec.stop(); rec.tune = now; rec.play() } else rec.tune = now })
  on('chapter', (i: number) => { if (i !== 6 && rec.playing) set(false) })
  const ca = new THREE.Color(COVERS[0].a), cb = new THREE.Color(COVERS[0].b), tmp = new THREE.Color()
  let speed = 0.6, swing = 0, beat = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.d, 0.34) },
    update(f) {
      const cam = b.camera
      cam.position.set(-1.6 + f.mx * 1.3, 5.4 + f.my * 0.5, 9.8 + (1 - f.enter) * 3)
      cam.lookAt(f.aspect > 1 ? 0.45 : 0, 1.05, -0.1)
      frameCam(cam, f.aspect, -1, 1.46)
      rig.rotation.y = 0.16 + f.mx * 0.08 - (1 - f.enter) * 0.6
      beat = rec.read()
      speed = damp(speed, rec.playing ? 3.49 : 0.35, 2.4, f.dt)
      if (!f.calm || rec.playing) spin.rotation.y -= speed * f.dt
      swing = damp(swing, rec.playing ? 1 : 0, 3, f.dt)
      reach.rotation.y = 0.14 - swing * 0.52 - (rec.playing ? Math.sin(f.t * 1.75) * 0.004 : 0)
      reach.rotation.x = (1 - swing) * -0.03
      turn = damp(turn, 0, 5, f.dt)
      flip.rotation.y = turn * Math.PI * 2
      if (turn < 0.75 && sleeve.map !== art[now]) { sleeve.map = sleeve.emissiveMap = label.map = art[now] }
      ca.lerp(tmp.set(COVERS[now].a), 1 - Math.exp(-4 * f.dt)); cb.lerp(tmp.set(COVERS[now].b), 1 - Math.exp(-4 * f.dt))
      const glow = 0.8 + beat * 2.4
      la.color.copy(ca); lb.color.copy(cb); wall.color.copy(ca)
      la.intensity = 34 * glow; lb.intensity = 30 * glow; wall.intensity = 24 * glow
      lamp.emissiveIntensity = rec.playing ? 6 : 1.2
      flip.scale.setScalar(1 + beat * 0.04)
    },
  }
}
