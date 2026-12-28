import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { box, cyl, damp, dolly, frameCam, low, mat, mesh, motes, patch, relief, rng, V, world, type Set3 } from '../gl/kit'
import { drop } from '../ui/sound'

export function pc(): Set3 {
  // inside a computer case with the side panel off, on a bench in a photographed studio
  const w = world({
    photo: { env: 'studio', turn: -0.16 }, env: 0.5, key: 6, keyColor: '#ffe9d0', from: [-4.5, 7.5, 6.5], area: 5, soft: 4.5, fov: 30, fog: ['#0b0c0d', 0.012],
    fx: { ao: [0.35, 1.4], haze: 0.016, open: 0, hazeColor: '#ffdcb4', dof: 0.9, con: 1.12, sat: 0.95, shadows: '#e6eef6', lights: '#fff6ea' },
  })
  const { scene, camera } = w
  const r = rng(31), uDust = { value: 1 }, uBlow = { value: 0 }, uT = w.u.uT, u = { uDust, uBlow, uT }
  // dust lies on whatever faces up
  const dusty = (m: THREE.MeshPhysicalMaterial, amount = 1, extra = '') => patch(m, {
    uniforms: u, fHead: 'uniform float uDust;float dk;vec3 upN;',
    fColor: `${extra}upN=normalize(cross(dFdx(vW),dFdy(vW)));float du=smoothstep(.15,.95,upN.y),dn=.5+.5*fbm(vW.xz*2.2+vW.y*1.7);dk=uDust*${amount.toFixed(2)}*(du*(.36+.40*dn)+.09*dn)*(.88+.12*snoise(vW.xz*46.+vW.y*38.));dk=clamp(dk,0.,.9);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.235,.215)*(.7+.6*fbm(vW.xz*9.+vW.y*9.)),dk);`,
    fRough: 'roughnessFactor=mix(roughnessFactor,1.,dk);',
  })
  const black = dusty(mat('#121315', 0.5, { wear: 1 })), anod = dusty(mat('#2a2c2f', 0.36, { metalness: 0.9, wear: 1 }), 0.9), alu = dusty(mat('#c2c5c6', 0.3, { metalness: 1, wear: 1 }), 0.95), copper = mat('#c9764a', 0.2, { metalness: 1, wear: 1 }), rubber = mat('#0c0d0e', 0.75), gold = mat('#caa15a', 0.35, { metalness: 0.9 })

  // board
  // traces run in bundles and turn at 45 degrees; vias, pads and white print sit between them
  const board = dusty(mat('#0a0f0f', 0.42, { clearcoat: 0.7, clearcoatRoughness: 0.28 }), 0.35, `{vec2 q=vW.xy*2.2;vec2 cell=floor(q*.55);float a=hash2(cell);vec2 k=a>.62?q:a>.3?q.yx:vec2(q.x+q.y,q.y-q.x)*.7071;
    float px=fwidth(k.y*11.);float lane=floor(k.y*11.);float tr=smoothstep(.20+px,.20-px,abs(fract(k.y*11.)-.5))*step(.38,hash2(vec2(lane,floor(k.x*.6+hash2(vec2(lane,3.))*4.))));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.052,.050),tr*.9*(1.-smoothstep(.6,1.6,px)));
    vec2 vq=vW.xy*13.;vec2 vi=floor(vq);float v=length(fract(vq)-.5);float hv=step(.86,hash2(vi));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.30,.13),smoothstep(.20,.16,v)*hv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01),smoothstep(.09,.06,v)*hv);
    vec2 sq=vW.xy*vec2(9.,14.);vec2 si=floor(sq);float g3=step(.93,hash2(si+31.));vec2 sf=fract(sq)*vec2(5.,5.);float ink=step(.5,hash2(floor(sf)+si*7.))*step(1.,sf.y)*step(sf.y,4.)*step(.5,sf.x)*step(sf.x,4.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),ink*g3*.7);}`)
  // surface parts: hundreds of tiny resistors and capacitors with bright ends
  const smd = new THREE.InstancedMesh(new RoundedBoxGeometry(0.075, 0.036, 0.03, 1, 0.005), patch(mat('#ffffff', 0.4), { fColor: 'float en=step(.022,abs(vO.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55),en);' }), low ? 260 : 620), SM = new THREE.Matrix4(), SC = new THREE.Color()
  for (let i = 0; i < smd.count; i++) {
    const gx = -2.7 + Math.floor(r() * 52) * 0.115, gy = -3.1 + Math.floor(r() * 56) * 0.11
    smd.setMatrixAt(i, SM.makeRotationZ(r() < 0.6 ? 0 : Math.PI / 2).setPosition(gx, gy, 0.055)); smd.setColorAt(i, SC.set(r() < 0.6 ? '#1a1a1c' : r() < 0.6 ? '#8a6a48' : '#4a4d52'))
  }
  smd.receiveShadow = smd.castShadow = true; scene.add(smd)
  scene.add(mesh(new RoundedBoxGeometry(6.6, 6.9, 0.08, 3, 0.03), board, 0.3, 0, 0))
  const back = mesh(box(16, 14, 0.1), dusty(mat('#17191b', 0.7, { metalness: 0.4 }), 0.3), 0, 0, -0.55), roof = mesh(box(16, 0.12, 8), black, 0, 4.4, 3), floor = mesh(box(16, 0.12, 8), black, 0, -4.1, 3)
  scene.add(back, roof, floor)
  // small parts: chokes, capacitors, chips
  const chk: THREE.BufferGeometry[] = [], cap: THREE.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) { chk.push(new RoundedBoxGeometry(0.26, 0.24, 0.24, 2, 0.03).translate(-1.75, 1.9 - i * 0.3, 0.16)) }
  for (let i = 0; i < 6; i++) chk.push(new RoundedBoxGeometry(0.24, 0.26, 0.24, 2, 0.03).translate(-1.1 + i * 0.32, 2.55, 0.16))
  for (let i = 0; i < 12; i++) cap.push(cyl(0.085, 0.26, 20).rotateX(Math.PI / 2).translate(-1.45 + (i % 2) * 0.0, 1.9 - i * 0.2, 0.17))
  for (let i = 0; i < 9; i++) cap.push(cyl(0.08, 0.24, 20).rotateX(Math.PI / 2).translate(0.4 + r() * 2.8, -2.4 - r() * 0.8, 0.16))
  for (let i = 0; i < 16; i++) chk.push(box(0.1 + r() * 0.3, 0.1 + r() * 0.25, 0.06).translate(-1.6 + r() * 4.6, -0.9 - r() * 2.3, 0.07))
  scene.add(mesh(mergeGeometries(chk.map((g) => g.index ? g.toNonIndexed() : g))!, dusty(mat('#26282b', 0.55, { wear: 1 }), 0.8, `{vec3 l=vO;vec2 g=vec2(l.x*24.,l.y*24.);float ink=step(.45,hash2(floor(g)))*step(.6,vN.z)*step(.285,l.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22),ink*.5*step(.5,hash2(floor(l.xy*2.))));}`)), mesh(mergeGeometries(cap)!, alu))
  // power stage coolers
  const vr: THREE.BufferGeometry[] = []
  for (let i = 0; i < 9; i++) vr.push(new RoundedBoxGeometry(0.55, 0.22, 0.75, 2, 0.02).translate(-2.4, 2.1 - i * 0.29, 0.42))
  for (let i = 0; i < 8; i++) vr.push(new RoundedBoxGeometry(0.24, 0.42, 0.75, 2, 0.02).translate(-1.2 + i * 0.3, 3.0, 0.42))
  scene.add(mesh(mergeGeometries(vr)!, anod))

  // tower cooler
  const cool = new THREE.Group(); cool.position.set(0, 0.75, 0); scene.add(cool)
  const fins: THREE.BufferGeometry[] = []
  for (let i = 0; i < 34; i++) fins.push(box(0.95, 2.36, 0.018).translate(0.05, 0, 0.72 + i * 0.066))
  cool.add(mesh(mergeGeometries(fins)!, alu), mesh(new RoundedBoxGeometry(1.0, 2.42, 0.07, 3, 0.02), anod, 0.05, 0, 2.98), mesh(new RoundedBoxGeometry(0.95, 0.95, 0.24, 3, 0.03), alu, 0, 0, 0.26))
  for (let i = 0; i < 6; i++) { const y = -0.95 + i * 0.38; const c = new THREE.CatmullRomCurve3([V(0.05, y * 0.35, 0.28), V(0.05, y * 0.5, 0.42), V(0.05, y, 0.72), V(0.05, y, 3.02)]); cool.add(mesh(new THREE.TubeGeometry(c, 40, 0.062, 14), copper), mesh(new THREE.SphereGeometry(0.064, 18, 12), copper, 0.05, y, 3.02)) }
  // fans
  const blade = (R: number) => {
    const g = new THREE.PlaneGeometry(1, 1, 14, 10), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) + 0.5, q = p.getY(i) + 0.5, rad = R * (0.3 + 0.665 * q), an = a * (0.62 - 0.12 * q) + q * 0.42 + 0.16 * q * q, h = (a - 0.5) * (0.34 - 0.12 * q); p.setXYZ(i, Math.cos(an) * rad, Math.sin(an) * rad, h) }
    g.computeVertexNormals(); return g
  }
  const fan = (R: number, n: number) => {
    const o = new THREE.Group(), s = R * 1.05, sh = new THREE.Shape()
    sh.moveTo(-s + 0.12, -s); sh.lineTo(s - 0.12, -s); sh.quadraticCurveTo(s, -s, s, -s + 0.12); sh.lineTo(s, s - 0.12); sh.quadraticCurveTo(s, s, s - 0.12, s); sh.lineTo(-s + 0.12, s); sh.quadraticCurveTo(-s, s, -s, s - 0.12); sh.lineTo(-s, -s + 0.12); sh.quadraticCurveTo(-s, -s, -s + 0.12, -s)
    const h = new THREE.Path(); h.absarc(0, 0, R, 0, Math.PI * 2, true); sh.holes.push(h)
    o.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 48 }).translate(0, 0, -0.18), black))
    const rot = new THREE.Group(), bs: THREE.BufferGeometry[] = [], b = blade(R)
    for (let i = 0; i < n; i++) bs.push(b.clone().rotateZ((i / n) * Math.PI * 2))
    rot.add(mesh(mergeGeometries(bs)!, dusty(mat('#222427', 0.42, { side: THREE.DoubleSide, wear: 1 }), 0.7)), mesh(new THREE.CylinderGeometry(R * 0.32, R * 0.34, 0.3, 48).rotateX(Math.PI / 2), black), mesh(new THREE.CircleGeometry(R * 0.2, 40), mat('#c9cbca', 0.3, { metalness: 0.9 }), 0, 0, 0.155, false))
    o.add(rot)
    for (const x of [-1, 1]) for (const y of [-1, 1]) o.add(mesh(new RoundedBoxGeometry(0.17, 0.17, 0.4, 2, 0.03), mat('#8d4a33', 0.85), x * (s - 0.1), y * (s - 0.1), 0))
    return { o, rot }
  }
  const f1 = fan(1.12, 9); f1.o.position.set(-0.68, 0, 1.86); f1.o.rotation.y = -Math.PI / 2; cool.add(f1.o)
  const f2 = fan(1.05, 7); f2.o.position.set(-6.4, 1.3, 0.6); f2.o.rotation.y = Math.PI / 2; scene.add(f2.o)

  // memory, with a light for every part in use
  const cells: THREE.MeshBasicMaterial[] = []
  for (let s = 0; s < 4; s++) {
    const x = 1.55 + s * 0.31
    scene.add(mesh(new RoundedBoxGeometry(0.13, 3.3, 0.62, 3, 0.02), anod, x, 1.05, 0.5), mesh(box(0.2, 3.7, 0.16), rubber, x, 1.05, 0.12))
    for (let i = 0; i < 6; i++) { const m = new THREE.MeshBasicMaterial({ color: '#000' }); m.fog = false; cells.push(m); scene.add(mesh(new RoundedBoxGeometry(0.105, 0.5, 0.07, 3, 0.025), m, x, -0.35 + i * 0.56, 0.835, false)) }
  }
  // graphics card
  const gpu = new THREE.Group(); gpu.position.set(0.7, -1.55, 0); scene.add(gpu)
  gpu.add(mesh(new RoundedBoxGeometry(6.4, 0.07, 2.35, 3, 0.02), anod, 0, 0.3, 1.35), mesh(new RoundedBoxGeometry(6.3, 0.5, 2.25, 4, 0.05), black, 0, 0, 1.35), mesh(new RoundedBoxGeometry(6.0, 0.05, 0.03, 2, 0.01), alu, 0, 0.12, 2.485))
  for (let i = 0; i < 12; i++) gpu.add(mesh(new RoundedBoxGeometry(0.05, 0.02, 1.3, 1, 0.005), rubber, 1.4 + i * 0.13, 0.336, 1.4))
  for (const [x, z] of [[-2.9, 0.4], [-2.9, 2.3], [2.95, 0.4], [2.95, 2.3], [-0.2, 0.6], [-0.2, 2.1]]) gpu.add(mesh(cyl(0.05, 0.03, 18), gold, x, 0.345, z))
  // sleeved cables
  const cable = (pts: number[][], n: number, off: number[], col: string) => { const m = patch(mat(col, 0.8, { sheen: 0.6 }), { fColor: 'float wv=sin((vO.x+vO.y+vO.z)*190.)*sin((vO.x-vO.y+vO.z)*190.);diffuseColor.rgb*=.72+.34*wv;', fNormal: relief('.004*sin((vO.x+vO.y+vO.z)*190.)*sin((vO.x-vO.y+vO.z)*190.)') }), g = []; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2); g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z], k) => V(x + off[0] * a, y + off[1] * a, z + off[2] * a + Math.sin(k * 2 + i) * 0.015))), 60, 0.043, 8)) } scene.add(mesh(mergeGeometries(g)!, m)) }
  cable([[3.25, 0.6, 0.2], [3.55, 0.6, 0.9], [4.2, 0.5, 0.8], [4.8, 0.35, -0.5]], 12, [0, 0.105, 0], '#a9512f')
  cable([[2.6, -1.2, 1.5], [2.75, -0.7, 1.7], [3.7, -0.5, 1.3], [4.8, -0.9, -0.5]], 8, [0.1, 0, 0.02], '#c4beb2')

  // loose dust: each fleck has a place to lie and a way out
  const N = low ? 1600 : 5200, fg = new THREE.InstancedBufferGeometry(), tet = new THREE.IcosahedronGeometry(1, 0)
  fg.setAttribute('position', tet.attributes.position); fg.setAttribute('normal', tet.attributes.normal)
  const at: number[] = [], go: number[] = [], P = V()
  for (let i = 0; i < N; i++) {
    const k = r()
    if (k < 0.34) P.set(-2.4 + r() * 6.2, -1.2, 0.25 + r() * 2.2)
    else if (k < 0.52) P.set(-0.42, 0.75 + (r() - 0.5) * 2.3, 0.75 + r() * 2.2)
    else if (k < 0.66) { const a = r() * 6.28, q = 0.4 + r() * 0.7; P.set(-0.9 + r() * 0.1, 0.75 + Math.sin(a) * q, 1.86 + Math.cos(a) * q) }
    else if (k < 0.76) P.set(-0.42 + r() * 0.95, 1.95, 0.75 + r() * 2.2)
    else if (k < 0.88) P.set(1.5 + Math.floor(r() * 4) * 0.31 + r() * 0.1, 2.72, 0.2 + r() * 0.65)
    else P.set(-2.7 + r() * 6, -3 + r() * 6, 0.05 + r() * 0.05)
    at.push(P.x, P.y, P.z, r()); go.push(-2.5 - r() * 4, 0.6 + r() * 3.2, 1 + r() * 4, r())
  }
  fg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); fg.setAttribute('aGo', new THREE.InstancedBufferAttribute(new Float32Array(go), 4)); fg.instanceCount = N
  const fluff = mesh(fg, patch(mat('#8d857a', 1), {
    uniforms: u, vHead: 'attribute vec4 aAt,aGo;uniform float uBlow,uT;',
    vMain: `float dl=aAt.w*.45+clamp((aAt.x+3.)*.05,0.,.35);float k=clamp((uBlow*1.8-dl)/1.,0.,1.);float e=k*k;
      vec3 q=aAt.xyz+aGo.xyz*e+vec3(sin(k*9.+aAt.w*30.),cos(k*7.+aGo.w*30.),sin(k*8.+aGo.w*9.))*.22*k*(1.-k*.3);
      float s=(.006+.013*pow(aGo.w,3.))*(1.-smoothstep(.75,1.,k));transformed=q+position*vec3(1.,.55,1.)*s*(1.+.6*k);`,
  })); fluff.frustumCulled = false; fluff.castShadow = false; scene.add(fluff)

  motes(w, { n: 160, at: [-0.5, 0.6, 2.6], size: [8, 6, 5], r: 0.012, k: 0.35, color: '#ffe6c6' })

  // three changes, written down in order, taken back in reverse
  const names = ['memory cleared', 'leftovers removed', 'Windows tuned for games'], back_ = ['memory', 'leftovers', 'Windows settings']
  let done = 0, goal = 0, wait = 0
  const k = [0, 0, 0]
  const st = (s: string) => say('pc-status', s)
  st('Memory nearly full, leftovers everywhere.')
  on('tune', () => { if (goal === 3 && done === 3) st('Already clean. Undo takes back the last change.'); goal = 3 })
  on('undo', () => {
    goal = done
    if (!done) { st('Nothing to undo yet.'); return }
    done--; goal = done; drop(0.7, 0.06)
    st(done ? `Undone: ${back_[done]}. ${done} change${done > 1 ? 's' : ''} left on the list.` : 'Undone: memory. Everything is as it was.')
  })
  const on_ = new THREE.Color('#ff9a3c'), ok = new THREE.Color('#dfeee8'), c = new THREE.Color()
  let spin = 0
  return {
    scene, camera,
    update(f) {
      uT.value = f.calm ? 0 : f.t
      wait -= f.dt
      if (done < goal && wait <= 0) { done++; wait = 1.15; drop(1 + done * 0.2, 0.08); st(`${done} of 3 written down: ${names[done - 1]}.`) }
      for (let i = 0; i < 3; i++) k[i] = damp(k[i], done > i ? 1 : 0, i === 1 ? 1.5 : 3, f.dt || 1)
      uBlow.value = damp(uBlow.value, done > 1 ? 1 : 0, 1.3, f.dt || 1); uDust.value = 1 - k[1]
      const lit = 22 - k[0] * 16
      cells.forEach((m, i) => { const row = (i % 6) * 4 + Math.floor(i / 6), v = Math.min(1, Math.max(0, lit - row)); m.color.copy(c.copy(on_).lerp(ok, k[0])).multiplyScalar(0.012 + v * (1.25 + 0.15 * Math.sin(f.t * 3 + i))) })
      spin += f.dt * (f.calm ? 0 : 3.2 + k[1] * 5 + k[2] * 9)
      f1.rot.rotation.z = spin; f2.rot.rotation.z = -spin * 0.8
      frameCam(camera, f.aspect, 1, 1.12, 0.17)
      dolly(camera, f, [[-1, [-1.2, 3.4, 15], [0, 0.2, 0.6]], [0, [-4.3, 1.9, 9.6], [0.35, 0.05, 1.0]], [1, [-3.0, 1.35, 9.4], [0.45, 0.05, 1.0]], [2, [-3.4, 0.9, 4.2], [-0.4, 0.75, 1.8]]], 0.4)
    },
  }
}
