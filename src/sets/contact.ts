import * as THREE from 'three'
import { base, damp, frameCam, out, type Set3 } from '../gl/kit'
import { Ball, Pool } from '../gl/pool'

/** The liquid leaves the pool and hangs in the air, reaching for the visitor. */
export function contact(): Set3 {
  const b = base({ floor: false, fov: 30 })
  const pool = new Pool(b.scene, b.camera, { spread: 1, cell: 0.4, size: 7 })
  const ball = new Ball()
  ball.mesh.scale.setScalar(1.45)
  b.scene.add(ball.mesh)
  const drops = Array.from({ length: 7 }, (_, i) => {
    const d = new Ball(12, 40)
    d.u.uAll.value = 0
    d.u.uPull.value.w = 0
    d.mesh.scale.setScalar(0.07 + (i % 3) * 0.05)
    b.scene.add(d.mesh)
    return d
  })
  const dir = new THREE.Vector3(0, 0, 1), goal = new THREE.Vector3(), c = new THREE.Vector3()
  let burst = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.a); pool.tint(t.a); [ball, ...drops].forEach((d) => d.u.uTint.value.set(t.a)) },
    pre(r) { pool.mirror(r) },
    click() { burst = 1 },
    update(f) {
      const cam = b.camera, t = f.calm ? 0 : f.t
      cam.position.set(f.mx * 1.1, 2.3 + f.my * 0.4, 10.5)
      cam.lookAt(0, 1.75, 0)
      frameCam(cam, f.aspect, 1, 1.26)
      cam.updateMatrixWorld()
      const e = out(f.enter)
      ball.mesh.position.set(0, 0.2 + e * 2.15 + Math.sin(t * 0.8) * 0.1, 0)
      c.copy(ball.mesh.position)
      f.ray.ray.closestPointToPoint(c, goal).sub(c)
      goal.z += 1.1
      if (goal.lengthSq() < 0.01) goal.set(0, 0, 1)
      dir.x = damp(dir.x, goal.x, 5, f.dt); dir.y = damp(dir.y, goal.y, 5, f.dt); dir.z = damp(dir.z, goal.z, 5, f.dt)
      const n = dir.clone().normalize()
      ball.u.uPull.value.set(n.x, n.y, n.z, 0.34 + burst * 0.4)
      burst = damp(burst, 0, 2, f.dt)
      ball.u.uAll.value = 0.1 + burst * 0.12
      ball.u.uT.value = t
      drops.forEach((d, i) => {
        const a = t * (0.35 + i * 0.05) + i * 0.9, r = 1.95 + (i % 3) * 0.35
        d.mesh.position.set(Math.cos(a) * r, c.y + Math.sin(a * 1.3 + i) * 0.9, Math.sin(a) * r)
        d.u.uT.value = t + i
      })
      pool.magnet.set(0, 0, 0.75 * e + burst * 0.5)
      pool.update(t)
    },
  }
}
