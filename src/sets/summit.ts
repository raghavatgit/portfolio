import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'
import { emit, on } from '../bus'
import { Clouds } from '../gl/clouds'
import { box, canvasTex, cyl, damp, dolly, frameCam, glow, low, mat, mesh, patch, pbr, rng, V, world, type Frame, type Set3 } from '../gl/kit'

/** Where the sun stands. The loading page raises its own sun to this same spot. */
export const SUN = V(-0.15, 0.034, -1).normalize()
export const SUN_R = 0.034
const FOV = 28, LOOK: [number, number, number] = [0, 0.42, 0]
const lens = (cam: THREE.PerspectiveCamera, aspect: number) => frameCam(cam, aspect, 1, 1.02, 0.17)

/** The sun's place on the page before the scene exists: x and y in fractions of the screen, radius in screen heights. */
export function sunOnPage(aspect: number) {
  const cam = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 200)
  cam.userData.fov = FOV
  cam.position.set(0, 0.35, 9.6); cam.lookAt(...LOOK)
  lens(cam, aspect); cam.updateMatrixWorld()
  const at = (v: THREE.Vector3) => { const p = v.clone().multiplyScalar(100).add(cam.position).project(cam); return [p.x / 2 + 0.5, 0.5 - p.y / 2] }
  const [x, y] = at(SUN), [, h] = at(V(SUN.x, 0, SUN.z))
  return { x, y, h, r: SUN_R / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))) }
}

/** The sun itself, drawn over the photographed sky so that it stands exactly where the loading page left it. */
const DISC = `const vec3 SUN=vec3(${SUN.toArray().map((n) => n.toFixed(5)).join(',')});
  vec3 air(vec3 c,vec3 d){float a=acos(clamp(dot(d,SUN),-1.,1.)),s=max(dot(d,SUN),0.);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.74)*vec3(1.05,.96,.93);c+=vec3(1.,.5,.24)*(pow(s,60.)*.12+pow(s,900.)*.8);
    return c+vec3(16.,12.,7.5)*smoothstep(${SUN_R.toFixed(4)},${(SUN_R - 0.0022).toFixed(4)},a);}`

const CLOUD = -6.2

/** A wall seen from above: a rounded rectangle, open at the front where the doors are. */
function wall(w: number, d: number, r: number, t: number, gap: number, h: number) {
  const run = (o: number) => {
    const W = w / 2 - o, D = d / 2 - o, R = Math.max(0.01, r - o), pts: THREE.Vector2[] = [new THREE.Vector2(gap / 2, -D)]
    for (const [cx, cy, a] of [[W - R, -D + R, -0.5], [W - R, D - R, 0], [-W + R, D - R, 0.5], [-W + R, -D + R, 1]])
      for (let i = 0; i <= 8; i++) { const q = (a + i / 16) * Math.PI; pts.push(new THREE.Vector2(cx + Math.cos(q) * R, cy + Math.sin(q) * R)) }
    pts.push(new THREE.Vector2(-gap / 2, -D))
    return pts
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape([...run(0), ...run(t).reverse()]), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

/** A floor with the same round corners as the walls. */
function slab(w: number, d: number, r: number, h: number) {
  const s = new THREE.Shape(), W = w / 2, D = d / 2
  s.moveTo(-W + r, -D).lineTo(W - r, -D).absarc(W - r, -D + r, r, -Math.PI / 2, 0, false).lineTo(W, D - r).absarc(W - r, D - r, r, 0, Math.PI / 2, false)
  s.lineTo(-W + r, D).absarc(-W + r, D - r, r, Math.PI / 2, Math.PI, false).lineTo(-W, -D + r).absarc(-W + r, -D + r, r, Math.PI, Math.PI * 1.5, false)
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2)
}

export function summit(): Set3 {
  const w = world({
    photo: { env: 'summit', plate: 'summit', turn: -0.0124, gain: 0.78, air: DISC }, fog: ['#d9a68c', 0.0115], env: 0.8, key: 5, keyColor: '#ffa766', from: [-5, 2.6, -9], area: 4, soft: 1.6, fov: FOV,
    fx: { ao: [0.35, 1.1], haze: 0.0016, open: 1, hazeColor: '#ffb184', dof: 0.12, con: 1.07, sat: 1.06, shadows: '#eef0ff', lights: '#fff6ec' },
  })
  const { scene, camera } = w

  const sea = new Clouds(scene, camera, { sun: SUN, time: w.u.uT, top: -2.9, base: -10, sunColor: '#ffb98a', shade: '#4d5570', sky: '#8f8aa2', haze: '#dcaa8e', hazeAt: 95 })

  // peaks that stand out of it
  const sx = new SimplexNoise({ random: rng(41) }), ridge = (x: number, y: number) => 1 - Math.abs(sx.noise(x, y))
  const rock = pbr('crag', {
    scale: 0.16, world: true, grey: 0.9, tint: '#8f9ab0', bump: 1.3, vary: 0.4,
    phys: { envMapIntensity: 0.9 },
  })
  patch(rock, {
    fColor: 'float g=fbm(vec2(vW.x+vW.z*.6,vW.y*1.5-vW.z*.35)*.5);float snow=smoothstep(.52,.68,vN.y+g*.18+(sN.b-.8)*.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.96),snow);',
    fRough: 'roughnessFactor=mix(roughnessFactor,.62,snow);',
    fNormal: 'normal=normalize(mix(normal,normalize(vNormal),snow*.75));',
  })
  const peak = (x: number, y: number, z: number, r: number, seed: number) => {
    const g = new THREE.PlaneGeometry(2, 2, low ? 64 : 150, low ? 64 : 150).rotateX(-Math.PI / 2), p = g.attributes.position, H = y - CLOUD + 1
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Z = p.getZ(i), d = Math.hypot(X, Z)
      const n = ridge(X * 1.5 + seed, Z * 1.5) * 0.6 + ridge(X * 3.4, Z * 3.4 + seed) * 0.27 + ridge(X * 8 + seed, Z * 8) * 0.1 + ridge(X * 19, Z * 19 + seed) * 0.045
      const h = 1 - Math.pow(d, 0.82) * 1.06 + (n - 0.72) * Math.min(1, d * 3.2) * 0.62, sea = 2.5 / H
      p.setXYZ(i, X * r, Math.max(-0.6, h - Math.max(0, sea - h) * 2.2) * H + CLOUD - 1, Z * r) // steep where it goes under, so the shoreline stays clean
    }
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, rock); m.position.set(x, 0, z); scene.add(m); sea.sink(m)
  }
  peak(4.6, -1.5, -24.5, 9, 3.1); peak(-21, -0.4, -66, 22, 8.7); peak(27, 5.2, -72, 30, 5.2); peak(-50, 8.6, -98, 42, 1.4); peak(4, 3.4, -116, 34, 12.6)

  const steel = mat('#8d9294', 0.34, { metalness: 0.95 }), dark = mat('#17191b', 0.55), rubber = mat('#101113', 0.8)

  // the line: down from the station behind you, over the pylon, into the cloud
  const GRIP = V(0, 2.12, 0)
  const path = new THREE.CatmullRomCurve3([V(-4.4, 4.6, 20), V(-2.1, 3.1, 9.6), GRIP, V(2.2, 0.95, -11), V(4.4, 0.3, -23), V(7, -2.6, -36), V(11.4, -9, -56)], false, 'centripetal')
  const line = new THREE.TubeGeometry(path, 220, 0.021, 8), rope = mat('#24272a', 0.5, { metalness: 0.7 })
  const back = V(3.1, 0, 0.75)
  scene.add(mesh(line, rope), mesh(line, rope, back.x, back.y, back.z))
  let home = 0
  for (let i = 0, best = 9; i <= 600; i++) { const d = path.getPointAt(i / 600).distanceTo(GRIP); if (d < best) { best = d; home = i / 600 } }

  // the pylon
  // its feet are lost in the cloud
  const pyl = new THREE.Group(), iron = patch(mat('#3c4144', 0.5, { metalness: 0.8, transparent: true }), { fColor: 'diffuseColor.a*=smoothstep(-3.,-1.5,vW.y+.5*snoise(vW.xy*.9));' })
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material = iron) => { const o = mesh(cyl(r, a.distanceTo(b), 8), m); o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return o }
  const leg = (k: number, y: number) => { const s = THREE.MathUtils.lerp(0.24, 0.72, -y / 3.1); return V([1, 1, -1, -1][k % 4] * s, y, [1, -1, -1, 1][k % 4] * s) }
  for (let k = 0; k < 4; k++) {
    pyl.add(rod(leg(k, 0), leg(k, -3.1), 0.045))
    for (let j = 0; j < 4; j++) { const a = -j * 0.775, b = a - 0.775; pyl.add(rod(leg(k, a), leg(k + 1, b), 0.02), rod(leg(k + 1, a), leg(k, b), 0.02), rod(leg(k, b), leg(k + 1, b), 0.024)) }
  }
  pyl.add(mesh(box(4.3, 0.17, 0.3), iron, 1.55, 0.06, 0))
  for (const x of [0, back.x]) for (let i = 0; i < 4; i++) { const s = mesh(cyl(0.12, 0.07, 18), dark, x, 0.2, -0.45 + i * 0.3); s.rotation.z = Math.PI / 2; pyl.add(s) }
  pyl.position.set(4.4, 0.02, -23); pyl.rotation.y = -0.2
  scene.add(pyl)

  // the cabin hangs from its grip, so it swings the way a real one does
  const paint = mat('#1a7a70', 0.42, { clearcoat: 1, clearcoatRoughness: 0.06 }), cream = mat('#eee6d3', 0.36, { clearcoat: 0.8 }), chrome = mat('#d9dcdc', 0.16, { metalness: 1 })
  const glass = mat('#dfeaea', 0.05, { transparent: true, opacity: 0.2, metalness: 0.1, envMapIntensity: 1.9, side: THREE.DoubleSide, depthWrite: false })
  const wood = pbr('oak', { scale: 1.1, tint: '#c98d5c', turn: true, phys: { clearcoat: 0.4 } })
  const W = 1.95, D = 1.36, F = -2.98, GAP = 0.78
  const cabin = new THREE.Group(), car = new THREE.Group()
  cabin.add(car)
  const at = (y: number, g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const o = mesh(g, m, 0, F + y, 0, shadow); car.add(o); return o }
  at(-0.05, wall(W + 0.05, D + 0.05, 0.3, 0.12, 0.001, 0.09), rubber)
  at(0, slab(W - 0.04, D - 0.04, 0.26, 0.05), wood)
  at(0.04, wall(W, D, 0.28, 0.05, GAP, 0.72), paint)
  at(0.75, wall(W + 0.022, D + 0.022, 0.29, 0.07, GAP, 0.03), chrome)
  at(0.78, wall(W - 0.02, D - 0.02, 0.27, 0.012, GAP, 0.7), glass, false)
  at(1.47, wall(W, D, 0.28, 0.06, 0.001, 0.2), cream)
  for (const [x, z] of [[0.74, 0.66], [-0.74, 0.66], [0.955, 0.36], [-0.955, 0.36], [0.955, -0.36], [-0.955, -0.36], [0.74, -0.66], [-0.74, -0.66], [0, -0.665]]) car.add(mesh(new RoundedBoxGeometry(0.045, 0.72, 0.045, 2, 0.015), cream, x, F + 1.13, z))
  for (const x of [-1, 1]) car.add(mesh(new RoundedBoxGeometry(0.045, 1.46, 0.07, 2, 0.015), chrome, x * (GAP / 2 + 0.01), F + 0.77, D / 2 - 0.02))
  car.add(mesh(new RoundedBoxGeometry(W + 0.14, 0.13, D + 0.14, 6, 0.06), cream, 0, F + 1.72, 0), mesh(new RoundedBoxGeometry(W - 0.36, 0.1, D - 0.34, 5, 0.045), paint, 0, F + 1.81, 0))
  // inside: benches, a rail, a lamp
  car.add(mesh(new RoundedBoxGeometry(W - 0.24, 0.05, 0.32, 3, 0.02), wood, 0, F + 0.42, -0.43), mesh(new RoundedBoxGeometry(W - 0.24, 0.26, 0.04, 3, 0.015), wood, 0, F + 0.64, -0.6))
  for (const x of [-0.7, 0, 0.7]) car.add(mesh(cyl(0.014, 0.4, 8), steel, x, F + 0.22, -0.4))
  car.add(mesh(cyl(0.012, 1.42, 10), chrome, 0.42, F + 0.76, 0.12), mesh(cyl(0.012, 1.42, 10), chrome, -0.42, F + 0.76, 0.12))
  const bulb = glow('#ffc886', 2.4), lamp = mesh(new THREE.CapsuleGeometry(0.055, 0.8, 6, 16), bulb, 0, F + 1.55, 0, false)
  lamp.rotation.z = Math.PI / 2; lamp.scale.z = 1.6
  const warm = new THREE.PointLight('#ffb56b', 5, 4.5, 1.7); warm.position.set(0, F + 1.3, 0.05)
  car.add(lamp, warm)
  // where it goes
  const board = canvasTex(640, 120, (c, bw, bh) => { c.fillStyle = '#0f1113'; c.fillRect(0, 0, bw, bh); c.fillStyle = '#ffd9a0'; c.font = '400 66px "BBH Hegarty", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('To the lake', bw / 2, bh / 2 + 4) })
  const face = new THREE.MeshBasicMaterial({ map: board }); face.color.setScalar(1.25)
  car.add(mesh(new RoundedBoxGeometry(1, 0.215, 0.05, 3, 0.02), dark, 0, F + 1.57, D / 2 + 0.022), mesh(new THREE.PlaneGeometry(0.95, 0.178), face, 0, F + 1.57, D / 2 + 0.0485, false))
  // doors
  const doors = [-1, 1].map((s) => {
    const g = new THREE.Group(), dw = GAP / 2 - 0.004
    g.add(mesh(new RoundedBoxGeometry(dw, 0.7, 0.035, 3, 0.012), paint, 0, 0.4, 0), mesh(box(dw, 0.022, 0.044), chrome, 0, 0.76, 0), mesh(box(dw - 0.05, 0.66, 0.01), glass, 0, 1.12, 0, false))
    for (const x of [-1, 1]) g.add(mesh(box(0.028, 0.7, 0.035), cream, x * (dw / 2 - 0.014), 1.12, 0))
    g.add(mesh(box(dw, 0.028, 0.035), cream, 0, 1.46, 0), mesh(new THREE.CapsuleGeometry(0.011, 0.2, 4, 10), chrome, -s * (dw / 2 - 0.05), 0.62, 0.034))
    g.position.set(s * GAP / 4, F, D / 2 + 0.024)
    car.add(g)
    return g
  })
  // hanger and grip
  const hub = V(0, F + 2.36, 0)
  for (const x of [-1, 1]) for (const z of [-1, 1]) car.add(rod(V(x * 0.6, F + 1.84, z * 0.34), hub, 0.024, steel))
  car.add(rod(hub, V(0, -0.16, 0), 0.045, steel), mesh(new THREE.SphereGeometry(0.085, 20, 14), steel, hub.x, hub.y, hub.z))
  const truck = new THREE.Group()
  truck.add(mesh(new RoundedBoxGeometry(0.07, 0.2, 0.98, 3, 0.02), paint, 0.085, -0.02, 0), mesh(new RoundedBoxGeometry(0.07, 0.2, 0.98, 3, 0.02), paint, -0.085, -0.02, 0))
  const wheels = [-0.36, -0.12, 0.12, 0.36].map((z) => { const o = mesh(cyl(0.095, 0.075, 24).rotateZ(Math.PI / 2), rubber, 0, 0.112, z); o.add(mesh(cyl(0.035, 0.24, 12).rotateZ(Math.PI / 2), chrome)); truck.add(o); return o })
  cabin.add(truck)
  scene.add(cabin)

  // two more on the way, too far off to need insides
  const far = [0.575, 0.53].map((k) => {
    const g = new THREE.Group()
    g.add(mesh(new RoundedBoxGeometry(W, 0.74, D, 3, 0.2), paint, 0, F + 0.4, 0), mesh(new RoundedBoxGeometry(W - 0.05, 0.74, D - 0.05, 3, 0.18), mat('#6b5a48', 0.12, { emissive: '#ffb56b', emissiveIntensity: 0.22 }), 0, F + 1.1, 0), mesh(new RoundedBoxGeometry(W + 0.1, 0.2, D + 0.1, 3, 0.08), cream, 0, F + 1.66, 0), rod(V(0, F + 1.7, 0), V(0, 0, 0), 0.05, steel), mesh(box(0.2, 0.2, 0.9), dark))
    g.userData.k = k; scene.add(g); sea.sink(g)
    return g
  })

  const p = V(), q = V()
  const place = (o: THREE.Object3D, k: number, add?: THREE.Vector3) => { path.getPointAt(((k % 1) + 1) % 1, p); o.position.copy(p); if (add) o.position.add(add) }
  let open = 0, ask = false, over = false, roll = 0, was = home
  on('board', (v) => (ask = v))
  return {
    scene, camera,
    update(f: Frame) {
      w.u.uT.value = f.calm ? 0 : f.t
      lens(camera, f.aspect)
      // scrolling pays out the line: the cabin goes first, and you follow it down
      const s = f.enter < 1 || f.calm ? 0 : f.hold * 0.45 + f.leave
      dolly(camera, f, [[-1, [0, 0.35, 9.6], LOOK], [0, [0, 0.35, 9.6], LOOK], [1, [0.12, -0.75, 6.3], [0.3, -0.85, -1]], [2, [1.2, -4.6, 4.2], [2.4, -5.2, -8]]], 0.32)
      const k = home + s * s * 0.115 + s * 0.012
      place(cabin, k)
      path.getTangentAt(k, q)
      const g = f.calm ? 0 : 1
      truck.rotation.set(Math.asin(q.y), Math.atan2(-q.x, -q.z), 0, 'YXZ')
      roll += (k - was) * 900; was = k
      for (const o of wheels) o.rotation.x = roll
      car.rotation.set((0.018 * Math.sin(f.t * 0.83) - s * 0.07 + f.my * 0.02) * g, 0.4 + (0.03 * Math.sin(f.t * 0.31) + f.mx * 0.07) * g, (0.021 * Math.sin(f.t * 0.67 + 1) + f.mx * 0.028) * g)
      if (f.active) { over = f.ray.intersectObject(car, true).length > 0; emit('cursor', over) } else over = false
      open = damp(open, (over || ask) && s < 0.02 ? 1 : 0, 5, f.dt || 1)
      doors.forEach((d, i) => (d.position.x = (i ? 1 : -1) * (GAP / 4 + open * (GAP / 2 - 0.03))))
      warm.intensity = 5 + open * 4; bulb.color.set('#ffc886').multiplyScalar(2.4 + open)
      far.forEach((o, i) => { place(o, o.userData.k + (i ? -1 : 1) * f.t * 0.0016 * g, i ? back : undefined); o.rotation.y = -0.2 })
    },
    pre: (r) => sea.pre(r),
    click() { if (over) emit('go', 1) },
  }
}
