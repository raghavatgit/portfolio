import * as THREE from 'three'
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { emit, on, say } from '../bus'
import { image } from '../gl/media'
import { box, canvasTex, clamp, cyl, damp, dolly, font, frameCam, glow, low, mat, mesh, model, motes, patch, pbr, relief, rng, V, world, type Set3 } from '../gl/kit'
import { drop } from '../ui/sound'

const GREEN = '#9ff0e4'
/** The field between the wearer and the camp. Radios reach one another within 13.5 units. */
const NODES = [[0, 0], [-4.4, -9.5], [3.4, -11.5], [-7.5, -20.5], [2.2, -22.5], [-2.6, -32], [7.5, -31], [2.6, -42]] as const
const REACH = 13.8, HOPS = 5

export function aegis(): Set3 {
  // ten minutes after sunset in the hills
  const w = world({
    photo: { env: 'dusk', plate: 'dusk', turn: 0.09, gain: 0.34, air: 'vec3 air(vec3 c,vec3 d){return c*mix(vec3(.92,.84,.84),vec3(.50,.66,.92),smoothstep(.05,.5,d.y));}' },
    fog: ['#3a3b47', 0.016], env: 0.8, key: 2.4, keyColor: '#ffb48c', from: [-6, 2.6, -5.4], area: 5, soft: 2.6, fov: 30, far: 220,
    fx: { ao: [0.35, 1.25], haze: 0.02, open: 0.35, hazeColor: '#8c7a7c', dof: 0.55, con: 1.08, sat: 0.88, shadows: '#e6f0f4', lights: '#fff4e8' },
  })
  const { scene, camera } = w
  const r = rng(11)
  const hill = (x: number, z: number) => {
    const n = Math.sin(x * 0.21 + z * 0.13) * 1.1 + Math.sin(x * 0.09 - z * 0.21 + 1.3) * 1.6 + Math.sin(x * 0.45 + z * 0.37) * 0.35
    return -1.6 + n * clamp((-z - 2) / 14, 0, 1) + clamp((-z - 10) / 40, 0, 1) * 2.2
  }
  const g = new THREE.PlaneGeometry(120, 90, low ? 110 : 190, low ? 90 : 150).rotateX(-Math.PI / 2).translate(0, 0, -36)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  const land = mesh(g, pbr('moor', { scale: 0.34, world: true, tint: '#8f9c84', bump: 0.55, vary: 0.4, add: 0.6, phys: { specularIntensity: 0.15 } }))
  scene.add(land)
  // Firs give the hills their scale. Each is a picture of a scanned tree that turns to face you.
  const N = low ? 420 : 1100, fir = new THREE.PlaneGeometry(1, 2).translate(0, 0.96, 0)
  const trees = new THREE.InstancedMesh(fir, patch(new THREE.MeshPhysicalMaterial({ color: '#cfd6c4', roughness: 0.9, side: THREE.DoubleSide }), {
    uniforms: { tFir: { value: image('fir', {}) } },
    vHead: 'varying vec2 vF;varying vec2 vSide;',
    vMain: `{vec3 o=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 v=normalize(cameraPosition.xz-o.xz);transformed=vec3(position.x*v.y,position.y,-position.x*v.x);
      float id=float(gl_InstanceID);vF=vec2((mod(id,3.)+(mod(id,2.)<.5?uv.x:1.-uv.x))/3.,uv.y);vSide=v;}`,
    fHead: 'uniform sampler2D tFir;varying vec2 vF;varying vec2 vSide;',
    fColor: 'vec4 fir=texture2D(tFir,vF);if(fir.a<.42)discard;diffuseColor.rgb*=fir.rgb*(.55+.6*vO.y*.5);',
    fNormal: 'normal=normalize(mat3(viewMatrix)*(vec3(vSide.y,0.,-vSide.x)*vO.x*2.+vec3(vSide.x,.35,vSide.y)*.7));',
  }), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion()
  for (let i = 0; i < N; i++) {
    const c = r() * 6.28, z = -7 - Math.pow(r(), 0.8) * 52, x = Math.sin(c + i) * (3 + -z * 0.62) + (r() - 0.5) * 6, s = 0.9 + r() * 1.1
    const keep = NODES.every(([a, b]) => Math.hypot(a - x, b - z) > 1.6)
    trees.setMatrixAt(i, M.compose(V(x, hill(x, z) - 0.08, z), Q, V(s, keep ? s * (0.9 + r() * 0.3) : 0, s)))
  }
  trees.frustumCulled = false
  scene.add(trees)

  // the rock the wearable rests on
  const rg = new THREE.IcosahedronGeometry(2.1, low ? 40 : 70), rp = rg.attributes.position, v = V(), sx = new SimplexNoise({ random: rng(5) })
  for (let i = 0; i < rp.count; i++) {
    v.fromBufferAttribute(rp, i)
    const n = (k: number) => sx.noise3d(v.x * k, v.y * k, v.z * k), crack = Math.abs(n(0.75))
    v.multiplyScalar(1 + 0.09 * Math.sin(v.x * 2.3 + v.z * 1.7) + 0.05 * Math.sin(v.y * 5 + v.x * 3) + (0.05 * n(1.9) - 0.09 * Math.exp(-crack * 14) + 0.018 * n(5)) * clamp(Math.abs(v.x) + Math.abs(v.z) - 0.7, 0, 1)); v.y = v.y * 0.42; rp.setXYZ(i, v.x, v.y, v.z)
  }
  rg.computeVertexNormals()
  const rock = mesh(rg, patch(pbr('rock', { scale: 0.55, grey: 0.6, tint: '#8f8d8c', bump: 1.3, vary: 0.35 }), {
    fColor: 'float moss=smoothstep(.05,.55,fbm(vO.xz*1.9+4.)+vN.y*.5-.35+(sN.b-.7)*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.095,.035)*(.6+.9*sC.g*3.),moss*.85);',
    fRough: 'roughnessFactor=mix(roughnessFactor,1.,moss);',
  }), 0, -0.98, -0.1)
  scene.add(rock)

  // the wearable, with the parts that are on the real board
  const unit = new THREE.Group()
  const shell = mat('#d8582f', 0.55), pcb = patch(mat('#123b36', 0.45, { clearcoat: 0.6, clearcoatRoughness: 0.35 }), {
    fColor: `vec2 q=vO.xy*22.;vec2 i=floor(q);float t=step(.86,abs(fract(q.y)-.5)*2.)*step(.35,hash2(vec2(floor(q.x*.22),i.y)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.42,.36),t*.55);float h=length(fract(vO.xy*9.)-.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.6,.32),smoothstep(.14,.1,h)*step(.72,hash2(floor(vO.xy*9.))));`,
  })
  const black = mat('#101214', 0.5), can = mat('#c3c5c4', 0.3, { metalness: 0.95 }), gold = mat('#d9b36a', 0.35, { metalness: 0.9 }), strap = pbr('weave', { scale: 2.2, grey: 1, tint: '#5b6066', bump: 1.2 })
  const add = (m: THREE.Object3D) => { unit.add(m); return m }
  add(mesh(new RoundedBoxGeometry(2.1, 1.36, 0.2, 6, 0.1), shell, 0, 0, -0.03))
  add(mesh(new RoundedBoxGeometry(1.94, 1.2, 0.02, 4, 0.01), black, 0, 0, 0.066))
  add(mesh(new RoundedBoxGeometry(1.88, 1.14, 0.03, 3, 0.012), pcb, 0, 0, 0.082))
  // display
  const D = { mode: 'safe', src: 'BUTTON' }
  const oled = canvasTex(512, 256, (c) => {
    c.fillStyle = '#020405'; c.fillRect(0, 0, 512, 256); c.fillStyle = GREEN; c.textBaseline = 'middle'
    const t = (s: string, y: number, px: number, w = 650) => { c.font = font(px, w); c.fillText(s, 26, y) }
    if (D.mode === 'safe') { t('RAKSHA IoT', 46, 34); c.fillRect(26, 74, 460, 3); t('SAFE', 134, 74, 700); t('BLE linked   Mic armed', 214, 30, 500) }
    else if (D.mode === 'sos') { c.fillRect(0, 0, 512, 92); c.fillStyle = '#020405'; t('EMERGENCY', 47, 54, 700); c.fillStyle = GREEN; t('SOS SENT', 146, 60, 700); t(`Source: ${D.src}`, 218, 32, 500) }
    else { t('CALL RECEIVED', 60, 44, 700); c.fillRect(26, 98, 460, 3); t('Help is coming', 150, 48, 700); t(`After ${D.src} hops`, 214, 32, 500) }
  })
  add(mesh(new RoundedBoxGeometry(0.98, 0.6, 0.05, 3, 0.012), mat('#16314f', 0.45), -0.36, 0.2, 0.122))
  add(mesh(new RoundedBoxGeometry(0.92, 0.48, 0.03, 3, 0.01), mat('#050607', 0.12, { clearcoat: 1 }), -0.36, 0.18, 0.15))
  add(mesh(new THREE.PlaneGeometry(0.84, 0.42), patch(mat('#000', 0.2, { emissive: '#fff', emissiveMap: oled, emissiveIntensity: 1.5 }), {}), -0.36, 0.18, 0.1665, false))
  // help button
  const cap = add(mesh(new THREE.CylinderGeometry(0.2, 0.215, 0.11, 48).rotateX(Math.PI / 2), mat('#e3261b', 0.32, { clearcoat: 0.8 }), 0.6, 0.26, 0.17)) as THREE.Mesh
  add(mesh(new THREE.TorusGeometry(0.235, 0.022, 12, 60), can, 0.6, 0.26, 0.12))
  // ESP32
  add(mesh(box(0.72, 0.36, 0.03), black, -0.5, -0.33, 0.11)); add(mesh(new RoundedBoxGeometry(0.4, 0.29, 0.045, 3, 0.01), can, -0.43, -0.33, 0.14))
  const lab = canvasTex(256, 180, (c) => { c.fillStyle = '#b9bbba'; c.fillRect(0, 0, 256, 180); c.fillStyle = '#44494b'; c.font = font(29, 650); c.fillText('ESP32', 24, 60); c.font = font(20, 500); c.fillText('WROOM-32', 24, 94) })
  add(mesh(new THREE.PlaneGeometry(0.36, 0.25), mat('#fff', 0.35, { map: lab, metalness: 0.7 }), -0.43, -0.33, 0.1635, false))
  for (let i = 0; i < 13; i++) for (const y of [-0.17, -0.49]) add(mesh(box(0.022, 0.022, 0.07), gold, -0.82 + i * 0.053, y, 0.12))
  // microphone with its trimmer, siren, two lights
  add(mesh(box(0.34, 0.24, 0.025), mat('#1d4fa0', 0.45), 0.15, -0.36, 0.108)); add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 32).rotateX(Math.PI / 2), can, 0.09, -0.36, 0.15)); add(mesh(new THREE.CircleGeometry(0.06, 28), black, 0.09, -0.36, 0.187, false)); add(mesh(box(0.08, 0.08, 0.06), mat('#2a6bd0', 0.4), 0.24, -0.33, 0.145))
  const siren = add(mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.15, 44).rotateX(Math.PI / 2), black, 0.62, -0.3, 0.17)); add(mesh(new THREE.CircleGeometry(0.045, 24), mat('#000', 1), 0.62, -0.3, 0.2465, false))
  const led = (x: number, col: string) => { const m = mat(col, 0.25, { emissive: col, emissiveIntensity: 0 }); add(mesh(new THREE.CapsuleGeometry(0.034, 0.05, 8, 16).rotateX(Math.PI / 2), m, x, -0.07, 0.15)); return m }
  const red = led(0.44, '#ff2a1a'), green = led(0.6, '#35e06f')
  for (const [x, y] of [[-0.94, 0.57], [0.94, 0.57], [-0.94, -0.57], [0.94, -0.57]]) add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20).rotateX(Math.PI / 2), can, x * 0.93, y * 0.88, 0.1))
  // strap, falling over the rock on both sides
  const curve = (s: number) => new THREE.CatmullRomCurve3([V(s * 1.0, 0, -0.06), V(s * 1.35, -0.03, -0.12), V(s * 1.85, -0.2, -0.45), V(s * 2.15, -0.62, -0.75), V(s * 2.3, -1.2, -0.8)])
  for (const s of [-1, 1]) {
    const e = new THREE.Shape([[-0.36, -0.03], [0.36, -0.03], [0.36, 0.03], [-0.36, 0.03]].map(([a, b]) => new THREE.Vector2(b, a)))
    add(mesh(new THREE.ExtrudeGeometry(e, { steps: 60, bevelEnabled: false, extrudePath: curve(s) }), strap)); add(mesh(new RoundedBoxGeometry(0.1, 0.86, 0.1, 3, 0.03), can, s * 1.1, 0, -0.05))
  }
  unit.position.set(0, 0.42, 0.55); unit.rotation.set(-0.42, 0.1, 0.03)
  scene.add(unit)

  // stones and dry stems round the big one, and midges in the last light
  const small = model('rocks', { tint: '#8d8a88' }); small.position.set(0.4, -1.6, -2.6); small.scale.setScalar(0.8); scene.add(small)
  const twig = model('twigs', { tint: '#8b7a66' }); twig.position.set(-2.7, -1.5, -0.6); twig.scale.setScalar(1.2); twig.rotation.y = 1.9; scene.add(twig)
  motes(w, { n: 70, at: [0, 1, -1], size: [12, 3.4, 9], r: 0.012, color: '#ffc9a0', k: 0.5, speed: 1.6 })

  // relays on the hills, and the camp
  const lampG = new THREE.SphereGeometry(0.075, 14, 10), steel = mat('#8b9196', 0.4, { metalness: 0.8 })
  const relays = NODES.map(([x, z], i) => {
    const y = hill(x, z), o = new THREE.Group(), lamp = mesh(lampG, glow('#ffb36b', 1), 0, 1.86, 0, false)
    o.position.set(x, y, z)
    const hit = mesh(box(1.4, 3, 1.4), new THREE.MeshBasicMaterial({ visible: false }), 0, 1.2, 0, false)
    if (i) {
      o.add(lamp, hit)
      if (i < NODES.length - 1) { o.add(mesh(cyl(0.025, 1.8, 8), steel, 0, 0.9, 0), mesh(box(0.2, 0.3, 0.12), mat('#d8582f', 0.6), 0, 1.35, 0.05)); for (const a of [0, 2.1, 4.2]) { const s = mesh(cyl(0.012, 1.2, 6), steel, Math.cos(a) * 0.22, 0.5, Math.sin(a) * 0.22); s.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * -0.4); o.add(s) } }
      scene.add(o)
    }
    const light = i ? new THREE.PointLight('#ffb36b', 0, 7, 1.6) : null
    if (light && !low) { light.position.set(0, 1.7, 0.4); o.add(light) }
    return { o, lamp, hit, light, on: true, k: 0, top: V(x, y + 1.86, z) }
  })
  const tent = new THREE.ConeGeometry(0.75, 0.95, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0), warm = new THREE.MeshStandardMaterial({ color: '#c98a4a', emissive: '#ff9c45', emissiveIntensity: 0.9, roughness: 1 })
  for (const [x, z, s] of [[0, 0.6, 1.5], [1.6, 0.2, 1.2], [-1.6, -0.2, 1.3]]) { const t = mesh(tent, warm, 2.6 + x, hill(2.6 + x, -42 + z) - 0.05, -42 + z); t.scale.setScalar(s); scene.add(t) }

  // the call itself: a bead of light with a short tail
  const bead = mesh(new THREE.SphereGeometry(0.1, 16, 12), glow('#ff5a35', 7), 0, -9, 0, false)
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(), V(0, 1, 0)), 1, 0.02, 6), glow('#ff5a35', 1.6)); tail.visible = false
  scene.add(bead, tail)
  const wave = [0, 1, 2].map(() => { const m = mesh(new THREE.TorusGeometry(1, 0.006, 6, 90), new THREE.MeshBasicMaterial({ color: '#ff6a48', transparent: true, opacity: 0, depthWrite: false }), 0.62, -0.3, 0.27, false); unit.add(m); return m })

  let path: number[] = [], t = -1, press = 0, seen = 0
  const route = () => {
    const from = new Map<number, number>([[0, -1]]), q = [[0, 0]]
    while (q.length) {
      const [n, d] = q.shift()!
      if (n === NODES.length - 1) { const o = [n]; while (from.get(o[0])! >= 0) o.unshift(from.get(o[0])!); return o }
      if (d === HOPS) continue
      relays.forEach((x, i) => { if (!from.has(i) && x.on && Math.hypot(NODES[i][0] - NODES[n][0], NODES[i][1] - NODES[n][1]) < REACH) { from.set(i, n); q.push([i, d + 1]) } })
    }
    return []
  }
  const idle = () => say('aegis-status', 'Tap a relay in the hills to switch it off. The call finds another way.')
  const send = (src: string) => {
    path = route(); t = 0; press = 1; seen = 0; D.mode = 'sos'; D.src = src; oled.redraw()
    say('aegis-status', src === 'SCREAM' ? 'Scream detected. Siren on, calling for help.' : 'Siren on, calling for help.')
    drop(2.6, 0.12); setTimeout(() => drop(2.1, 0.12), 170); setTimeout(() => drop(2.6, 0.12), 340)
  }
  on('sos', () => send('BUTTON')); on('scream', () => send('SCREAM'))
  idle()
  let hot: 'cap' | number | null = null
  const A = V(), B = V(), HOP = 0.62
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.t
      frameCam(camera, f.aspect, -1, 1.12, 0.2)
      dolly(camera, f, [[-1, [0.4, 2.6, 9.5], [0, 0.9, -6]], [0, [0.35, 1.02, 6.5], [0, 0.72, 0]], [1, [-0.35, 1.5, 6.9], [0.1, 0.98, -1]], [2, [-0.3, 3.4, 4.6], [1.5, 1.6, -30]]], 0.35)
      hot = null
      if (f.active) {
        if (f.ray.intersectObject(unit, true)[0]) hot = 'cap'
        else { const i = relays.findIndex((x, i) => i && i < NODES.length - 1 && f.ray.intersectObject(x.hit)[0]); if (i > 0) hot = i }
        emit('cursor', hot !== null)
      }
      press = damp(press, 0, 7, f.dt); cap.position.z = 0.17 - press * 0.06
      const live = t >= 0
      if (live) t += f.dt
      const on_ = live && t < 7, flash = on_ ? Math.pow(Math.max(0, Math.sin(t * 9)), 2) : 0
      red.emissiveIntensity = flash * 9; green.emissiveIntensity = on_ ? 0 : 2.2 + Math.sin(f.t * 1.6) * 0.6
      siren.position.z = 0.17 + (on_ && !f.calm ? Math.sin(t * 90) * 0.003 : 0)
      wave.forEach((m, i) => { const k = on_ ? (t * 0.9 + i / 3) % 1 : 0; m.scale.setScalar(0.2 + k * 1.5); (m.material as THREE.MeshBasicMaterial).opacity = on_ ? (1 - k) * 0.55 : 0 })
      bead.visible = tail.visible = false
      if (live) {
        const h = (t - 0.7) / HOP, i = Math.floor(h)
        if (path.length && h >= 0 && i < path.length - 1) {
          const k = h - i, a = i ? A.copy(relays[path[i]].top) : A.set(0.4, 1.0, 0.6), b = B.copy(relays[path[i + 1]].top)
          const e = k * k * (3 - 2 * k), at = (q: number) => a.clone().lerp(b, q).add(V(0, Math.sin(q * Math.PI) * 0.9, 0))
          bead.visible = true; bead.position.copy(at(e)); bead.scale.setScalar(1 + -bead.position.z * 0.05)
          if (k > 0.05) { const s = at(Math.max(0, e - 0.16)), d = bead.position.clone().sub(s); tail.visible = true; tail.position.copy(s); tail.scale.set(1 - s.z * 0.06, d.length(), 1 - s.z * 0.06); tail.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()) }
          if (i + 1 > seen) { seen = i + 1; if (i) relays[path[i]].k = 1; drop(1 + i * 0.16, 0.06); say('aegis-status', i ? `Hop ${i} of ${HOPS}.` : 'Looking for the nearest radio.') }
        }
        if (path.length && i >= path.length - 1 && D.mode === 'sos') { relays[path[path.length - 1]].k = 1; D.mode = 'done'; D.src = String(path.length - 1); oled.redraw(); drop(1.9, 0.1); say('aegis-status', `The camp has it, after ${path.length - 1} hops.`) }
        if (!path.length && t > 1.6 && seen === 0) { seen = 1; say('aegis-status', `Not enough radios left within ${HOPS} hops. Switch one back on.`) }
        if (t > 9) { t = -1; D.mode = 'safe'; oled.redraw(); idle() }
      }
      relays.forEach((x, i) => {
        if (!i) return
        x.k = damp(x.k, 0, 0.5, f.dt)
        const camp = i === NODES.length - 1, k = x.on ? (camp ? 3 : 1.5) + x.k * 12 + (hot === i ? 3 : 0) : hot === i ? 0.5 : 0.04
        ;(x.lamp.material as THREE.MeshBasicMaterial).color.set(x.k > 0.05 ? '#ff6a40' : '#ffb36b').multiplyScalar(k)
        x.lamp.scale.setScalar(1 + x.k * 1.2 + -x.top.z * 0.02)
        if (x.light) x.light.intensity = x.on ? (camp ? 9 : 2.4) + x.k * 26 : 0
      })
    },
    click() {
      if (hot === 'cap') { emit('sos'); return }
      if (hot) { const x = relays[hot]; x.on = !x.on; drop(x.on ? 1.3 : 0.6); const n = relays.filter((x) => !x.on).length; if (t < 0) say('aegis-status', n ? `${n} radio${n > 1 ? 's' : ''} off. Press for help to test it.` : 'All radios on.') }
    },
  }
}
