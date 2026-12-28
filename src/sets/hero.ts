import * as THREE from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import data from '../gl/letters.json'
import { emit } from '../bus'
import { box, canvasTex, cyl, damp, font, frameCam, glow, mat, mesh, model, patch, pbr, rng, span, through, V, world, type Frame, type Set3 } from '../gl/kit'
import { Water } from '../gl/water'

export function hero(): Set3 {
  const w = world({
    photo: { env: 'lake', plate: 'lake', turn: 0.085, gain: 0.72 }, fog: ['#8f979b', 0.014], env: 0.85, key: 3.6, keyColor: '#ffdcbc', from: [-8, 4.2, -3.4], area: 6.5, soft: 2.4, fov: 26,
    fx: { ao: [0.4, 1.2], haze: 0.012, open: 0.55, hazeColor: '#dfe3e6', dof: 0.35, con: 1.08, sat: 1.12, shadows: '#f4f4fa', lights: '#fff1dc' },
  })
  const { scene, camera } = w
  const water = new Water(scene, camera, { deep: '#0d191c', fog: scene.fog as THREE.FogExp2 })

  const f = new Font(data as never)
  // cut from the same rock as the shore: dry above, dark and shining where the lake has been
  const stone = patch(pbr('rock', { scale: 0.42, grey: 0.8, tint: '#7b8184', bump: 1.25, rough: 0.95, vary: 0.35, world: true }), {
    fColor: `float line=.13+.05*snoise(vW.xz*2.3)+.02*snoise(vW.xy*9.);float wet=smoothstep(line+.05,line-.05,vW.y),moss=smoothstep(.1,.7,fbm(vW.xy*1.4+vW.z)+vN.y*.8-.25);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.78,.36),moss*.7);diffuseColor.rgb*=1.-.62*wet;`,
    fRough: `roughnessFactor=mix(roughnessFactor,.2,wet);`,
  })
  // stones that stand out of the shallows
  for (const [x, z, k, ry, y] of [[-4.5, 1.5, 0.42, 0.4, -0.08], [4.75, 1.1, 0.5, 2.1, -0.12], [3.7, 2.7, 0.2, 4.2, -0.05], [-6.4, -2.6, 0.9, 1.1, -0.2], [7.6, -4.5, 1.25, 5.1, -0.3]]) {
    const b = model('boulder', { tint: '#8d9290', bump: 1.2 })
    b.position.set(x, y, z); b.rotation.y = ry; b.scale.setScalar(k); scene.add(b)
  }
  const row = new THREE.Group()
  const letters = [...'Raghav'].map((c) => {
    const g = new TextGeometry(c, { font: f, size: 1.42, depth: 0.42, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 3 })
    g.computeBoundingBox()
    // nothing goes under: the g stands on its tail
    g.translate(0, -g.boundingBox!.min.y - 0.012, 0)
    g.computeBoundingBox()
    const m = mesh(g, stone), l = new THREE.Group()
    l.add(m)
    row.add(l)
    return { l, m, w: g.boundingBox!.max.x - g.boundingBox!.min.x, x0: g.boundingBox!.min.x, h: g.boundingBox!.max.y }
  })
  scene.add(row)

  // a piece of each project, built into the letters
  const r = rng(7)
  const parts: { hit: THREE.Object3D; to: number; run(f: Frame, over: number): void; over: number }[] = []
  const part = (n: number, to: number, build: (g: THREE.Group, L: (typeof letters)[0]) => (f: Frame, over: number) => void) => {
    const g = new THREE.Group(), L = letters[n]
    L.l.add(g)
    const run = build(g, L)
    parts.push({ hit: L.l, to, run, over: 0 })
  }
  const steel = mat('#c9ccca', 0.32, { metalness: 0.9 }), dark = mat('#15181a', 0.5)
  // R: a relay mast
  part(0, 3, (g, L) => {
    const x = L.x0 + 0.32
    const mast = mesh(cyl(0.012, 0.62, 10), steel, x, L.h + 0.31, 0.21)
    g.add(mast)
    for (const [y, l] of [[0.24, 0.22], [0.36, 0.17], [0.47, 0.12]]) g.add(mesh(box(l, 0.012, 0.012), steel, x, L.h + y, 0.21))
    const red = glow('#ff3b22', 1), lamp = mesh(new THREE.SphereGeometry(0.028, 16, 12), red, x, L.h + 0.64, 0.21, false)
    g.add(lamp)
    return (f, o) => { const k = Math.pow(Math.max(0, Math.sin(f.t * 2.1)), 6) * 5 + 0.5 + o * 4; red.color.set('#ff3b22').multiplyScalar(k) }
  })
  // a: a screen that keeps a window to itself
  part(1, 2, (g, L) => {
    const t = canvasTex(320, 180, (c, W, H) => {
      c.fillStyle = '#eef0ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8cfcf'; c.fillRect(0, 0, W, 22)
      c.fillStyle = '#2f5d62'; c.fillRect(20, 40, 150, 118); c.fillStyle = '#fff'; c.fillRect(34, 56, 90, 10); c.fillRect(34, 76, 118, 10); c.fillRect(34, 96, 70, 10)
      c.setLineDash([9, 8]); c.strokeStyle = '#8f9a9a'; c.lineWidth = 3; c.strokeRect(190, 40, 110, 118)
    })
    const s = new THREE.MeshBasicMaterial({ map: t })
    const p = new THREE.Group()
    p.add(mesh(box(0.5, 0.3, 0.025), dark), mesh(new THREE.PlaneGeometry(0.48, 0.27), s, 0, 0, 0.0135, false), mesh(cyl(0.012, 0.16, 8), steel, 0, -0.22, 0))
    p.position.set(L.x0 + L.w * 0.46, L.h + 0.3, 0.2); p.rotation.y = -0.18
    g.add(p)
    return (_, o) => s.color.setScalar(0.85 + o * 0.5)
  })
  // g: the level of a song
  part(2, 7, (g, L) => {
    const bars = Array.from({ length: 9 }, (_, i) => {
      const b = mesh(new THREE.CapsuleGeometry(0.026, 1, 6, 12), mat('#e4573a', 0.42), L.x0 + L.w * 0.2 + i * 0.09, L.h, 0.21)
      g.add(b)
      return b
    })
    return (f, o) => bars.forEach((b, i) => {
      const h = 0.06 + (0.07 + o * 0.1) * (1 + Math.sin(f.t * (1.7 + (i % 4) * 0.55) + i * 1.9)) + 0.03 * Math.sin(f.t * 3.1 + i)
      b.scale.y = damp(b.scale.y, h, 10, f.dt || 1); b.position.y = L.h + b.scale.y * 0.5 + 0.02
    })
  })
  // h: its arch is a tunnel
  part(3, 4, (g, L) => {
    const car = new THREE.Group(), paint = mat('#e9e6de', 0.3, { clearcoat: 1 })
    car.add(mesh(box(0.15, 0.05, 0.3), paint, 0, 0.055, 0), mesh(box(0.125, 0.05, 0.16), dark, 0, 0.1, -0.02))
    for (const x of [-1, 1]) {
      car.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), glow('#fff1cf', 6), x * 0.052, 0.06, 0.152, false))
      for (const z of [-0.09, 0.09]) { const t = mesh(cyl(0.028, 0.02, 14), dark, x * 0.075, 0.028, z); t.rotation.z = Math.PI / 2; car.add(t) }
    }
    const x = L.x0 + L.w * 0.5
    const road = mesh(box(0.34, 0.05, 13), pbr('concrete', { scale: 0.5, tint: '#b9bab4' }), x, 0.012, -4.9)
    car.position.x = x
    g.add(road, car)
    let q = 0
    // out of the arch, a look at the water, and back in
    return (f, o) => { q += (f.dt || 0) * (0.06 + o * 0.07); const k = q % 1; car.position.set(x, 0.037, -7 + 8.2 * (span(k, 0, 0.4) - span(k, 0.6, 1))) }
  })
  // a: wheat takes root
  part(4, 5, (g, L) => {
    const stalks: THREE.Object3D[] = [], straw = patch(mat('#d8ad62', 0.7), { fEmit: through(0.8) }), grain = new THREE.SphereGeometry(0.016, 8, 6).scale(0.8, 1.7, 0.8)
    for (let i = 0; i < 30; i++) {
      const s = new THREE.Group(), h = 0.24 + r() * 0.2
      s.add(mesh(cyl(0.004, h, 5), straw, 0, h / 2, 0))
      for (let k = 0; k < 7; k++) { const q = mesh(grain, straw, (k % 2 ? 1 : -1) * 0.011, h - 0.06 + k * 0.017, 0); q.rotation.z = k % 2 ? -0.4 : 0.4; s.add(q) }
      s.position.set(L.x0 + L.w * (0.14 + 0.66 * r()), L.h - 0.01, 0.05 + r() * 0.32); s.rotation.y = r() * 6
      s.userData.k = r() * 6
      stalks.push(s); g.add(s)
    }
    g.add(mesh(box(L.w * 0.74, 0.02, 0.36), pbr('soil', { scale: 1.4 }), L.x0 + L.w * 0.47, L.h + 0.004, 0.21))
    return (f, o) => stalks.forEach((s) => { s.rotation.z = 0.06 + (0.06 + o * 0.09) * Math.sin(f.t * 1.3 + s.position.x * 3 + s.userData.k * 0.25); s.rotation.x = 0.04 * Math.sin(f.t * 1.7 + s.userData.k) })
  })
  // v: index cards in the notch
  part(5, 10, (g, L) => {
    const cards = ['routing', 'b-trees', 'epoll', 'graphs', 'paging'].map((n, i) => {
      const t = canvasTex(256, 160, (c, W, H) => {
        c.fillStyle = ['#f3ead6', '#efe3c8', '#f6f0e2', '#eadfc6', '#f3ead6'][i]; c.fillRect(0, 0, W, H)
        c.fillStyle = '#c4452d'; c.fillRect(0, 34, W, 3); c.fillStyle = '#9fb0ae'; for (let y = 62; y < H; y += 24) c.fillRect(0, y, W, 2)
        c.fillStyle = '#22282a'; c.font = font(24); c.fillText(n, 14, 26)
      })
      const m = mesh(box(0.42, 0.262, 0.006), [mat('#e9dfc8', 0.8), mat('#e9dfc8', 0.8), mat('#e9dfc8', 0.8), mat('#e9dfc8', 0.8), mat('#fff', 0.8, { map: t }), mat('#e9dfc8', 0.8)], L.x0 + L.w * 0.43 + i * 0.018, L.h - 0.06, 0.34 - i * 0.062)
      m.rotation.set(-0.08, 0.1, -0.09 + i * 0.05)
      g.add(m)
      return m
    })
    return (f, o) => cards.forEach((c, i) => { c.position.y = damp(c.position.y, L.h - 0.06 + o * (0.05 + 0.045 * i), 9, f.dt) })
  })
  let was = 0
  const layout = (tall: boolean) => {
    if (was === (was = tall ? 2 : 1)) return
    const lines = tall ? [[0, 1, 2], [3, 4, 5]] : [[0, 1, 2, 3, 4, 5]]
    lines.forEach((ln, n) => {
      const gap = 0.13, W = ln.reduce((s, i) => s + letters[i].w + gap, -gap)
      let x = -W / 2
      for (const i of ln) { const L = letters[i]; L.l.position.set(x - L.x0, 0, n * 2.5 - (tall ? 1.6 : 0.2)); x += L.w + gap }
    })
  }

  const p = V(), last = V(99, 0, 0)
  let hot = -1, wait = 0
  return {
    scene, camera,
    update(f) {
      const tall = f.aspect <= 1
      layout(tall)
      w.u.uT.value = water.u.uT.value = f.t
      frameCam(camera, f.aspect, 0, tall ? 0.98 : 1.66, 0.06)
      const s = f.enter < 1 ? 0 : f.hold * 0.5 + f.leave
      const g = f.calm ? 0 : 1
      const drop = f.enter < 1 ? Math.pow(1 - f.enter, 2) * 5 * g : 0 // you come down out of the cloud
      camera.position.set(f.mx * 0.55 * g, (tall ? 3.6 : 1.02) + drop + s * 0.75 + f.my * 0.12 * g, 11.6 - s * 2.2)
      camera.userData.aim = camera.position.z - 0.2
      camera.lookAt(f.mx * 0.12, tall ? 0.6 : 1.0 + s * 0.1, 0)
      hot = -1
      if (f.active) {
        const h = f.ray.intersectObjects(letters.map((l) => l.l), true)[0]
        if (h) hot = parts.findIndex((q) => { let o: THREE.Object3D | null = h.object; while (o && o !== q.hit) o = o.parent; return !!o })
        const at = water.hit(f.ray.ray, p)
        wait -= f.dt
        if (at && !h && !f.calm && last.distanceTo(at) > 0.5 && wait < 0 && at.z > -9) { if (last.x < 90) water.drop(at.x, at.z, 0.5); last.copy(at); wait = 0.1 }
        emit('cursor', hot >= 0)
      }
      parts.forEach((q, i) => { q.over = damp(q.over, i === hot ? 1 : 0, 8, f.dt); q.run(f, q.over) })
    },
    pre(r) { water.pre(r) },
    click(f) {
      if (hot >= 0) { emit('go', parts[hot].to); return }
      const at = water.hit(f.ray.ray, p)
      if (at) water.drop(at.x, at.z, 1.4)
    },
  }
}
