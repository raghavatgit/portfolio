import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on } from '../bus'
import { image, print } from '../gl/media'
import { canvasTex, cyl, damp, dolly, frameCam, glow, mat, mesh, model, motes, patch, pbr, V, world, type Set3 } from '../gl/kit'
import { drop } from '../ui/sound'

const UI = '"Host Grotesk", sans-serif'
type K = [code: string, label: string, w?: number]
const letters = (s: string): K[] => [...s].map((c) => [`Key${c}`, c])
const ROWS: K[][] = [
  [['Escape', 'esc'], ...Array.from({ length: 12 }, (_, i): K => [`F${i + 1}`, `F${i + 1}`]), ['Delete', 'del']],
  [['Backquote', '`'], ...[...'1234567890'].map((c): K => [`Digit${c}`, c]), ['Minus', '-'], ['Equal', '='], ['Backspace', 'back', 2], ['Home', 'home']],
  [['Tab', 'tab', 1.5], ...letters('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5], ['PageUp', 'pgup']],
  [['CapsLock', 'caps', 1.75], ...letters('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'enter', 2.25], ['PageDown', 'pgdn']],
  [['ShiftLeft', 'shift', 2.25], ...letters('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'shift', 1.75], ['ArrowUp', '↑'], ['End', 'end']],
  [['ControlLeft', 'ctrl', 1.25], ['MetaLeft', 'win', 1.25], ['AltLeft', 'alt', 1.25], ['Space', '', 6.25], ['AltRight', 'alt'], ['Fn', 'fn'], ['ControlRight', 'ctrl'], ['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']],
]

/** My real desk at night, rebuilt from a photo of it. The keyboard types. */
export function desk(): Set3 {
  const b = world({
    photo: { env: 'office', turn: 0.4 }, show: false, fov: 30, area: 6, env: 0.16, key: 0.35, keyColor: '#a9bce8', from: [-2, 8, 6], fog: ['#0b0d12', 0.004],
    fx: { ao: [0.4, 1.4], haze: 0.02, open: 0, hazeColor: '#8fa0d8', dof: 0.8, con: 1.08, sat: 0.95, shadows: '#e6ecfa', lights: '#fff3e4' },
  })
  const lampU = { value: 1 }
  const top = patch(pbr('weave', { scale: 1.15, grey: 1, tint: '#24272d', bump: 0.7, uniforms: { uOff: { value: 0 } } }), {
    fHead: 'uniform float uOff;',
    fEmit: `vec2 p=vO.xy*.42+vec2(3.1,1.7);p+=.35*vec2(snoise(p*.7),snoise(p*.7+9.));float h=(fbm(p)*.5+.5)*13.;
      float w=fwidth(h);float l=abs(fract(h-.5)-.5);float big=step(abs(fract(floor(h+.5)/5.)),.01);
      float k=1.-smoothstep(w*(.35+big*.9),w*(1.+big*1.1),l);
      vec2 q=vO.xy-vec2(1.55,-1.95);float x=max(step(abs(q.x),.012)*step(abs(q.y),.09),step(abs(q.y),.012)*step(abs(q.x),.09));
      float lit=(1.-.85*smoothstep(1.7,2.6,vO.x+vO.y*.12))*(.03+.26*exp(-pow(length((vO.xy-vec2(-.2,1.4))*vec2(.55,.62)),2.)*.42));
      totalEmissiveRadiance+=vec3(.75,.82,.95)*max(k,x)*lit*.6;`,
  })
  const pad = mesh(new THREE.PlaneGeometry(10.5, 5.6), top, 0.4, 0.004, 1.1); pad.rotation.x = -Math.PI / 2; b.scene.add(pad)
  const wall = mesh(new THREE.PlaneGeometry(40, 18), patch(pbr('plaster', { scale: 0.4, grey: 0.8, tint: '#7b8792', bump: 0.9, uniforms: { uL: lampU } }), {
    fHead: 'uniform float uL;',
    fEmit: 'vec2 d=max(abs(vW.xy-vec2(-.35,2.1))-vec2(1.9,.95),0.);float g=length(d);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.30,1.)*(3.2*exp(-g*1.7)+.7*exp(-g*.5));vec2 q=(vW.xy-vec2(-4.1,2.3))*vec2(.55,.5);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.60,.28)*1.5*uL*exp(-dot(q,q));',
  }), 0, 7, -3.1); wall.castShadow = false; b.scene.add(wall)
  // the desk itself runs on past the mat
  const oak = pbr('walnut', { scale: 0.4, tint: '#c4a78c', bump: 1, rough: 0.75, phys: { clearcoat: 0.4, clearcoatRoughness: 0.3 } }), under = mesh(new THREE.PlaneGeometry(40, 12).rotateX(-Math.PI / 2), oak, 0, -0.03, 1.6); b.scene.add(under)

  // monitor
  const dark = mat('#101215', 0.42, { clearcoat: 0.4, wear: 1 }), white = mat('#d6d6d8', 0.4, { clearcoat: 0.35, clearcoatRoughness: 0.3, wear: 0.8 })
  let typed = ''
  const paper = image('sky-lake', { mips: false, wrap: false })
  const view = canvasTex(1280, 720, (c, w, h) => {
    print(c, paper, 0, 0, w, h, 0.5, 0.55, 1)
    if (typed) { c.fillStyle = '#0c0e11'; c.font = `760 82px ${UI}`; c.textBaseline = 'top'; let t = typed; while (c.measureText(t).width > w - 130) t = t.slice(1); c.fillText(t, 60, 54); c.fillRect(66 + c.measureText(t).width, 58, 7, 76) }
    c.fillStyle = '#ffffffd8'; c.beginPath(); c.roundRect(w / 2 - 150, h - 52, 300, 40, 12); c.fill()
    ;['#2f6bff', '#ff5a2b', '#1f9d63', '#12161b', '#f5b82e'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.roundRect(w / 2 - 126 + i * 54, h - 44, 24, 24, 6); c.fill() })
  })
  paper.ready.then(() => view.redraw())
  const mon = new THREE.Group(); mon.position.set(-0.35, 2.1, -1.75); mon.rotation.set(-0.06, 0.1, 0); b.scene.add(mon)
  mon.add(mesh(new RoundedBoxGeometry(4.3, 2.5, 0.12, 4, 0.05), dark))
  const lit = mesh(new THREE.PlaneGeometry(4.16, 2.34), new THREE.MeshBasicMaterial({ map: view, color: '#c9ccd2' }), 0, 0.02, 0.062, false); mon.add(lit)
  b.scene.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.5, 24), dark, -0.35, 0.75, -1.95), mesh(new RoundedBoxGeometry(1.5, 0.06, 0.9, 4, 0.03), dark, -0.35, 0.03, -1.85))
  const face = new THREE.SpotLight('#dfe8ff', 95, 12, 1.15, 0.9, 1.7); face.position.set(-0.35, 2.7, -1.5); face.target.position.set(-0.2, 0, 1.5); face.castShadow = true; face.shadow.mapSize.setScalar(1024); face.shadow.radius = 6; face.shadow.normalBias = 0.03
  const blue = new THREE.PointLight('#2a63ff', 26, 9, 1.7); blue.position.set(-0.35, 2.4, -2.5)
  b.scene.add(face, face.target, blue)

  // keyboard
  const U = 0.176, kb = new THREE.Group(); kb.position.set(-0.75, 0, 0.85); kb.rotation.set(0.045, 0.16, 0); b.scene.add(kb)
  const wide = 16.4 * U
  kb.add(mesh(new RoundedBoxGeometry(wide + 0.02, 0.17, 6.75 * U, 5, 0.06), white, 0, 0.1, 0))
  const cap = (w: number) => {
    const g = new RoundedBoxGeometry(w * U - 0.014, 0.12, U - 0.014, 3, 0.026), p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const hw = (w * U - 0.014) / 2; p.setX(i, Math.sign(p.getX(i)) * Math.max(0, Math.abs(p.getX(i)) - 0.018 * (Math.abs(p.getX(i)) / hw))); p.setZ(i, p.getZ(i) * 0.8) }
    g.computeVertexNormals(); return g
  }
  const caps = new Map<number, THREE.BufferGeometry>(), CW = 128, COLS = 16
  const flat = ROWS.flat()
  const sheet = canvasTex(CW * COLS, CW * 6, (c) => {
    c.fillStyle = '#23262c'; c.textAlign = 'center'; c.textBaseline = 'middle'
    flat.forEach(([, l], i) => { c.font = `600 ${l.length > 1 ? 34 : 62}px ${UI}`; c.fillText(l, ((i % COLS) + 0.5) * CW, (Math.floor(i / COLS) + 0.5) * CW) })
  })
  const ink = new THREE.MeshStandardMaterial({ map: sheet, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })
  const keys = new Map<string, { g: THREE.Group; y: number; to: number; m: THREE.MeshPhysicalMaterial }>(), hot = new THREE.Color('#ff5a2b'), cool = new THREE.Color('#d4d4d6')
  let n = 0
  ROWS.forEach((row, ri) => {
    let x = -7.95
    row.forEach(([code, , w = 1]) => {
      if (!caps.has(w)) caps.set(w, cap(w))
      const g = new THREE.Group(), m = mat('#d4d4d6', 0.55); g.add(mesh(caps.get(w)!, m))
      const pl = new THREE.PlaneGeometry(U * 0.8, U * 0.8).rotateX(-Math.PI / 2), uv = pl.getAttribute('uv'), cx = n % COLS, cy = Math.floor(n / COLS)
      for (let i = 0; i < 4; i++) uv.setXY(i, (cx + uv.getX(i)) / COLS, 1 - (cy + 1 - uv.getY(i)) / 6)
      g.add(mesh(pl, ink, 0, 0.0615, 0, false))
      g.position.set((x + w / 2) * U, 0.235, (ri - 2.5) * U * 1.03); kb.add(g)
      keys.set(code, { g, y: 0, to: 0, m }); x += w; n++
    })
  })
  const knob = mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.15, 48), mat('#d5d8dc', 0.2, { metalness: 1 }), 7.35 * U, 0.25, -2.55 * U)
  knob.add(mesh(new THREE.BoxGeometry(0.014, 0.01, 0.08), dark, 0, 0.078, -0.055, false)); kb.add(knob)

  // headphones, lying on the mat with the microphone up
  const hp = new THREE.Group(); hp.position.set(-1.05, 0.05, 2.35); hp.rotation.set(0, 0.5, 0); b.scene.add(hp)
  const bow = new THREE.CatmullRomCurve3(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI; return new THREE.Vector3(Math.cos(a) * 0.86, 0.2 + Math.sin(a) * 0.1, Math.sin(a) * 1.02) }))
  const band = mesh(new THREE.TubeGeometry(bow, 90, 0.055, 16), white); band.scale.y = 1.6; hp.add(band)
  const soft = pbr('leather', { scale: 2.4, grey: 1, tint: '#7d8086', bump: 1.2 })
  for (const s of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(s * 0.84, 0.36, -0.12); c.rotation.set(0.1, 0, s * 1.05)
    c.add(mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.17, 48), white), mesh(new THREE.TorusGeometry(0.27, 0.105, 18, 48).rotateX(Math.PI / 2), soft, 0, 0.12 * 1, 0), mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 40), dark, 0, 0.09, 0)); hp.add(c)
  }
  const boom = new THREE.CatmullRomCurve3([[0.98, 0.3, -0.3], [1.02, 0.6, -0.42], [0.98, 0.95, -0.5], [0.95, 1.12, -0.52]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
  const foam = mesh(new THREE.SphereGeometry(0.115, 28, 20), soft, 0.95, 1.2, -0.52); foam.scale.y = 1.25
  hp.add(mesh(new THREE.TubeGeometry(boom, 30, 0.018, 10), dark), foam)

  // mouse
  const ms = new THREE.Group(); ms.position.set(1.12, 0, 1.75); ms.rotation.y = -0.25; b.scene.add(ms)
  const shell = new THREE.SphereGeometry(0.5, 56, 40), sp = shell.getAttribute('position')
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) * 2, y = sp.getY(i) * 2, z = sp.getZ(i) * 2; sp.setXYZ(i, x * 0.3 * (1 - 0.16 * Math.exp(-((z + 0.05) ** 2) * 9)), Math.max(0, y) * 0.33 * (1 + 0.22 * z), z * 0.52) }
  shell.computeVertexNormals()
  const wheel = mesh(new THREE.TorusGeometry(0.055, 0.026, 12, 28).rotateY(Math.PI / 2), dark, 0, 0.23, -0.27)
  ms.add(mesh(shell, white), wheel, mesh(new THREE.BoxGeometry(0.012, 0.012, 0.2), dark, 0, 0.17, -0.42, false))
  const led = mesh(new RoundedBoxGeometry(0.09, 0.02, 0.05, 2, 0.008), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#6a4dff', emissiveIntensity: 5 }), 0, 0.318, 0.02, false); ms.add(led)
  const cord = new THREE.CatmullRomCurve3([[1.0, 0.05, 1.27], [0.92, 0.04, 0.3], [1.2, 0.04, -0.8], [1.0, 0.04, -2.4]].map((p) => new THREE.Vector3(...(p as [number, number, number]))))
  b.scene.add(mesh(new THREE.TubeGeometry(cord, 80, 0.02, 10), white))

  // a jointed lamp, clamped to the back of the desk
  const steel = mat('#bdb8ac', 0.35, { clearcoat: 0.4, metalness: 0.4, wear: 1 }), lp = new THREE.Group(); lp.position.set(-3.9, 0, -1.75); b.scene.add(lp)
  const arm = (p: THREE.Vector3, q: THREE.Vector3, R: number) => { const d = q.clone().sub(p), m = mesh(cyl(R, d.length(), 16), steel); m.position.copy(p).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); lp.add(m) }
  const J = [V(0, 0.08, 0), V(-0.35, 1.75, 0), V(0.85, 3.0, 0.35), V(1.2, 2.75, 0.5)]
  for (const o of [-0.05, 0.05]) { arm(J[0].clone().add(V(o, 0, 0)), J[1].clone().add(V(o, 0, 0)), 0.022); arm(J[1].clone().add(V(o, 0, 0)), J[2].clone().add(V(o, 0, 0)), 0.022) }
  arm(J[2], J[3], 0.03); for (const j of [J[1], J[2]]) lp.add(mesh(cyl(0.085, 0.16, 28).rotateX(Math.PI / 2), dark, j.x, j.y, j.z)); lp.add(mesh(cyl(0.42, 0.08, 56), steel, 0, 0.04, 0))
  const head = new THREE.Group(); head.position.copy(J[3]); head.rotation.set(0.28, 0, 0.42); lp.add(head)
  const bulbM = glow('#ffd39a', 5)
  head.add(mesh(new THREE.LatheGeometry([[0.07, 0.24], [0.13, 0.2], [0.17, 0.02], [0.27, -0.13], [0.38, -0.3], [0.38, -0.315], [0.365, -0.315], [0.365, -0.3], [0.25, -0.13], [0.13, 0.0]].map(([x, y]) => new THREE.Vector2(x, y)), 64), mat('#9c3f24', 0.38, { clearcoat: 0.6, side: THREE.DoubleSide, wear: 1 })), mesh(new THREE.SphereGeometry(0.11, 24, 16), bulbM, 0, -0.12, 0, false))
  const warm = new THREE.SpotLight('#ffb870', 0, 11, 1.0, 0.75, 1.6); warm.position.set(-2.62, 2.5, -1.15); warm.target.position.set(-1.5, 0, 1.1); warm.castShadow = true; warm.shadow.mapSize.setScalar(1024); warm.shadow.radius = 5; warm.shadow.normalBias = 0.03
  b.scene.add(warm, warm.target)
  // tea, and something green
  const tea = new THREE.Group(); tea.position.set(1.75, 0, 0.35); b.scene.add(tea)
  tea.add(mesh(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.27, 0.04], [0.28, 0.56], [0.255, 0.56], [0.245, 0.08], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 60), mat('#a34628', 0.36, { clearcoat: 0.6, wear: 0.8 })), mesh(cyl(0.25, 0.004, 48), mat('#3a1a08', 0.05, { clearcoat: 1 }), 0, 0.48, 0), mesh(new THREE.TorusGeometry(0.15, 0.035, 14, 32, 3.5).rotateZ(-1.75).translate(0.31, 0.3, 0), mat('#a34628', 0.36, { clearcoat: 0.6, wear: 0.8 })))
  const pot = model('plant', { bump: 0.8, leaf: 0.5 }); pot.position.set(2.05, 0, -1.95); pot.scale.setScalar(1.7); pot.rotation.y = 1; b.scene.add(pot)
  motes(b, { n: 90, at: [-0.6, 1.6, 0.6], size: [7, 3, 4], r: 0.006, k: 0.45, color: '#ffe0bc' })
  let lampOn = true, lampK = 1
  const setLamp = (v: boolean) => { lampOn = v; const e = document.querySelector<HTMLElement>('[data-act=lamp]')!; e.setAttribute('aria-pressed', String(v)); e.textContent = v ? 'Lamp off' : 'Lamp on'; drop(v ? 1.3 : 0.9, 0.05) }
  on('lamp', () => setLamp(!lampOn))

  const press = (code: string, down: boolean) => { const k = keys.get(code); if (k) { k.to = down ? 1 : 0; if (down) k.y = Math.max(k.y, 0.6) } }
  let spin = 0, auto = 0
  const script: [string, string][] = [['KeyH', 'h'], ['KeyE', 'e'], ['KeyL', 'l'], ['KeyL', 'l'], ['KeyO', 'o']]
  let human = false, si = 0, nextKey = 1.2
  const show = () => view.redraw()
  return {
    scene: b.scene, camera: b.camera,
    key(e, down) {
      press(e.code, down)
      if (!down) return
      if (!human) { human = true; typed = '' }
      spin += 0.35
      if (!e.repeat) drop(0.45, 0.03)
      if (e.key.length === 1 && (e.key !== ' ' || typed)) typed = (typed + e.key).slice(-60)
      else if (e.key === 'Backspace') typed = typed.slice(0, -1)
      else if (e.key === 'Enter' || e.key === 'Escape') typed = ''
      // the space bar should type here, not scroll the page
      if (e.key === ' ' && typed) e.preventDefault()
      show()
    },
    click(f) {
      if (f.ray.intersectObject(head, true)[0]) { setLamp(!lampOn); return }
      const h = f.ray.intersectObjects([...keys.values()].map((k) => k.g.children[0]))[0]
      const code = h && [...keys].find(([, k]) => k.g.children[0] === h.object)?.[0]
      if (!code) return
      if (!human) { human = true; typed = '' }
      press(code, true); setTimeout(() => press(code, false), 130); drop(0.45, 0.05)
      const l = flat.find(([c]) => c === code)![1]
      if (l.length === 1) typed = (typed + l.toLowerCase()).slice(-60); else if (code === 'Space') typed += ' '; else if (code === 'Backspace') typed = typed.slice(0, -1); else if (code === 'Enter') typed = ''
      show()
    },
    update(f) {
      const cam = b.camera
      b.u.uT.value = f.calm ? 0 : f.t
      lampK = damp(lampK, lampOn ? 1 : 0, 14, f.dt || 1); lampU.value = lampK; warm.intensity = 95 * lampK; bulbM.color.set('#ffd39a').multiplyScalar(0.15 + 4.5 * lampK)
      frameCam(cam, f.aspect, -1, 1.28, 0.16)
      dolly(cam, f, [[-1, [3.5, 7, 12], [-0.4, 0.9, 0]], [0, [1.5, 4.7, 9.6], [-0.75, 1.15, 0]], [1, [0.8, 4.1, 8.9], [-0.75, 1.15, 0]], [2, [0.0, 2.6, 4.6], [-0.4, 1.9, -1.7]]], 0.6)
      if (!human && f.active && si < script.length) {
        auto += f.dt
        if (auto > nextKey) { const [code, ch] = script[si++]; auto = 0; nextKey = 0.24; typed += ch; press(code, true); setTimeout(() => press(code, false), 110); show() }
      }
      for (const k of keys.values()) {
        k.y = damp(k.y, k.to, k.to ? 60 : 16, f.dt)
        k.g.position.y = 0.235 - k.y * 0.045
        k.m.color.copy(cool).lerp(hot, k.y)
      }
      knob.rotation.y = damp(knob.rotation.y, spin, 9, f.dt)
    },
  }
}
