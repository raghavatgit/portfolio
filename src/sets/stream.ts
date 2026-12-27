import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { base, canvasTex, damp, frameCam, low, mat, mesh, patch, type Set3 } from '../gl/kit'

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void
const UI = "'Google Sans Flex', system-ui, sans-serif"

const chrome = (title: string, bar: string, ink: string, body: string, draw: Draw): Draw => (c, w, h) => {
  c.fillStyle = body; c.fillRect(0, 0, w, h)
  c.fillStyle = bar; c.fillRect(0, 0, w, 58)
  c.fillStyle = ink; c.font = `600 24px ${UI}`; c.textBaseline = 'middle'; c.fillText(title, 26, 30)
  c.strokeStyle = ink; c.lineWidth = 2.5
  c.beginPath()
  c.moveTo(w - 136, 30); c.lineTo(w - 118, 30)
  c.rect(w - 92, 21, 17, 17)
  c.moveTo(w - 48, 21); c.lineTo(w - 31, 38); c.moveTo(w - 31, 21); c.lineTo(w - 48, 38)
  c.stroke()
  c.save(); c.translate(0, 58); draw(c, w, h - 58); c.restore()
}

const code: Draw = (c, w, h) => {
  c.fillStyle = '#10151c'; c.fillRect(0, 0, 200, h)
  c.font = `500 21px ${UI}`; c.fillStyle = '#93a0b0'
  ;['src', '   hide.rs', '   main.rs', '   tray.rs', 'ui', '   App.tsx', 'Cargo.toml'].forEach((t, i) => {
    if (i === 1) { c.fillStyle = '#26303d'; c.fillRect(0, 18 + i * 42, 200, 40) }
    c.fillStyle = i === 1 ? '#fff' : '#93a0b0'; c.fillText(t, 24, 38 + i * 42)
  })
  const K = '#ff8a5c', F = '#ffd166', S = '#8fd6ff', T = '#e8edf3', G = '#6f7f92'
  const L: [string, string][][] = [
    [['// The window stays on your screen,', G]], [['// and is left out of every capture.', G]],
    [['pub fn ', K], ['hide', F], ['(w: ', T], ['HWND', S], [') -> ', T], ['Result', S], ['<()> {', T]],
    [['    unsafe ', K], ['{', T]], [['        SetWindowDisplayAffinity', F], ['(', T]], [['            w,', T]],
    [['            WDA_EXCLUDEFROMCAPTURE', S], [',', T]], [['        )', T]], [['    }', T]], [['}', T]], [[' ', T]],
    [['pub fn ', K], ['show', F], ['(w: ', T], ['HWND', S], [') -> ', T], ['Result', S], ['<()> {', T]],
    [['    unsafe ', K], ['{ ', T], ['SetWindowDisplayAffinity', F], ['(w, ', T], ['WDA_NONE', S], [') }', T]], [['}', T]],
  ]
  c.font = '500 23px Consolas, ui-monospace, monospace'
  L.forEach((l, i) => {
    let x = 272
    c.fillStyle = '#465364'; c.fillText(String(i + 1).padStart(2), 222, 38 + i * 38)
    for (const [t, col] of l) { c.fillStyle = col; c.fillText(t, x, 38 + i * 38); x += c.measureText(t).width }
  })
  void w
}

const chat: Draw = (c, w) => {
  const say: [string, boolean][] = [['Is the cake sorted?', false], ['Yes. It’s in my fridge.', true], ['They’re watching your stream right now', false], ['They can’t see this window', true]]
  c.font = `560 27px ${UI}`
  say.forEach(([t, me], i) => {
    const tw = c.measureText(t).width + 48, y = 34 + i * 92
    c.fillStyle = me ? '#ff5a2b' : '#e4e8ec'
    c.beginPath(); c.roundRect(me ? w - tw - 28 : 28, y, tw, 66, 30); c.fill()
    c.fillStyle = me ? '#0c0e11' : '#14181d'; c.fillText(t, me ? w - tw - 4 : 52, y + 34)
  })
  c.fillStyle = '#eef1f3'; c.beginPath(); c.roundRect(28, 420, w - 56, 64, 30); c.fill()
  c.fillStyle = '#5c6670'; c.fillText('Message', 54, 453)
}

const notes: Draw = (c) => {
  c.fillStyle = '#191406'; c.font = `720 38px ${UI}`; c.fillText('Surprise party', 34, 52)
  c.font = `540 29px ${UI}`
  ;['Friday, half past seven', 'Hide the balloons', 'Lights off until the door opens', 'Nobody tells them', 'Buy more candles'].forEach((t, i) => {
    const y = 122 + i * 62
    c.strokeStyle = '#191406'; c.lineWidth = 3; c.strokeRect(36, y - 15, 28, 28)
    if (i < 2) { c.beginPath(); c.moveTo(42, y - 2); c.lineTo(49, y + 6); c.lineTo(66, y - 18); c.stroke() }
    c.fillText(t, 84, y)
  })
}

const game: Draw = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#173d63'); g.addColorStop(0.5, '#e98b5d'); g.addColorStop(0.72, '#ffd9a0')
  c.fillStyle = g; c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(w * 0.66, h * 0.48, 54, 0, 7); c.fill()
  ;['#9c5a5a', '#5b3f55', '#2b2a3e', '#12151f'].forEach((col, k) => {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, h)
    for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.56 + k * 0.1) - Math.sin(x * (0.006 + k * 0.004) + k * 2.1) * (46 - k * 7) - Math.sin(x * 0.031 + k) * 11)
    c.lineTo(w, h); c.fill()
  })
  c.fillStyle = '#12151f'
  for (let i = 0; i < 30; i++) { const x = (i * 97) % w, s = 26 + ((i * 31) % 34), y = h * 0.93; c.beginPath(); c.moveTo(x, y - s * 1.7); c.lineTo(x + s * 0.42, y); c.lineTo(x - s * 0.42, y); c.fill() }
  c.fillStyle = '#ffffffd0'; c.fillRect(30, h - 48, 220, 14); c.fillStyle = '#ff5a2b'; c.fillRect(30, h - 48, 158, 14)
}

/** Windows hang in the air. The frame shows what a viewer gets, so private ones dissolve inside it. */
export function stream(): Set3 {
  const b = base({ fov: 27, floor: -0.02, shadow: 0.34, area: 5.5, key: 2.6, from: [-4, 9, 6] })
  const view = { uPV: { value: new THREE.Matrix4() }, uRect: { value: new THREE.Vector4(9, 9, 1, 1) }, uTime: { value: 0 }, uAsp: { value: 1 } }
  const list: { g: THREE.Group; at: THREE.Vector3; ry: number }[] = []
  const add = (w: number, h: number, px: number, draw: Draw, x: number, y: number, z: number, ry: number, hidden: boolean) => {
    const g = new THREE.Group()
    const tex = canvasTex(px, Math.round((px * h) / w), draw)
    const back = mat('#1b2026', 0.35, { clearcoat: 1 })
    const face = mat('#ffffff', 0.38, { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.34, envMapIntensity: 0.35 })
    if (hidden) for (const m of [back, face]) patch(m, {
      uniforms: view,
      fHead: `uniform mat4 uPV;uniform vec4 uRect;uniform float uTime,uAsp;float rimS;`,
      fColor: `vec4 cp=uPV*vec4(vW,1.);vec2 sp=cp.xy/cp.w-uRect.xy;sp.x*=uAsp;vec2 hs=uRect.zw*vec2(uAsp,1.);
        vec2 qd=abs(sp)-hs+.05;float sd=length(max(qd,0.))+min(max(qd.x,qd.y),0.)-.05;
        sd+=.022*snoise(sp*5.+uTime*.35)+.012*snoise(sp*13.-uTime*.5);
        if(sd<0.)discard;rimS=1.-smoothstep(.0,.034,sd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.004),smoothstep(.1,.5,rimS));`,
      fRough: 'roughnessFactor=mix(roughnessFactor,.04,rimS);',
      fEmit: 'totalEmissiveRadiance*=1.-smoothstep(.1,.5,rimS);',
    })
    g.add(mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.09, 3, 0.04), back))
    const f = mesh(new THREE.PlaneGeometry(w, h), face, 0, 0, 0.052)
    f.castShadow = false
    g.add(f)
    g.position.set(x, y, z); g.rotation.y = ry
    b.scene.add(g)
    list.push({ g, at: new THREE.Vector3(x, y, z), ry })
  }
  add(3.7, 2.25, 1080, chrome('hide.rs', '#0b0f14', '#dfe6ee', '#151b23', code), -0.55, 2.35, -0.9, 0.12, false)
  add(2.5, 1.6, 860, chrome('Ridge Run', '#101a26', '#f4f6f8', '#101a26', game), 1.75, 1.15, 0.5, -0.24, false)
  add(1.75, 1.6, 620, chrome('Messages', '#ffffff', '#14181d', '#ffffff', chat), -1.75, 1.1, 0.75, 0.3, true)
  add(1.7, 1.45, 600, chrome('Notes', '#f5c542', '#191406', '#ffd85e', notes), 1.7, 2.75, -0.1, -0.2, true)

  // the viewfinder
  const W = 1.55, H = 1.02, T = 0.075
  const ring = new THREE.Shape(), hole = new THREE.Path()
  const rr = (s: THREE.Path, w: number, h: number, r: number) => {
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2, false)
    s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false)
  }
  rr(ring, W + T, H + T, 0.2); rr(hole, W, H, 0.13); ring.holes.push(hole)
  const skin = mat('#ff5a2b', 0.16, { clearcoat: 1, clearcoatRoughness: 0.05 })
  const frame = new THREE.Group()
  frame.add(mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 5, curveSegments: 14 }), skin))
  const tag = canvasTex(512, 96, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#0c0e11'; c.font = `700 50px ${UI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('What viewers see', w / 2, h / 2 + 3) })
  const lip = mesh(new RoundedBoxGeometry(1.5, 0.27, 0.14, 4, 0.06), skin, 0, H + 0.2, 0.06)
  const txt = mesh(new THREE.PlaneGeometry(1.3, 0.244), new THREE.MeshBasicMaterial({ map: tag, transparent: true }), 0, H + 0.2, 0.134, false)
  frame.add(lip, txt)
  b.scene.add(frame)

  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.7), hit = new THREE.Vector3(), goal = new THREE.Vector3(), v = new THREE.Vector3()
  let held = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.c, 0.7); skin.color.set(t.pop) },
    update(f) {
      const cam = b.camera
      cam.position.set(f.mx * 0.7, 2.35 + f.my * 0.25, 11.6 + (1 - f.enter) * 3)
      cam.lookAt(f.aspect > 1 ? -0.25 : 0, 1.6, 0)
      frameCam(cam, f.aspect, 1, 1.46)
      cam.updateMatrixWorld()
      list.forEach((w, i) => {
        const up = (1 - f.enter) * (2 + i * 0.7)
        w.g.position.set(w.at.x, w.at.y - up + (f.calm ? 0 : Math.sin(f.t * 0.6 + i * 1.7) * 0.05), w.at.z)
        w.g.rotation.set(f.my * 0.04 + up * 0.12, w.ry + f.mx * 0.09, 0)
      })
      const on = f.active && (f.mx || f.my) && !low && f.ray.ray.intersectPlane(plane, hit)
      held = damp(held, on ? 1 : 0, 3, f.dt)
      goal.set(Math.sin(f.t * 0.42) * 1.75, 1.75 + Math.cos(f.t * 0.42) * 0.55, 1.7)
      if (f.calm && !on) goal.set(-1.2, 1.3, 1.7)
      if (on) goal.lerp(v.set(THREE.MathUtils.clamp(hit.x, -1.5, 1.9), THREE.MathUtils.clamp(hit.y, 0.95, 2.9), 1.7), held)
      frame.position.x = damp(frame.position.x, goal.x, 7, f.dt)
      frame.position.y = damp(frame.position.y, goal.y, 7, f.dt)
      frame.position.z = 1.7
      frame.rotation.z = (goal.x - frame.position.x) * -0.06
      view.uPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      const lo = v.set(frame.position.x - W, frame.position.y - H, 1.76).project(cam), lx = lo.x, ly = lo.y
      const hi = v.set(frame.position.x + W, frame.position.y + H, 1.76).project(cam)
      view.uRect.value.set((lx + hi.x) / 2, (ly + hi.y) / 2, (hi.x - lx) / 2, (hi.y - ly) / 2)
      view.uTime.value = f.t; view.uAsp.value = f.aspect
    },
  }
}
