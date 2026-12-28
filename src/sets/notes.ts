import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { emit, on, say } from '../bus'
import { box, canvasTex, cyl, damp, dolly, font, frameCam, mat, mesh, model, motes, patch, pbr, relief, rng, smooth, V, world, type Set3 } from '../gl/kit'
import { drop } from '../ui/sound'

type D = CanvasRenderingContext2D
const line = (c: D, ...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke() }
const dot = (c: D, x: number, y: number, r: number, fill = true) => { c.beginPath(); c.arc(x, y, r, 0, 7); fill ? c.fill() : c.stroke() }
/** Drawings are made in a 260 by 260 box. */
const CARDS: { of: string; t: string; s: string; draw(c: D): void }[] = [
  { of: 'Linux', t: 'Edge-triggered epoll', s: 'It tells you once that data has arrived. Read until there is none left, or you may wait forever.', draw(c) { line(c, 10, 190, 90, 190, 90, 80, 250, 80); c.strokeStyle = '#c4452d'; line(c, 90, 240, 90, 212); line(c, 78, 224, 90, 210, 102, 224) } },
  { of: 'Databases', t: 'B-tree or LSM tree', s: 'A B-tree updates pages in place. An LSM tree writes in order and tidies up later.', draw(c) { c.strokeRect(80, 20, 100, 34); for (const x of [10, 100, 190]) { line(c, 130, 54, x + 30, 92); c.strokeRect(x, 92, 60, 30) } c.strokeStyle = '#c4452d'; [60, 130, 230].forEach((w, i) => c.strokeRect(130 - w / 2, 160 + i * 30, w, 20)) } },
  { of: 'Databases', t: 'Bloom filter', s: 'It answers “maybe here” or “certainly not here”. It never misses something that was added.', draw(c) { for (let i = 0; i < 25; i++) { const x = 20 + (i % 5) * 46, y = 20 + Math.floor(i / 5) * 46; c.strokeRect(x, y, 34, 34); if ([3, 6, 12, 16, 23].includes(i)) { c.fillStyle = '#c4452d'; c.fillRect(x + 6, y + 6, 22, 22) } } } },
  { of: 'Concurrency', t: 'False sharing', s: 'Two threads, two variables, one cache line. Every write by one slows the other down.', draw(c) { c.strokeRect(10, 110, 240, 56); for (let i = 1; i < 6; i++) line(c, 10 + i * 40, 110, 10 + i * 40, 166); c.fillStyle = '#c4452d'; c.fillRect(56, 116, 28, 44); c.fillRect(96, 116, 28, 44); line(c, 70, 104, 40, 40); line(c, 110, 104, 150, 40); dot(c, 36, 28, 14, false); dot(c, 154, 28, 14, false) } },
  { of: 'Compilers', t: 'Phi nodes', s: 'In SSA form every name is assigned once. Where two paths meet, phi takes the value from the path that ran.', draw(c) { line(c, 130, 20, 50, 80, 50, 140, 130, 200); line(c, 130, 20, 210, 80, 210, 140, 130, 200); c.fillStyle = '#c4452d'; dot(c, 130, 204, 26); c.fillStyle = '#f6efe0'; c.font = font(34, 700); c.textAlign = 'center'; c.fillText('φ', 130, 206); c.textAlign = 'left' } },
  { of: 'Networks', t: 'Flooding over LoRa', s: 'Each radio repeats a message once. Remembering message ids stops it from echoing forever.', draw(c) { const p = [[30, 130], [100, 60], [110, 190], [180, 110], [236, 190]]; for (const [a, b] of [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]) line(c, ...p[a], ...p[b]); p.forEach(([x, y], i) => { c.fillStyle = i ? '#2b3230' : '#c4452d'; dot(c, x, y, 15) }) } },
  { of: 'Distributed systems', t: 'Raft elections', s: 'A leader needs votes from more than half the servers. Two leaders can’t both have that in one term.', draw(c) { for (let i = 0; i < 5; i++) { const a = -1.571 + i * 1.2566, x = 130 + Math.cos(a) * 96, y = 134 + Math.sin(a) * 96; c.fillStyle = i === 0 ? '#c4452d' : '#2b3230'; i < 3 ? dot(c, x, y, 20) : dot(c, x, y, 20, false) } } },
  { of: 'Compilers', t: 'Tail calls', s: 'If a call is the last thing a function does, it can reuse the stack frame it is standing on.', draw(c) { for (let i = 0; i < 4; i++) c.strokeRect(20, 40 + i * 48, 90, 38); c.strokeStyle = '#c4452d'; c.strokeRect(150, 184, 90, 38); c.beginPath(); c.arc(195, 150, 26, 0.6, 5.4); c.stroke() } },
  { of: 'Algorithms', t: 'Sliding window', s: 'Move two ends across the data once, instead of checking every range in it.', draw(c) { [60, 110, 80, 150, 170, 120, 70].forEach((h, i) => { c.fillStyle = i > 1 && i < 6 ? '#c4452d' : '#2b3230'; c.fillRect(12 + i * 35, 220 - h, 24, h) }); line(c, 78, 238, 78, 248, 216, 248, 216, 238) } },
]
const wrap = (c: D, s: string, x: number, y: number, w: number, lh: number) => { let l = ''; for (const q of s.split(' ')) { if (c.measureText(l + q).width > w && l) { c.fillText(l, x, y); y += lh; l = '' } l += q + ' ' } c.fillText(l, x, y) }

export function notes(): Set3 {
  const w = world({
    // a reading room by day: the window is on the right
    photo: { env: 'study', turn: 0.1 }, show: false, env: 0.95, key: 3.6, keyColor: '#fff3e2', from: [7, 7.4, -1.5], area: 7, soft: 4, fov: 28, fog: ['#c9cfc2', 0.004],
    fx: { ao: [0.45, 1.4], haze: 0.014, open: 0, hazeColor: '#fff0d8', dof: 0.8, con: 1.08, sat: 0.86, shadows: '#e6eef4', lights: '#fbf8f2' },
  })
  const { scene, camera } = w, r = rng(5)
  const top = mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), pbr('leather', { scale: 0.42, world: true, grey: 1, tint: '#8fae9f', k: 3.4, bump: 0.8, rough: 0.95 })); scene.add(top)
  // the window's bars, out of sight, draw their shade on the table
  const bars = new THREE.Group(); bars.position.set(4.6, 5.9, -1); bars.rotation.z = 0.9; scene.add(bars)
  for (const z of [-4.6, -1.5, 1.6, 4.7]) bars.add(mesh(box(9, 0.1, 0.22), mat('#fff'), 0, 0, z)); for (const x of [-2.6, 0.6]) bars.add(mesh(box(0.22, 0.1, 12), mat('#fff'), x, 0, 0))
  bars.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.colorWrite = false; m.depthWrite = false } })

  // oak drawer from a card catalogue
  const wood = (turn: boolean) => pbr('oak', { scale: 0.55, turn, tint: '#c28f60', bump: 1.1, rough: 0.8, vary: 0.4, phys: { clearcoat: 0.4, clearcoatRoughness: 0.3 } })
  const oak = wood(false), brass = mat('#b98d45', 0.27, { metalness: 1, wear: 1 })
  const DW = 3.05, DH = 1.18, DD = 2.5, T = 0.12, dr = new THREE.Group(); dr.position.set(0.5, 0, -1.55); dr.rotation.y = -0.13; scene.add(dr)
  dr.add(mesh(new RoundedBoxGeometry(DW + 0.24, DH + 0.1, T * 1.3, 4, 0.03), oak, 0, DH / 2 + 0.05, DD / 2), mesh(new RoundedBoxGeometry(DW, DH, T, 3, 0.02), oak, 0, DH / 2, -DD / 2), mesh(new RoundedBoxGeometry(DW, 0.08, DD, 2, 0.02), oak, 0, 0.04, 0))
  for (const s of [-1, 1]) dr.add(mesh(new RoundedBoxGeometry(T, DH * 0.86, DD, 3, 0.02), oak, s * (DW / 2 - T / 2), DH * 0.43, 0))
  const lab = canvasTex(512, 176, (c) => { c.fillStyle = '#f4ecd9'; c.fillRect(0, 0, 512, 176); c.fillStyle = '#22282a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(72, 600); c.fillText('A to Z', 256, 92) })
  const fz = DD / 2 + T * 0.68
  dr.add(mesh(new RoundedBoxGeometry(1.24, 0.5, 0.03, 3, 0.012), brass, 0, 0.82, fz), mesh(new THREE.PlaneGeometry(1.1, 0.378), mat('#fff', 0.8, { map: lab }), 0, 0.82, fz + 0.018, false))
  const pull = mesh(new THREE.TorusGeometry(0.17, 0.034, 14, 40, Math.PI).rotateZ(Math.PI), brass, 0, 0.4, fz + 0.03); pull.rotation.x = -0.5
  dr.add(pull, mesh(new THREE.SphereGeometry(0.05, 20, 14), brass, -0.17, 0.4, fz + 0.02), mesh(new THREE.SphereGeometry(0.05, 20, 14), brass, 0.17, 0.4, fz + 0.02))
  // the rest of the cards
  const CW = 2.62, CH = 1.66, paper = patch(mat('#b5ab95', 0.92), { fColor: 'diffuseColor.rgb*=.80+.34*hash1(floor(vO.z*37.+.12*vO.y*37.))-.10*smoothstep(.2,-.5,vO.y)+.05*fbm(vO.xy*9.);' }), many: THREE.BufferGeometry[] = [], tabs: Record<string, THREE.BufferGeometry[]> = {}
  for (let i = 0; i < 74; i++) {
    const z = -DD / 2 + 0.2 + i * 0.027, y = 0.1 + CH * 0.34 + (r() - 0.5) * 0.035, g = box(CW, CH * 0.68, 0.011).rotateX(-0.12).translate((r() - 0.5) * 0.03, y, z)
    many.push(g)
    if (i % 9 === 4) { const k = ['#c4452d', '#2f6a5f', '#d9a441', '#3b5d8a'][(i / 9 | 0) % 4]; (tabs[k] ??= []).push(new RoundedBoxGeometry(0.42, 0.2, 0.014, 2, 0.006).rotateX(-0.12).translate(-1.0 + ((i / 9) | 0) * 0.27, y + CH * 0.34 + 0.05, z - 0.07)) }
  }
  dr.add(mesh(mergeGeometries(many)!, paper)); for (const k in tabs) dr.add(mesh(mergeGeometries(tabs[k])!, mat(k, 0.7)))

  // the cards you can read
  const back = canvasTex(64, 40, (c) => { c.fillStyle = '#efe5cf'; c.fillRect(0, 0, 64, 40) })
  const cards = CARDS.map((k) => {
    const tex = canvasTex(1310, 830, (c, W, H) => {
      c.fillStyle = '#e6dbc3'; c.fillRect(0, 0, W, H); const e = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62); e.addColorStop(0, '#8a5a2000'); e.addColorStop(1, '#8a5a2030'); c.fillStyle = e; c.fillRect(0, 0, W, H); c.fillStyle = '#b9c7c5'; for (let y = 250; y < H; y += 78) c.fillRect(0, y, W, 2.5); c.fillStyle = '#c4452d'; c.fillRect(0, 168, W, 5)
      c.textBaseline = 'alphabetic'; c.font = font(38, 560); c.fillStyle = '#8c3322'; c.fillText(k.of, 70, 66); c.font = font(76, 700); c.fillStyle = '#121715'; c.fillText(k.t, 68, 144)
      c.font = font(50, 480); wrap(c, k.s, 70, 312, 760, 78)
      c.save(); c.translate(930, 300); c.scale(1.2, 1.2); c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#2b3230'; c.textBaseline = 'middle'; k.draw(c); c.restore()
      c.strokeStyle = '#00000018'; c.lineWidth = 3; c.beginPath(); c.arc(W / 2, H - 40, 17, 0, 7); c.stroke(); c.fillStyle = '#8fa79b'; c.fill()
    })
    const e = mat('#a89f8c', 0.9), g = new RoundedBoxGeometry(CW, 0.014, CH, 1, 0.005)
    const o = new THREE.Group(); o.add(mesh(g, e), mesh(new THREE.PlaneGeometry(CW - 0.01, CH - 0.01).rotateX(-Math.PI / 2), patch(mat('#c9c5bb', 0.92, { map: tex }), { fNormal: relief('.0016*fbm(vO.xz*30.)+.0007*snoise(vO.xz*120.)'), fColor: 'diffuseColor.rgb*=.97+.05*fbm(vO.xz*3.);' }), 0, 0.0078, 0, false), mesh(new THREE.PlaneGeometry(CW - 0.01, CH - 0.01).rotateX(Math.PI / 2), mat('#fff', 0.85, { map: back }), 0, -0.0078, 0, false))
    o.children.forEach((q) => (q.receiveShadow = true)); scene.add(o)
    return { o, at: 0 /* 0 in the drawer, 1 being read, 2 put aside */, k: 1, from: { p: V(), q: new THREE.Quaternion() }, to: { p: V(), q: new THREE.Quaternion() } }
  })
  const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'))
  const home = (i: number) => ({ p: dr.localToWorld(V(0, 0.98, DD / 2 - 0.26 - i * 0.012)), q: E(Math.PI / 2 - 0.12, -0.13, 0) })
  scene.updateMatrixWorld(true)
  const READ = () => ({ p: V(-0.12, 0.012, 1.42), q: E(0, 0.05, 0) })
  let pile = 0, now = -1, wait = 0
  const send = (c: (typeof cards)[0], to: { p: THREE.Vector3; q: THREE.Quaternion }, at: number) => { c.from.p.copy(c.o.position); c.from.q.copy(c.o.quaternion); c.to.p.copy(to.p); c.to.q.copy(to.q); c.k = 0; c.at = at }
  cards.forEach((c, i) => { const h = home(i); c.o.position.copy(h.p); c.o.quaternion.copy(h.q); c.k = 1 })
  const next = (quiet = false) => {
    if (now >= 0) { send(cards[now], { p: V(2.62 + (r() - 0.5) * 0.1, 0.012 + pile * 0.016, 1.15 + (r() - 0.5) * 0.12), q: E(0, -0.32 + (r() - 0.5) * 0.24, 0) }, 2); pile++ }
    now = (now + 1) % cards.length
    // when the last one is read they all go back
    if (now === 0 && pile > 1) { cards.forEach((c, i) => { if (i) send(c, home(i), 0) }); pile = 0 }
    send(cards[now], READ(), 1); wait = 0.4
    if (!quiet) { drop(0.8, 0.05); say('notes-status', `${CARDS[now].t}. ${CARDS[now].s}`) }
  }
  next(true); cards[0].k = 1; cards[0].o.position.copy(cards[0].to.p); cards[0].o.quaternion.copy(cards[0].to.q)
  on('card', () => next())

  // a pencil, a rubber, and a small brass lamp
  const pen = new THREE.Group(); pen.position.set(-1.0, 0.055, 2.62); pen.rotation.y = 0.16; scene.add(pen)
  pen.add(mesh(cyl(0.05, 1.6, 6).rotateZ(Math.PI / 2), mat('#2a5a50', 0.35, { clearcoat: 0.7, wear: 1 })), mesh(new THREE.ConeGeometry(0.05, 0.2, 6).rotateZ(Math.PI / 2), mat('#dcb98a', 0.8), -0.9, 0, 0), mesh(new THREE.ConeGeometry(0.017, 0.07, 8).rotateZ(Math.PI / 2), mat('#222', 0.5), -0.967, 0, 0), mesh(cyl(0.052, 0.12, 24).rotateZ(Math.PI / 2), brass, 0.85, 0, 0), mesh(cyl(0.047, 0.12, 24).rotateZ(Math.PI / 2), mat('#d98378', 0.9), 0.96, 0, 0))
  const lamp = new THREE.Group(); lamp.position.set(3.35, 0, -1.7); lamp.rotation.y = -0.5; scene.add(lamp)
  lamp.add(mesh(new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.62, 0.06], [0.3, 0.12], [0.07, 0.2], [0.05, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 64), brass), mesh(cyl(0.04, 1.7, 20), brass, 0, 1.05, 0), mesh(cyl(0.03, 1.5, 16).rotateZ(Math.PI / 2), brass, 0, 1.92, 0))
  const shade = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.7, 56, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), mat('#0f4a38', 0.1, { side: THREE.DoubleSide, clearcoat: 1, emissive: '#1c7a55', emissiveIntensity: 0.22 }), 0, 1.86, 0); lamp.add(shade)
  const sp = new THREE.SpotLight('#ffd9ac', 3.2, 9, 1.0, 0.9, 1.6); sp.position.set(2.9, 2.2, -1.2); sp.target.position.set(1.4, 0, 0.6); scene.add(sp, sp.target)

  // what a desk collects: a few pencils and a small plant at the window's edge
  const odds = model('pencils', {}); odds.position.set(-2.0, 0, -2.9); odds.scale.setScalar(3.2); odds.rotation.y = 0.5; scene.add(odds)
  motes(w, { n: 90, at: [1, 1.6, 0], size: [8, 3, 6], r: 0.007, k: 0.5, color: '#fff2dc' })

  let hot = false
  const q0 = new THREE.Quaternion(), flip = new THREE.Quaternion()
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 0 : f.t
      wait -= f.dt
      cards.forEach((c, i) => {
        if (c.k < 1) {
          c.k = f.calm ? 1 : Math.min(1, c.k + f.dt / (c.at === 1 ? 0.95 : 0.6))
          const e = smooth(c.k), up = Math.sin(c.k * Math.PI)
          c.o.position.lerpVectors(c.from.p, c.to.p, e); c.o.position.y += up * (c.at === 1 ? 1.5 : 0.55)
          q0.slerpQuaternions(c.from.q, c.to.q, e)
          // it turns over once on its way to you
          if (c.at === 1) { flip.setFromAxisAngle(V(1, 0, 0), smooth((c.k - 0.12) / 0.8) * Math.PI * 2); q0.multiply(flip) }
          c.o.quaternion.copy(q0)
        } else if (i === now && c.at === 1) c.o.position.y = damp(c.o.position.y, hot ? 0.07 : 0.012, 12, f.dt || 1)
        c.o.visible = c.at !== 0 || c.k < 1 || i > now
      })
      if (f.active) { hot = f.ray.intersectObjects([dr, cards[now].o], true).length > 0; emit('cursor', hot) } else hot = false
      frameCam(camera, f.aspect, 1, 1.16, 0.15)
      dolly(camera, f, [[-1, [0.2, 13, 3], [0.6, 0, -0.4]], [0, [-0.4, 7.9, 7.4], [0.75, 0.1, 0.2]], [1, [0.3, 7.2, 7.4], [0.7, 0.1, 0.25]], [2, [0.2, 3.4, 4.4], [0, 0, 1]]], 0.35)
    },
    click() { if (hot && wait < 0) next() },
  }
}
