import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { base, canvasTex, damp, frameCam, mat, mesh, patch, type Set3 } from '../gl/kit'
import { drop } from '../ui/sound'

const UI = "'Google Sans Flex', system-ui, sans-serif"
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
  const b = base({ fov: 30, floor: false, area: 6, key: 0.35, from: [-2, 8, 6] })
  const top = patch(mat('#0a0b0e', 0.72), {
    fHead: 'uniform float uOff;',
    fEmit: `vec2 p=vO.xy*.42+vec2(3.1,1.7);p+=.35*vec2(snoise(p*.7),snoise(p*.7+9.));float h=(fbm(p)*.5+.5)*13.;
      float w=fwidth(h);float l=abs(fract(h-.5)-.5);float big=step(abs(fract(floor(h+.5)/5.)),.01);
      float k=1.-smoothstep(w*(.35+big*.9),w*(1.+big*1.1),l);
      vec2 q=vO.xy-vec2(1.55,-1.95);float x=max(step(abs(q.x),.012)*step(abs(q.y),.09),step(abs(q.y),.012)*step(abs(q.x),.09));
      float lit=(1.-.85*smoothstep(1.7,2.6,vO.x+vO.y*.12))*(.05+.42*exp(-pow(length((vO.xy-vec2(-.2,1.4))*vec2(.55,.62)),2.)*.42));
      totalEmissiveRadiance+=vec3(.75,.82,.95)*max(k,x)*lit;`,
    uniforms: { uOff: { value: 0 } },
  })
  const pad = mesh(new THREE.PlaneGeometry(13, 7.4), top, 0, 0, 0.6); pad.rotation.x = -Math.PI / 2; b.scene.add(pad)
  const wallU = { uBg: { value: new THREE.Color() } }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.ShaderMaterial({ uniforms: wallU, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform vec3 uBg;void main(){vec2 d=max(abs(v-vec2(-.35,-4.9))-vec2(2.1,1.05),0.);float g=length(d);vec3 c=uBg+vec3(.05,.24,.95)*(.85*exp(-g*1.5)+.22*exp(-g*.55));gl_FragColor=vec4(c,1.);}' }))
  wall.position.set(0, 7, -3.1); b.scene.add(wall)

  // monitor
  const dark = mat('#0c0e11', 0.4, { clearcoat: 0.6 }), white = mat('#e9e9ec', 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.3 })
  let typed = ''
  const view = canvasTex(1280, 720, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e4e8f3'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    // a bloom of folded sheets, like the wallpaper on the real one
    c.save(); c.translate(w * 0.5, h * 0.86)
    const petals: [number, number, number][] = [[-1.05, 330, 0.62], [-0.45, 470, 0.72], [0.62, 390, 0.7], [0.12, 520, 0.6]]
    for (const [a, len, fat] of petals) for (let i = 0; i < 15; i++) {
      const k = 1 - i / 15, L = len * (0.35 + 0.65 * k), W = len * fat * (0.25 + 0.55 * k)
      c.save(); c.rotate(a + i * 0.014)
      const s = c.createLinearGradient(-W, -L, W, 0); s.addColorStop(0, '#f3f4fb'); s.addColorStop(0.5, i % 2 ? '#8d93b4' : '#a9aecb'); s.addColorStop(1, '#5d6288')
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-W * 1.1, -L * 0.3, -W * 0.8, -L * 1.05, 0, -L); c.bezierCurveTo(W * 0.9, -L * 1.02, W * 0.8, -L * 0.25, 0, 0)
      c.fillStyle = s; c.fill(); c.strokeStyle = '#ffffffb0'; c.lineWidth = 2.4; c.stroke(); c.restore()
    }
    c.restore()
    if (typed) { c.fillStyle = '#0c0e11'; c.font = `760 82px ${UI}`; c.textBaseline = 'top'; let t = typed; while (c.measureText(t).width > w - 130) t = t.slice(1); c.fillText(t, 60, 54); c.fillRect(66 + c.measureText(t).width, 58, 7, 76) }
    c.fillStyle = '#ffffffd8'; c.beginPath(); c.roundRect(w / 2 - 150, h - 52, 300, 40, 12); c.fill()
    ;['#2f6bff', '#ff5a2b', '#1f9d63', '#12161b', '#f5b82e'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.roundRect(w / 2 - 126 + i * 54, h - 44, 24, 24, 6); c.fill() })
  })
  const mon = new THREE.Group(); mon.position.set(-0.35, 2.1, -1.75); mon.rotation.set(-0.06, 0.1, 0); b.scene.add(mon)
  mon.add(mesh(new RoundedBoxGeometry(4.3, 2.5, 0.12, 4, 0.05), dark))
  const lit = mesh(new THREE.PlaneGeometry(4.16, 2.34), new THREE.MeshBasicMaterial({ map: view }), 0, 0.02, 0.062, false); mon.add(lit)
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
  const keys = new Map<string, { g: THREE.Group; y: number; to: number; m: THREE.MeshPhysicalMaterial }>(), hot = new THREE.Color('#ff5a2b'), cool = new THREE.Color('#ececef')
  let n = 0
  ROWS.forEach((row, ri) => {
    let x = -7.95
    row.forEach(([code, , w = 1]) => {
      if (!caps.has(w)) caps.set(w, cap(w))
      const g = new THREE.Group(), m = mat('#ececef', 0.5); g.add(mesh(caps.get(w)!, m))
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
  const soft = mat('#54575e', 0.95)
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

  const press = (code: string, down: boolean) => { const k = keys.get(code); if (k) { k.to = down ? 1 : 0; if (down) k.y = Math.max(k.y, 0.6) } }
  let spin = 0, auto = 0
  const script: [string, string][] = [['KeyH', 'h'], ['KeyE', 'e'], ['KeyL', 'l'], ['KeyL', 'l'], ['KeyO', 'o']]
  let human = false, si = 0, nextKey = 1.2
  const show = () => view.redraw()
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.d, 0.13); wallU.uBg.value.set(t.d).multiplyScalar(0.55); (b.scene.background as THREE.Color).copy(wallU.uBg.value); hot.set(t.pop) },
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
      cam.position.set(1.5 + f.mx * 0.9, 5.1 + f.my * 0.5 + (1 - f.enter), 9.4 - f.hold * 0.5 + (1 - f.enter) * 2)
      cam.lookAt(-0.3, 1.05, 0)
      frameCam(cam, f.aspect, -1, 1.2)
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
