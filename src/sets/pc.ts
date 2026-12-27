import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { on, say } from '../bus'
import { base, damp, frameCam, low, mat, mesh, rng, smooth, type Set3 } from '../gl/kit'

/** The cooler inside a gaming PC. Cleaning blows the dust off and lets the fan run. */
export function pc(): Set3 {
  const b = base({ fov: 27, floor: 0, shadow: 0.4, area: 5, key: 2.8, from: [-4, 7, 6] })
  const rig = new THREE.Group()
  b.scene.add(rig)
  const alu = mat('#d5d9dc', 0.24, { metalness: 1 }), copper = mat('#d9793f', 0.16, { metalness: 1 }), black = mat('#111418', 0.34, { clearcoat: 0.7, clearcoatRoughness: 0.25 })

  // fins
  const plate = new THREE.Shape()
  plate.moveTo(-1.5, -0.62)
  for (let i = 0; i < 10; i++) plate.lineTo(-1.5 + (i + 0.5) * 0.3, i % 2 ? -0.62 : -0.54)
  plate.lineTo(1.5, -0.62); plate.lineTo(1.5, 0.62)
  for (let i = 9; i >= 0; i--) plate.lineTo(-1.5 + (i + 0.5) * 0.3, i % 2 ? 0.62 : 0.54)
  plate.lineTo(-1.5, 0.62)
  const N = 46
  const fins = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(plate, { depth: 0.016, bevelEnabled: false }).rotateX(Math.PI / 2), alu, N), o = new THREE.Object3D()
  for (let i = 0; i < N; i++) { o.position.set(0, 0.95 + i * 0.066, -0.35); o.updateMatrix(); fins.setMatrixAt(i, o.matrix) }
  fins.castShadow = fins.receiveShadow = true
  const cap = mesh(new RoundedBoxGeometry(3.06, 0.09, 1.3, 4, 0.04), black, 0, 4.04, -0.35)
  rig.add(fins, cap)
  // heat pipes run up through the fins and bend into the base
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, k = i % 3, x = s * (0.45 + k * 0.4), z = -0.35 + (k - 1) * 0.3
    const c = new THREE.CatmullRomCurve3([[s * 0.1, 0.24, z], [x * 0.55, 0.25, z], [x * 0.95, 0.42, z], [x, 0.85, z], [x, 2.4, z], [x, 4.12, z]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
    rig.add(mesh(new THREE.TubeGeometry(c, 90, 0.082, 18), copper), mesh(new THREE.SphereGeometry(0.082, 18, 12), copper, x, 4.12, z))
  }
  rig.add(mesh(new RoundedBoxGeometry(1.25, 0.34, 1.05, 4, 0.05), copper, 0, 0.2, -0.35), mesh(new RoundedBoxGeometry(1.32, 0.1, 1.12, 4, 0.04), alu, 0, 0.4, -0.35))

  // fan
  const fan = new THREE.Group(); fan.position.set(0, 2.45, 0.62); rig.add(fan)
  const sq = new THREE.Shape(), R = 1.36, hw = 1.5, rr = 0.24
  sq.moveTo(-hw + rr, -hw); sq.lineTo(hw - rr, -hw); sq.absarc(hw - rr, -hw + rr, rr, -Math.PI / 2, 0, false); sq.lineTo(hw, hw - rr); sq.absarc(hw - rr, hw - rr, rr, 0, Math.PI / 2, false)
  sq.lineTo(-hw + rr, hw); sq.absarc(-hw + rr, hw - rr, rr, Math.PI / 2, Math.PI, false); sq.lineTo(-hw, -hw + rr); sq.absarc(-hw + rr, -hw + rr, rr, Math.PI, Math.PI * 1.5, false)
  const bore = new THREE.Path(); bore.absarc(0, 0, R, 0, Math.PI * 2, true); sq.holes.push(bore)
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = new THREE.Path(); h.absarc(x * 1.29, y * 1.29, 0.085, 0, Math.PI * 2, true); sq.holes.push(h) }
  fan.add(mesh(new THREE.ExtrudeGeometry(sq, { depth: 0.5, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 48 }), black, 0, 0, -0.25))
  const pop = mat('#ff5a2b', 0.3, { clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide })
  const blade = new THREE.PlaneGeometry(1, 1, 22, 12), p = blade.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const r = 0.4 + (p.getX(i) + 0.5) * 0.9, q = (r - 0.4) / 0.9, w = p.getY(i)
    const a = w * (0.92 - q * 0.22) + q * 0.6
    p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, w * (0.42 - q * 0.12) + 0.03 * Math.sin(w * 3))
  }
  blade.computeVertexNormals()
  const all: THREE.BufferGeometry[] = []
  for (let i = 0; i < 9; i++) all.push(blade.clone().rotateZ((i / 9) * Math.PI * 2))
  const spin = new THREE.Group()
  spin.add(mesh(mergeGeometries(all)!, pop), mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.38, 56).rotateX(Math.PI / 2), black), mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 56).rotateX(Math.PI / 2), alu, 0, 0, 0.2))
  // a mark off centre, so the turning shows
  spin.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24).rotateX(Math.PI / 2), pop, 0.2, 0, 0.21))
  fan.add(spin)

  // dust: clumps that sit on every edge until they are blown away
  const fluff = new THREE.IcosahedronGeometry(0.03, 1), fp = fluff.getAttribute('position')
  for (let i = 0; i < fp.count; i++) { const k = 0.62 + 0.75 * Math.abs(Math.sin(fp.getX(i) * 311 + fp.getY(i) * 173 + fp.getZ(i) * 97)); fp.setXYZ(i, fp.getX(i) * k * 1.5, fp.getY(i) * k * 0.8, fp.getZ(i) * k) }
  fluff.computeVertexNormals()
  const DN = low ? 2600 : 7000, rnd = rng(31), dust = new THREE.InstancedMesh(fluff, mat('#8a8178', 1, { envMapIntensity: 0.6 }), DN)
  const home: THREE.Vector3[] = [], vel: THREE.Vector3[] = [], size: number[] = []
  for (let i = 0; i < DN; i++) {
    const k = rnd(), v = new THREE.Vector3()
    if (k < 0.42) { const r = 0.45 + Math.sqrt(rnd()) * 0.86, a = (Math.floor(rnd() * 9) + rnd() ** 2.2) * 0.698 + r * 0.6; v.set(Math.cos(a) * r, 2.45 + Math.sin(a) * r, 0.68 + rnd() * 0.17) }
    else if (k < 0.62) v.set((rnd() - 0.5) * 2.9, 0.5 + rnd() * 0.12, 0.45 + rnd() * 0.4)
    else if (k < 0.8) v.set((rnd() - 0.5) * 3, 4.1, -0.35 + (rnd() - 0.5) * 1.2)
    else if (k < 0.92) v.set((rnd() - 0.5) * 2.9, 3.98, 0.4 + rnd() * 0.46)
    else v.set((rnd() - 0.5) * 3.8, 0.03, 0.5 + rnd() * 1.5)
    home.push(v); size.push(0.22 + rnd() ** 4 * 1.25)
    vel.push(new THREE.Vector3((rnd() - 0.5) * 5 + Math.sign(v.x) * 2.4, 1 + rnd() * 4.4, 3 + rnd() * 6.5))
  }
  dust.castShadow = true; dust.receiveShadow = true; dust.frustumCulled = false
  rig.add(dust)

  let clean = false, blow = 0, speed = 0.8, ang = 0, back = 1, dirty = true
  on('tune', (el: HTMLElement) => {
    clean = !clean; dirty = true
    if (clean) blow = 0.0001; else back = 0
    el.querySelector('span')!.textContent = clean ? 'Undo everything' : 'Clean and tune'
    say('pc-status', clean ? 'Clean, and running faster. Every change is in the log.' : 'Everything is back the way it was.')
  })
  const m = new THREE.Vector3()
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.a, 0.85); pop.color.set(t.b) },
    update(f) {
      const cam = b.camera
      cam.position.set(-3.3 + f.mx * 1.2, 3.3 + f.my * 0.5, 12.4 + (1 - f.enter) * 3)
      cam.lookAt(0, 2.12, 0)
      frameCam(cam, f.aspect, 1, 0.8)
      rig.rotation.y = -0.12 + f.mx * 0.12 - (1 - f.enter) * 0.9
      speed = damp(speed, clean ? 17 : 1.1, clean ? 0.9 : 1.6, f.dt)
      ang += (f.calm ? 0 : speed) * f.dt
      spin.rotation.z = -ang
      if (clean && blow < 4) blow += f.dt
      if (!clean && back < 1) back = Math.min(1, back + f.dt / 1.6)
      if (dirty || (clean && blow < 4) || (!clean && back < 1)) {
        dirty = (clean && blow < 4) || (!clean && back < 1)
        for (let i = 0; i < DN; i++) {
          const h = home[i], lag = (i % 97) / 97
          if (clean) {
            const t = Math.max(0, blow - lag * 0.6)
            m.copy(vel[i]).multiplyScalar((1 - Math.exp(-t * 1.5)) / 1.5)
            o.position.copy(h).add(m); o.position.y -= t * t * 0.35
            o.scale.setScalar(size[i] * (1 - smooth((t - 0.6) / 1.6)))
          } else {
            const q = smooth(back * 1.6 - lag * 0.6)
            o.position.copy(h); o.position.y += (1 - q) * 1.6; o.scale.setScalar(size[i] * q)
          }
          o.rotation.set(i, i * 2, 0); o.updateMatrix(); dust.setMatrixAt(i, o.matrix)
        }
        dust.instanceMatrix.needsUpdate = true
      }
    },
  }
}
