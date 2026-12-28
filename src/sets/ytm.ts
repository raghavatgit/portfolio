import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { emit, on } from '../bus'
import { canvasTex, clamp, damp, dolly, font, frameCam, mat, mesh, model, motes, patch, pbr, world, type Set3 } from '../gl/kit'
import { drop, Record } from '../ui/sound'

const SONGS: { t: string; a: string; b: string; c: string; draw(c: CanvasRenderingContext2D, s: number): void }[] = [
  { t: 'Last metro', a: '#f0703a', b: '#c9304a', c: '#f6b04c', draw(c, s) {
    c.fillStyle = '#f2a154'; c.fillRect(0, 0, s, s); c.fillStyle = '#f9dca4'; c.beginPath(); c.arc(s * 0.66, s * 0.36, s * 0.2, 0, 7); c.fill()
    c.fillStyle = '#d14a3a'; c.beginPath(); c.moveTo(0, s * 0.62); c.lineTo(s, s * 0.44); c.lineTo(s, s); c.lineTo(0, s); c.fill()
    c.save(); c.transform(1, -0.18, 0, 1, 0, s * 0.62); c.fillStyle = '#3a1730'; c.fillRect(0, s * 0.02, s, s * 0.2)
    for (let i = 0; i < 6; i++) { c.fillStyle = i === 3 ? '#fff3d2' : '#f7c46b'; c.beginPath(); c.roundRect(s * (0.04 + i * 0.165), s * 0.055, s * 0.125, s * 0.085, s * 0.015); c.fill() }
    c.restore(); c.fillStyle = '#3a1730'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * (0.12 + i * 0.27), s * 0.8); c.lineTo(s * (0.18 + i * 0.27), s * 0.8); c.lineTo(s * (0.165 + i * 0.27), s); c.lineTo(s * (0.135 + i * 0.27), s); c.fill() }
  } },
  { t: 'Roof in June', a: '#2f9c95', b: '#1f5fa8', c: '#cfe37a', draw(c, s) {
    c.fillStyle = '#12354a'; c.fillRect(0, 0, s, s)
    for (let i = 0; i < 9; i++) { c.fillStyle = `hsl(${178 + i * 5} ${48 - i}% ${28 + i * 5}%)`; c.beginPath(); c.ellipse(s * 0.5, s * (1.08 - i * 0.035), s * (0.86 - i * 0.085), s * (0.92 - i * 0.1), 0, 0, 7); c.fill() }
    c.fillStyle = '#e5ee9a'; c.beginPath(); c.arc(s * 0.5, s * 0.5, s * 0.115, 0, 7); c.fill()
    c.strokeStyle = '#0d2434'; c.lineWidth = s * 0.012; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, s * (0.16 + i * 0.05)); c.quadraticCurveTo(s * 0.5, s * (0.3 + i * 0.05), s, s * (0.12 + i * 0.05)); c.stroke() }
  } },
  { t: 'Two in the morning', a: '#7d7ae0', b: '#d9839f', c: '#f0d9b0', draw(c, s) {
    c.fillStyle = '#ead8c4'; c.fillRect(0, 0, s, s)
    const p: [string, number, number, number, number][] = [['#5d5bb5', 0.3, 0.32, 0.26, 0], ['#d77f96', 0.68, 0.3, 0.2, 0.4], ['#2a2648', 0.62, 0.68, 0.27, 0.2], ['#e9ab58', 0.27, 0.74, 0.15, 0.7]]
    for (const [k, x, y, r, a] of p) { c.save(); c.translate(s * x, s * y); c.rotate(a); c.fillStyle = k; c.beginPath(); c.roundRect(-s * r, -s * r * 0.8, s * r * 2, s * r * 1.6, s * r * 0.7); c.fill(); c.restore() }
    c.strokeStyle = '#ead8c4'; c.lineWidth = s * 0.02; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(s * 0.62, s * 0.68, s * (0.04 + i * 0.045), 0, 7); c.stroke() }
  } },
]
const LONG = 64

export function ytm(): Set3 {
  const w = world({
    // a room after sunset, a little window light left; the music is most of the light
    photo: { env: 'loft', turn: 0.1 }, show: false, env: 0.2, key: 1.5, keyColor: '#dfe6f2', from: [4.6, 5.2, 5.4], area: 4, soft: 5, fov: 27,
    fx: { ao: [0.4, 1.35], haze: 0.02, open: 0, hazeColor: '#b9a8a4', dof: 0.7, con: 1.08, sat: 0.9, shadows: '#e9ecf6', lights: '#fff6ec' },
  })
  const { scene, camera } = w
  const cols = ['a', 'b', 'c'].map(() => ({ value: new THREE.Color('#000') })), uL = { value: 0 }
  const U = { uA: cols[0], uB: cols[1], uC: cols[2], uL, uT: w.u.uT }
  // plaster that takes the cover's colours
  const wall = mesh(new THREE.PlaneGeometry(26, 14), patch(pbr('plaster', { scale: 0.42, grey: 0.9, tint: '#b9b0a6', bump: 0.5, uniforms: U }), {
    fHead: 'uniform vec3 uA,uB,uC;uniform float uL,uT;',
    fEmit: `vec2 p=vW.xy-vec2(0.,1.12);float t=uT*.25;vec2 a=p-vec2(-1.35+.35*sin(t),.15+.2*cos(t*1.3)),b=p-vec2(1.4+.3*cos(t*.9),.1+.25*sin(t*1.1)),c=p-vec2(.2*sin(t*1.7),.75+.15*sin(t*.7));
      float g=.34+uL*1.1;float n=1.;totalEmissiveRadiance+=diffuseColor.rgb*n*g*(uA*exp(-dot(a,a)*.42)*1.6+uB*exp(-dot(b,b)*.42)*1.6+uC*exp(-dot(c,c)*.7)*.9);`,
  }), 0, 4, -0.95); wall.castShadow = false
  const oak = pbr('walnut', { scale: 0.45, tint: '#c9b3a0', bump: 0.8, rough: 0.7, phys: { clearcoat: 0.5, clearcoatRoughness: 0.22 } })
  scene.add(wall, mesh(new RoundedBoxGeometry(12, 0.13, 1.9, 4, 0.03), oak, 0, -0.065, 0))
  for (const x of [-3.2, 3.2]) scene.add(mesh(new RoundedBoxGeometry(0.06, 0.5, 1.2, 2, 0.02), mat('#1b1c1e', 0.5, { metalness: 0.7 }), x, -0.36, -0.3))

  // the player
  const rig = new THREE.Group(), W = 3.5, H = 1.42
  rig.position.set(0, H / 2 + 0.045, 0.1); rig.rotation.x = -0.09; scene.add(rig)
  const shell = mat('#1b1c1e', 0.34, { metalness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.25, wear: 1 }), soft = mat('#222427', 0.6)
  rig.add(mesh(new RoundedBoxGeometry(W, H, 0.24, 8, 0.11), shell), mesh(new RoundedBoxGeometry(W * 0.7, 0.07, 0.5, 3, 0.03), shell, 0, -H / 2 - 0.0, -0.1))
  let now = 0, at = 0.2, play = false, like = false, shuffle = false, loop = true
  const art = SONGS.map((s) => canvasTex(640, 640, (c, n) => s.draw(c, n)))
  const cover = mat('#fff', 0.35, { map: art[0], emissive: '#fff', emissiveMap: art[0], emissiveIntensity: 0.4, clearcoat: 0.7 })
  const sq = (S: number, R: number) => { const s = new THREE.Shape(), h = S / 2; s.moveTo(-h + R, -h); s.lineTo(h - R, -h); s.absarc(h - R, -h + R, R, -Math.PI / 2, 0, false); s.lineTo(h, h - R); s.absarc(h - R, h - R, R, 0, Math.PI / 2, false); s.lineTo(-h + R, h); s.absarc(-h + R, h - R, R, Math.PI / 2, Math.PI, false); s.lineTo(-h, -h + R); s.absarc(-h + R, -h + R, R, Math.PI, Math.PI * 1.5, false); const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / S + 0.5, p.getY(i) / S + 0.5); return g }
  const sleeve = new THREE.Group(); sleeve.position.set(-W / 2 + 0.71, 0, 0.123)
  sleeve.add(mesh(new RoundedBoxGeometry(1.15, 1.15, 0.03, 4, 0.014), soft), mesh(sq(1.13, 0.1), cover, 0, 0, 0.0165, false)); rig.add(sleeve)
  // the read-out: a dark glass with title and time
  const TW = 1120, TH = 330, gw = 2.05, gh = (gw * TH) / TW
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const read = canvasTex(TW, TH, (c) => {
    c.fillStyle = '#0a0b0c'; c.fillRect(0, 0, TW, TH); c.textBaseline = 'middle'; c.fillStyle = '#f6f4ee'; c.font = font(76, 650); c.fillText(SONGS[now].t, 26, 70)
    c.fillStyle = '#a9a7a1'; c.font = font(44, 480); c.fillText('Written for this page', 26, 146)
    c.fillStyle = '#3a3b3d'; c.beginPath(); c.roundRect(26, 224, TW - 52, 14, 7); c.fill(); c.fillStyle = '#ff2b2b'; c.beginPath(); c.roundRect(26, 224, 14 + (TW - 66) * at, 14, 7); c.fill()
    c.fillStyle = '#fff'; c.beginPath(); c.arc(33 + (TW - 66) * at, 231, 22, 0, 7); c.fill()
    c.fillStyle = '#a9a7a1'; c.font = font(36, 500); c.fillText(fmt(at * LONG), 26, 290); c.textAlign = 'right'; c.fillText(fmt(LONG), TW - 26, 290); c.textAlign = 'left'
  })
  const glass = mesh(new THREE.PlaneGeometry(gw, gh), mat('#000', 0.14, { emissive: '#fff', emissiveMap: read, emissiveIntensity: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 }), 0.62, 0.28, 0.1245, false); rig.add(glass)
  // five keys and a heart
  const icon = (id: string, c: CanvasRenderingContext2D) => {
    c.clearRect(0, 0, 128, 128); c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineJoin = c.lineCap = 'round'
    const tri = (x: number, d: number) => { c.beginPath(); c.moveTo(x, 38); c.lineTo(x + d * 42, 64); c.lineTo(x, 90); c.closePath(); c.fill(); c.stroke() }
    if (id === 'play') { if (play) { for (const x of [40, 72]) { c.beginPath(); c.roundRect(x, 34, 18, 60, 6); c.fill() } } else tri(48, 1) }
    if (id === 'next') { tri(38, 1); c.fillRect(88, 34, 10, 60) }
    if (id === 'prev') { tri(90, -1); c.fillRect(30, 34, 10, 60) }
    if (id === 'like') { c.beginPath(); c.moveTo(64, 98); c.bezierCurveTo(10, 62, 26, 26, 64, 48); c.bezierCurveTo(102, 26, 118, 62, 64, 98); if (like) c.fill(); c.stroke() }
    if (id === 'loop') { c.globalAlpha = loop ? 1 : 0.45; c.beginPath(); c.moveTo(34, 66); c.lineTo(34, 54); c.quadraticCurveTo(34, 42, 46, 42); c.lineTo(92, 42); c.moveTo(80, 28); c.lineTo(94, 42); c.lineTo(80, 56); c.moveTo(94, 62); c.lineTo(94, 74); c.quadraticCurveTo(94, 86, 82, 86); c.lineTo(36, 86); c.moveTo(48, 72); c.lineTo(34, 86); c.lineTo(48, 100); c.stroke(); c.globalAlpha = 1 }
    if (id === 'mix') { c.globalAlpha = shuffle ? 1 : 0.45; for (const s of [1, -1]) { c.beginPath(); c.moveTo(28, 64 - 22 * s); c.bezierCurveTo(62, 64 - 22 * s, 62, 64 + 22 * s, 96, 64 + 22 * s); c.moveTo(84, 64 + 22 * s - 13); c.lineTo(98, 64 + 22 * s); c.lineTo(84, 64 + 22 * s + 13); c.stroke() } c.globalAlpha = 1 }
  }
  const keys = (['mix', 'prev', 'play', 'next', 'loop', 'like'] as const).map((id, i) => {
    const big = id === 'play', g = new THREE.Group(), R = big ? 0.2 : 0.15, x = -0.26 + [0, 0.35, 0.74, 1.13, 1.48, 1.8][i]
    g.position.set(x, -0.36, 0.12)
    const t = canvasTex(128, 128, (c) => icon(id, c)), top = mat(big ? '#e4e1d9' : '#2f3235', 0.38, { metalness: big ? 0 : 0.6, wear: 0.7 })
    const face = mesh(new THREE.PlaneGeometry(R * 1.5, R * 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: big ? '#121314' : '#efece4' }), 0, 0, 0.077, false)
    g.add(mesh(new THREE.CylinderGeometry(R * 0.94, R, 0.13, 48).rotateX(Math.PI / 2), top, 0, 0, 0.005), face); rig.add(g)
    return { id, g, t, y: 0 }
  })

  // what else lives on the shelf
  const vase = model('vase', {}); vase.position.set(2.32, 0, -0.42); vase.scale.setScalar(2.05); scene.add(vase)
  const stems = model('twigs', { tint: '#c9ac84' }); stems.position.set(2.32, 0.62, -0.42); stems.rotation.set(0, 0.6, 1.42); stems.scale.setScalar(0.62); stems.visible = false; scene.add(stems)
  const books = model('books', {}); books.position.set(-4.0, 0, -0.35); books.scale.setScalar(2.1); books.rotation.y = 0.1; scene.add(books)
  const spk = new THREE.Group(); spk.position.set(-2.82, 0, -0.1); spk.rotation.y = 0.26; scene.add(spk)
  const cone = mesh(new THREE.SphereGeometry(0.3, 40, 16, 0, 6.3, 0, 0.9).rotateX(Math.PI / 2).scale(1, 1, 0.5), mat('#2c2e31', 0.7), 0, 0.42, 0.22)
  spk.add(mesh(new RoundedBoxGeometry(0.86, 1.3, 0.66, 6, 0.09), pbr('walnut', { scale: 0.8, turn: true, tint: '#b98f6e', rough: 0.7, phys: { clearcoat: 0.4, clearcoatRoughness: 0.25 } }), 0, 0.65, 0), mesh(new RoundedBoxGeometry(0.76, 1.2, 0.05, 4, 0.02), pbr('weave', { scale: 3.2, grey: 1, tint: '#4c4a47', bump: 1.4 }), 0, 0.65, 0.325), mesh(new THREE.TorusGeometry(0.29, 0.03, 14, 60), mat('#8f9294', 0.3, { metalness: 0.95, wear: 1 }), 0, 0.42, 0.355), cone, mesh(new THREE.TorusGeometry(0.12, 0.02, 12, 40), mat('#8f9294', 0.3, { metalness: 0.95, wear: 1 }), 0, 0.96, 0.355), mesh(new THREE.SphereGeometry(0.075, 24, 14), mat('#d9b36a', 0.25, { metalness: 0.9 }), 0, 0.96, 0.33))
  motes(w, { n: 130, at: [0, 1.4, 1], size: [8, 3, 4], r: 0.006, k: 0.4, color: '#ffd9b4' })
  const la = new THREE.PointLight('#fff', 0, 9, 1.7), lb = new THREE.PointLight('#fff', 0, 9, 1.7)
  la.position.set(-2.1, 2.1, 1.5); lb.position.set(2.1, 2.1, 1.5); scene.add(la, lb)

  const rec = new Record(0)
  const btn = document.querySelector<HTMLElement>('[data-act=play]')!
  const sync = () => { btn.setAttribute('aria-pressed', String(play)); btn.textContent = play ? 'Pause' : 'Play'; keys.forEach((k) => k.t.redraw()); read.redraw() }
  const setPlay = (v: boolean) => { if (v === play) return; play = v; rec.tune = now; v ? rec.play() : rec.stop(); sync() }
  let flip = 0
  const song = (n: number) => { now = (n + SONGS.length) % SONGS.length; at = 0; flip = 1; if (play) { rec.stop(); rec.tune = now; rec.play() } sync() }
  const next = () => song(shuffle ? now + 1 + Math.floor(Math.random() * 2) : now + 1)
  const press = (id: string) => {
    const k = keys.find((k) => k.id === id); if (k) k.y = 1
    if (id === 'play') setPlay(!play); if (id === 'next') next(); if (id === 'prev') song(at > 0.05 ? now : now - 1)
    if (id === 'like') like = !like; if (id === 'loop') loop = !loop; if (id === 'mix') shuffle = !shuffle
    sync()
  }
  on('play', () => press('play')); on('cover', () => press('next')); on('chapter', (i) => { if (i !== 7) setPlay(false) })
  SONGS[0] && [SONGS[0].a, SONGS[0].b, SONGS[0].c].forEach((h, i) => cols[i].value.set(h))

  let hot = '', hx = 0, sec = -1
  const tc = new THREE.Color()
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 0 : f.t
      const lv = rec.read(); uL.value = damp(uL.value, play ? 0.35 + lv * 0.9 : 0.12, 6, f.dt || 1)
      const s = SONGS[now]; [s.a, s.b, s.c].forEach((h, i) => { tc.set(h); const c = cols[i].value, k = 1 - Math.exp(-3 * (f.dt || 1)); c.lerp(tc, k) })
      la.color.copy(cols[0].value); lb.color.copy(cols[1].value); la.intensity = lb.intensity = 0.8 + uL.value * 5
      cone.scale.setScalar(1 + (play ? lv * 0.06 : 0))
      // the sleeve turns over, and the next cover is on the other side
      flip = Math.max(0, flip - f.dt * 1.9); const q = 1 - flip, e = q * q * (3 - 2 * q)
      if (flip === 0 || e > 0.5) { if (cover.map !== art[now]) { cover.map = cover.emissiveMap = art[now] } }
      sleeve.rotation.y = f.calm || !flip ? 0 : e < 0.5 ? e * Math.PI : (e - 1) * Math.PI; sleeve.position.z = 0.123 + Math.sin(e * Math.PI) * 0.6 * (flip ? 1 : 0)
      if (play) { at += f.dt / LONG; if (at >= 1) { if (loop) at = 0; else next() } }
      const n = Math.floor(at * LONG * 4); if (n !== sec) { sec = n; read.redraw() }
      hot = ''
      if (f.active) {
        const h = f.ray.intersectObjects([...keys.map((k) => k.g), glass], true)[0]
        if (h) { if (h.object === glass) { const y = 1 - h.uv!.y; if (y > 0.58 && y < 0.84) { hot = 'seek'; hx = clamp((h.uv!.x * TW - 33) / (TW - 66), 0, 1) } } else hot = keys.find((k) => k.g === h.object.parent)?.id ?? '' }
        emit('cursor', !!hot)
      }
      for (const k of keys) { k.y = damp(k.y, 0, 9, f.dt); k.g.position.z = damp(k.g.position.z, 0.12 + (hot === k.id ? 0.018 : 0) - k.y * 0.05, 24, f.dt || 1) }
      frameCam(camera, f.aspect, -1, 1.42, 0.17)
      dolly(camera, f, [[-1, [2.6, 2.2, 9.5], [0, 0.9, 0]], [0, [-0.9, 1.5, 7.9], [0, 0.86, 0]], [1, [0.7, 1.25, 7.5], [0, 0.86, 0]], [2, [0.5, 1.0, 3.0], [-0.6, 0.8, 0]]], 0.35)
    },
    click() { if (hot === 'seek') { at = hx; drop(1.1, 0.05); read.redraw() } else if (hot) { drop(1.2, 0.06); press(hot) } },
  }
}
