import * as THREE from 'three'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import letters from '../gl/letters.json'
import { base, calm, damp, frameCam, low, mat, out, smooth, type Set3 } from '../gl/kit'
import { Pool } from '../gl/pool'

const SIZE = 2.08

/** The name, standing in a pool of ferrofluid. The pointer is the magnet. */
export function hero(): Set3 {
  const b = base({ floor: false, fov: 28, area: 7, key: 3.6, from: [-4, 6, 9] })
  const pool = new Pool(b.scene, b.camera, { spread: 0.8, cell: 0.34, size: 6 })
  const font = new FontLoader().parse(letters as never)
  const paper = mat('#f4f3f0', 0.22, { clearcoat: 1, clearcoatRoughness: 0.08 })
  const name = new THREE.Group()
  const word = 'Raghav'
  let x = 0
  const parts = [...word].map((ch) => {
    const g = new TextGeometry(ch, { font, size: SIZE, depth: 0.7, curveSegments: low ? 8 : 18, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.06, bevelSegments: low ? 2 : 5 })
    const w = (letters.glyphs as Record<string, { ha: number }>)[ch].ha * SIZE / 1000
    g.translate(-w / 2, 0, -0.4)
    const m = new THREE.Mesh(g, paper)
    m.castShadow = m.receiveShadow = true
    m.position.x = x + w / 2
    x += w + 0.02
    name.add(m)
    return { m, v: 0, y: -3.2, kick: 0 }
  })
  name.position.x = -x / 2
  b.scene.add(name)
  const to = new THREE.Vector2(0, 2)
  let born = -1, idle = 0, power = 0, burst = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.a, 0.5); pool.tint(t.a) },
    pre(r) { pool.mirror(r) },
    click(f) {
      burst = 1
      const h = f.ray.intersectObjects(name.children)[0]
      const p = parts.find((q) => q.m === h?.object)
      if (p) p.v -= 5
    },
    update(f) {
      if (born < 0) born = f.t
      const age = calm ? 9 : f.t - born
      const cam = b.camera, tall = f.aspect < 1
      cam.position.set(f.mx * 0.9, 2.1 + f.my * 0.35 - f.leave * 0.8, 14.5 - f.leave * 4)
      cam.lookAt(f.mx * 0.15, tall ? 1 : 0.42, 0)
      frameCam(cam, f.aspect, 0, 1.74, 0.08)
      cam.updateMatrixWorld()
      parts.forEach((p, i) => {
        const go = age > 0.15 + i * 0.09
        const sink = smooth(f.leave * 1.5 - i * 0.06) * -3.4
        const goal = go ? -0.12 + sink + (f.calm ? 0 : Math.sin(f.t * 0.7 + i * 0.9) * 0.035) : -3.2
        // a damped spring, so letters overshoot as they surface
        p.v += ((goal - p.y) * 46 - p.v * 6.5) * f.dt
        p.y += p.v * f.dt
        p.m.position.y = p.y
        p.m.rotation.x = -p.v * 0.03
        p.m.rotation.y = f.mx * 0.1
      })
      idle = f.active && (f.mx || f.my) ? damp(idle, 1, 2, f.dt) : 0
      const swing = new THREE.Vector2(Math.sin(f.t * 0.45) * 3, 2.6 + Math.sin(f.t * 0.8) * 0.5)
      if (idle > 0.02) pool.hit(f.ray.ray, { x: tall ? 2.6 : 5.6, near: tall ? 5 : 5.4, far: 1.55 }, to)
      swing.lerp(to, smooth(idle))
      pool.magnet.x = damp(pool.magnet.x, swing.x, 5, f.dt)
      pool.magnet.y = damp(pool.magnet.y, swing.y, 5, f.dt)
      burst = damp(burst, 0, 2.2, f.dt)
      power = damp(power, out((age - 0.5) / 1.4) * (0.85 + burst * 0.75) * (1 - f.leave), 6, f.dt)
      pool.magnet.z = power
      pool.update(f.calm ? 0 : f.t)
    },
  }
}
