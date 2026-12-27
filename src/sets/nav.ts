import * as THREE from 'three'
import { on, say } from '../bus'
import { base, clamp, damp, frameCam, low, mat, mesh, smooth, type Set3 } from '../gl/kit'
import { walk, type Point } from '../lib/drift'

const S = 1 / 46, X = (p: Point) => (p.x - 215) * S, Z = (p: Point) => (p.y - 138) * S
const TOP = 0.95

/** A square-cornered corridor around a path, as an outline. */
function corridor(pts: Point[], half: number) {
  const P = pts.map((p) => new THREE.Vector2(X(p), -Z(p)))
  const L: THREE.Vector2[] = [], R: THREE.Vector2[] = []
  P.forEach((p, i) => {
    const a = i ? p.clone().sub(P[i - 1]).normalize() : P[1].clone().sub(p).normalize()
    const c = i < P.length - 1 ? P[i + 1].clone().sub(p).normalize() : a.clone()
    const na = new THREE.Vector2(-a.y, a.x), nc = new THREE.Vector2(-c.y, c.x)
    const corner = i > 0 && i < P.length - 1 ? na.clone().add(nc) : na
    const cap = i === 0 ? a.clone().multiplyScalar(-1) : i === P.length - 1 ? a.clone() : new THREE.Vector2()
    L.push(p.clone().add(corner.clone().multiplyScalar(half)).add(cap.clone().multiplyScalar(half)))
    R.push(p.clone().sub(corner.clone().multiplyScalar(half)).add(cap.multiplyScalar(half)))
  })
  return [...L, ...R.reverse()]
}
const rounded = (x: number, y: number, w: number, h: number, r: number, to: THREE.Path) => {
  to.moveTo(x + r, y); to.lineTo(x + w - r, y); to.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); to.lineTo(x + w, y + h - r); to.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  to.lineTo(x + r, y + h); to.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); to.lineTo(x, y + r); to.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return to
}

export function nav(): Set3 {
  const b = base({ fov: 28, floor: 0, shadow: 0.36, area: 6.5, key: 2.1, from: [-5, 8.5, -2.5] })
  const runs = [walk(true), walk(false)]
  const china = mat('#f5f3ee', 0.24, { clearcoat: 1, clearcoatRoughness: 0.1 })
  const block = rounded(-4.95, -3.05, 9.9, 6.1, 0.55, new THREE.Shape()) as THREE.Shape
  const line = corridor(runs[0].stops, 0.3)
  const hall = new THREE.Path(line); hall.closePath(); block.holes.push(hall)
  for (const [x, y, w, h] of [[-3.0, -2.45, 2.1, 1.75], [-4.4, 1.35, 1.5, 1.1], [-0.5, -2.45, 1.45, 3.35], [2.55, 0.4, 1.9, 2.0], [2.55, -2.45, 1.9, 1.05]]) block.holes.push(rounded(x, y, w, h, 0.1, new THREE.Path()))
  const body = mesh(new THREE.ExtrudeGeometry(block, { depth: TOP - 0.12, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: low ? 2 : 4, curveSegments: 20 }).rotateX(-Math.PI / 2), china, 0, 0.1, 0)
  const floorShape = rounded(-4.95, -3.05, 9.9, 6.1, 0.55, new THREE.Shape()) as THREE.Shape
  const base2 = mesh(new THREE.ExtrudeGeometry(floorShape, { depth: 0.08, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2), china, 0, 0.02, 0)
  b.scene.add(body, base2)

  // the path really walked, poured into the corridor floor
  const wet = mat('#0a0c0f', 0.05, { clearcoat: 1 })
  const way = new THREE.CurvePath<THREE.Vector3>()
  const st = runs[0].stops.map((p) => new THREE.Vector3(X(p), 0.13, Z(p)))
  for (let i = 0; i < st.length - 1; i++) way.add(new THREE.LineCurve3(st[i], st[i + 1]))
  const trail = mesh(new THREE.TubeGeometry(way as never, 260, 0.07, 14), wet)
  trail.scale.y = 1
  b.scene.add(trail)
  const bead = mesh(new THREE.SphereGeometry(0.21, 48, 32), wet)
  b.scene.add(bead)
  for (const p of st.slice(1, -1)) b.scene.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 36), wet, p.x, 0.115, p.z))

  // where the sensors think the phone is
  const RAD = 12, SEG = low ? 260 : 520
  const pop = mat('#ff5a2b', 0.2, { clearcoat: 1, clearcoatRoughness: 0.05, emissive: '#ff5a2b', emissiveIntensity: 0.12 })
  const curves = runs.map((r) => new THREE.CatmullRomCurve3(r.guess.filter((_, i) => i % 3 === 0).filter((p, i, a) => !i || Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) > 0.6).map((p) => new THREE.Vector3(X(p), TOP + 0.22, Z(p))), false, 'centripetal'))
  const tubes = curves.map((c) => { const m = mesh(new THREE.TubeGeometry(c, SEG, 0.075, RAD), pop); b.scene.add(m); return m })
  for (const m of tubes) m.add(mesh(new THREE.SphereGeometry(0.075, 16, 12), pop, st[0].x, TOP + 0.22, st[0].z))
  const head = mesh(new THREE.SphereGeometry(0.2, 40, 28), pop), pin = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), wet)
  b.scene.add(head, pin)
  let mode = 0, k = 0, mixB = 0
  const talk = () => say('nav-status', mode ? `Left alone, it ends ${Math.round(runs[1].missMetres)} metres from the real spot.` : `Corrected at every stop, it ends within ${Math.max(1, Math.round(runs[0].missMetres))} ${Math.round(runs[0].missMetres) > 1 ? 'metres' : 'metre'}.`)
  on('drift', (el: HTMLElement) => { mode = mode ? 0 : 1; k = 0; el.setAttribute('aria-pressed', String(!mode)); talk() })
  talk()
  const v = new THREE.Vector3()
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.b, 0.62); pop.color.set(t.pop); pop.emissive.set(t.pop) },
    update(f) {
      const cam = b.camera
      cam.position.set(-1.6 + f.mx * 1.1, 9.4 + f.my * 0.5 + (1 - f.enter) * 3, 9.4 - f.enter * 0.6)
      cam.lookAt(f.aspect > 1 ? -0.2 : 0, 0.1, 0.25)
      frameCam(cam, f.aspect, 1, 2.2)
      if (f.active || f.enter > 0.6) k = f.calm ? 1 : (k + f.dt / 9.5) % 1.28
      const q = smooth(clamp(k, 0, 1)) * 0.6 + clamp(k, 0, 1) * 0.4
      mixB = mode
      tubes.forEach((m, i) => {
        m.visible = i === mixB
        m.geometry.setDrawRange(0, Math.max(1, Math.floor(q * SEG)) * RAD * 6)
      })
      const r = runs[mode], n = Math.min(r.truth.length - 1, Math.floor(q * (r.truth.length - 1)))
      bead.position.set(X(r.truth[n]), 0.24, Z(r.truth[n]))
      curves[mode].getPointAt(clamp(Math.floor(q * SEG) / SEG, 0, 1), v)
      head.position.copy(v)
      pin.position.set(v.x, TOP / 2 + 0.1, v.z); pin.scale.y = TOP
      const drop = 1 - f.enter
      body.position.y = 0.1 - drop * 0.4
    },
  }
}
