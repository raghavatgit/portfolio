import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { image } from '../gl/media'
import { box, canvasTex, cyl, damp, dolly, font, frameCam, glow, low, mat, mesh, motes, patch, pbr, relief, rng, through, V, world, type Set3 } from '../gl/kit'

export function agro(): Set3 {
  // an hour before sunset over a wheat field, the sun just out of the picture on the left
  const w = world({
    photo: { env: 'field', plate: 'field', turn: 0.135, gain: 0.8 }, fog: ['#c3aa84', 0.013], env: 0.75, key: 5.2, keyColor: '#ffd3a0', from: [-6.6, 3.9, 4.2], area: 5.2, soft: 3, fov: 28,
    fx: { ao: [0.4, 1.3], haze: 0.012, open: 0.5, hazeColor: '#ffdca8', dof: 0.7, con: 1.08, sat: 0.98, shadows: '#e9effa', lights: '#fff5e4' },
  })
  const { scene, camera } = w
  const u = { uWet: { value: 0.55 }, uLush: { value: 0.8 }, uDroop: { value: 0 }, uT: w.u.uT }
  const r = rng(23)

  // the field, cut open on the left
  const soil = patch(pbr('soil', { scale: 0.62, world: true, bump: 1.5, uniforms: { ...u, tCl: { value: image('clay-d') } } }), {
    fHead: 'uniform float uWet;uniform sampler2D tCl;float wetK;',
    fColor: `float side=smoothstep(.0,-.012,vW.y);float n=fbm(vW.xy*1.7+vW.z);float fine=fbm(vW.xy*9.+vW.z*9.);
      float d=-vW.y+.14*n+.04*snoise(vec2(vW.x*3.,1.));float L0=dot(sC,vec3(.33));vec3 cl=box3(tCl,vW*.45,sK).rgb;
      // black topsoil, then red loam, then pale clay
      vec3 c=mix(vec3(.62,.50,.40),vec3(1.30,.86,.58),smoothstep(.22,.7,d))*mix(vec3(L0),sC,.5)*1.15;c=mix(c,cl*vec3(.95,.80,.62),smoothstep(1.0,1.5,d)*.85);c*=.8+.4*fine;
      vec2 g=(vW.y<-2.24?vW.xz:vW.z>.01?vW.zy:vW.xy)*7.;vec2 i=floor(g);vec2 o=vec2(hash2(i),hash2(i+7.))*.6+.2;vec2 q=fract(g)-o+.05*vec2(snoise(g*2.),snoise(g*2.+9.));float st=length(q*vec2(1.,1.35));float sz=.05+.15*hash2(i+3.);float on=step(.66,hash2(i+11.))*smoothstep(.2,.5,d);
      c=mix(c,vec3(.25,.215,.175)*(.6+.7*hash2(i+5.))*(1.+.6*q.y/sz)*(.85+.3*fine),smoothstep(sz,sz-.03,st)*on);c*=1.-.5*on*smoothstep(sz+.05,sz,st)*smoothstep(sz-.02,sz,st);
      float front=.12+uWet*2.1+.16*snoise(vec2(vW.x*1.3,3.))+.05*snoise(vec2(vW.x*6.,8.));wetK=smoothstep(front+.18,front-.16,-vW.y+.06*fine)*side;c*=mix(vec3(1.),vec3(.46,.44,.43),wetK);
      vec3 t=vec3(L0)*vec3(1.55,1.22,.82)*(.8+.35*fbm(vW.xz*2.4));t=mix(t,t*.6,smoothstep(.1,.7,snoise(vW.xz*vec2(.7,2.2)))*.5);
      diffuseColor.rgb=mix(t,c,side);`,
    fRough: 'roughnessFactor=mix(roughnessFactor,.42,wetK*.8);',
    fNormal: relief('.03*fbm(vW.xy*6.+vW.z*6.)+.012*snoise(vW.xz*18.+vW.y*18.)'),
  })
  const cutX = 0.3
  scene.add(mesh(box(80, 3, 90), soil, 0, -1.5, -45), mesh(box(40, 3, 12), soil, 20 + cutX, -1.5, 6), mesh(box(40, 1, 12), soil, 0, -2.75, 6))

  // wheat: close stalks have grains and leaves, far ones only their outline
  const near = () => {
    const g: THREE.BufferGeometry[] = [cyl(0.0055, 0.84, 5, 0.004).translate(0, 0.42, 0)]
    for (let i = 0; i < 12; i++) {
      const q = new THREE.OctahedronGeometry(0.0135, 1).scale(0.85, 2.0, 0.8)
      q.rotateZ((i % 2 ? -1 : 1) * 0.42).translate((i % 2 ? 1 : -1) * 0.0125, 0.82 + i * 0.0135, 0)
      const a = new THREE.ConeGeometry(0.0016, 0.12, 3).translate(0, 0.06, 0).rotateZ((i % 2 ? -1 : 1) * 0.2).translate((i % 2 ? 1 : -1) * 0.016, 0.835 + i * 0.0135, 0)
      g.push(q, a)
    }
    for (const [y, s] of [[0.2, 1], [0.42, -1]]) {
      const l = new THREE.PlaneGeometry(0.018, 0.34, 1, 6).translate(0, 0.17, 0), p = l.attributes.position
      for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 0.34; p.setXYZ(i, s * Math.sin(k * 1.9) * 0.15, y + Math.sin(k * 2.5) * 0.14, p.getX(i) * (1 - k * 0.8)) }
      l.computeVertexNormals(); g.push(l)
    }
    return mergeGeometries(g.map((x) => { const n = x.index ? x.toNonIndexed() : x; n.deleteAttribute('uv'); return n }))!
  }
  const far = () => mergeGeometries([new THREE.ConeGeometry(0.009, 0.84, 3, 1).translate(0, 0.42, 0), new THREE.OctahedronGeometry(0.02, 0).scale(1, 4.6, 1).translate(0, 0.9, 0)].map((x) => { const n = x.index ? x.toNonIndexed() : x; n.deleteAttribute('uv'); return n }))!
  const straw = patch(mat('#ffffff', 0.72, { side: THREE.DoubleSide }), {
    uniforms: u, vHead: 'uniform float uT,uDroop;varying float vK;',
    vMain: `vec3 at=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vK=hash2(at.xz*7.);float y=transformed.y;
      float gust=snoise(at.xz*.16-vec2(uT*.35,uT*.12));float sw=(.10+.10*gust+.025*sin(uT*2.3+vK*6.28)+uDroop*(.30+.25*vK))*y*y;
      vec3 ld=normalize(transpose(mat3(instanceMatrix))*vec3(1.,0.,.35));transformed+=ld*sw;transformed.y-=sw*sw*.55;`,
    fHead: 'uniform float uLush;varying float vK;',
    fColor: `float hd=smoothstep(.74,.84,vO.y);vec3 dry=vec3(.50,.40,.25),st=mix(vec3(.50,.42,.20),vec3(.21,.26,.09),uLush*smoothstep(.8,.1,vO.y));
      vec3 hh=mix(vec3(.50,.39,.24),vec3(.64,.47,.23),uLush);diffuseColor.rgb=mix(mix(dry,st,.25+.75*uLush),hh,hd)*(.66+.6*vK)*(.32+.68*smoothstep(0.,.6,vO.y));`,
    fEmit: through(1.1, 'vec3(1.,.88,.55)'),
  })
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0)
  const sow = (g: THREE.BufferGeometry, n: number, z0: number, z1: number, shade: boolean) => {
    const m = new THREE.InstancedMesh(g, straw, n)
    for (let i = 0; i < n; i++) {
      const z = z0 + (z1 - z0) * Math.pow(r(), 1.35), W = 2.6 - z * 0.62
      const row = Math.round(z / 0.17) * 0.17 + (r() - 0.5) * 0.07
      let s = 0.88 + r() * 0.3
      const X = (r() - 0.5) * 2 * W
      if (X > cutX - 0.05 && z > -9) s = 0 // already harvested
      m.setMatrixAt(i, M.compose(V(X, 0, Math.min(row, -0.05)), Q.setFromAxisAngle(up, r() * 6.28), V(s, s, s)))
    }
    m.castShadow = shade; m.receiveShadow = true; m.frustumCulled = false
    scene.add(m)
  }
  sow(near(), low ? 700 : 1700, -0.05, -5, !low)
  sow(far(), low ? 3500 : 10000, -4, -34, false)
  // stubble on the part already cut
  const stub = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.005, 0.007, 0.13, 5).translate(0, 0.05, 0), mat('#a88d5c', 0.95), low ? 900 : 3200)
  for (let i = 0; i < stub.count; i++) stub.setMatrixAt(i, M.compose(V(cutX + 0.08 + r() * 9, 0, 6.6 - Math.round(r() * 15.6 / 0.3) * 0.3 + (r() - 0.5) * 0.06 + 0.1), Q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5)), V(1, 0.6 + r() * 0.7, 1)))
  stub.castShadow = true; scene.add(stub)
  // roots on the cut face
  const roots: THREE.BufferGeometry[] = []
  for (let i = 0; i < 46; i++) {
    const x = -3.6 + r() * 3.75, d = 0.35 + r() * r() * 1.1, pts = []
    let a = x
    for (let k = 0; k <= 7; k++) { a += (r() - 0.5) * 0.1; pts.push(V(a, (-k / 7) * d, 0.004 + r() * 0.012)) }
    roots.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.003 + r() * 0.0028, 5))
    for (let j = 0; j < 4; j++) { const s = pts[1 + Math.floor(r() * 5)], q = (r() - 0.5) * 0.5; roots.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([s, V(s.x + q * 0.5, s.y - 0.05, 0.012), V(s.x + q, s.y - 0.12 - r() * 0.12, 0.008)]), 8, 0.0024, 3)) }
  }
  scene.add(mesh(mergeGeometries(roots)!, mat('#a68c68', 0.95)))

  // the probe
  const probe = new THREE.Group(), shell = mat('#e4e1d8', 0.42, { clearcoat: 0.35, wear: 1 }), steel = mat('#b9bcbb', 0.28, { metalness: 0.95, wear: 1 }), dark = mat('#15181a', 0.45)
  let advice = 'ठीक है'
  const scr = canvasTex(420, 300, (c) => {
    c.fillStyle = '#0d1512'; c.fillRect(0, 0, 420, 300); c.fillStyle = '#e8f3e6'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = '600 84px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; c.fillText(advice, 210, 112)
    c.font = font(36, 550); c.fillStyle = '#9fc3a4'; c.fillText(`Moisture ${Math.round(u.uWet.value * 100)}%`, 210, 206)
    c.fillStyle = '#24352b'; c.beginPath(); c.roundRect(60, 246, 300, 14, 7); c.fill(); c.fillStyle = '#8fd694'; c.beginPath(); c.roundRect(60, 246, 14 + 286 * u.uWet.value, 14, 7); c.fill()
  })
  const lamp = glow('#7fe08a', 2.5)
  probe.add(mesh(cyl(0.028, 1.1, 20), steel, 0, 0.55, 0), mesh(new RoundedBoxGeometry(0.6, 0.62, 0.2, 6, 0.07), shell, 0, 1.28, 0), mesh(new RoundedBoxGeometry(0.5, 0.37, 0.02, 3, 0.01), dark, 0, 1.34, 0.095), mesh(new THREE.PlaneGeometry(0.47, 0.336), new THREE.MeshBasicMaterial({ map: scr }), 0, 1.34, 0.107, false), mesh(new THREE.SphereGeometry(0.018, 16, 12), lamp, 0, 1.06, 0.1, false))
  const sun = mesh(new RoundedBoxGeometry(0.74, 0.025, 0.46, 3, 0.01), patch(mat('#0d1526', 0.16, { clearcoat: 1 }), { fColor: 'vec2 q=abs(fract(vO.xz*vec2(8.,7.))-.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.36,.38),step(.012,abs(vO.y))*max(smoothstep(.485,.495,max(q.x,q.y)),smoothstep(.02,.012,abs(abs(q.x)-.2))*.7));diffuseColor.rgb*=.8+.5*hash2(floor(vO.xz*vec2(8.,7.)));' }), 0, 1.72, 0.02); sun.rotation.x = 0.42
  probe.add(sun, mesh(cyl(0.02, 0.14, 12), steel, 0, 1.64, 0), mesh(cyl(0.008, 0.5, 8), dark, 0.24, 1.8, -0.06), mesh(new RoundedBoxGeometry(0.34, 0.16, 0.14, 4, 0.03), dark, 0, 0.02, 0))
  for (const x of [-0.1, 0, 0.1]) { probe.add(mesh(cyl(0.013, 0.66, 14), steel, x, -0.38, 0.015), mesh(new THREE.ConeGeometry(0.013, 0.06, 14).rotateX(Math.PI), steel, x, -0.74, 0.015)) }
  // the deeper sensor on its cable
  const lead = new THREE.CatmullRomCurve3([V(0.17, 0.02, 0.05), V(0.34, -0.1, 0.05), V(0.38, -0.5, 0.03), V(0.46, -0.95, 0.03)])
  const deep = new THREE.Group(); probe.add(deep)
  deep.add(mesh(new THREE.TubeGeometry(lead, 40, 0.011, 10), dark), mesh(new RoundedBoxGeometry(0.1, 0.26, 0.05, 3, 0.02), shell, 0.47, -1.06, 0.025))
  for (const x of [-0.028, 0, 0.028]) deep.add(mesh(cyl(0.006, 0.16, 8), steel, 0.47 + x, -1.26, 0.025))
  probe.position.set(-1.15, 0, 0.02)
  scene.add(probe)
  motes(w, { n: 150, at: [0, 1.2, 0], size: [8, 2.6, 8], r: 0.008, color: '#ffe2b0', k: 0.6, speed: 1.8 })

  let want = 0.55, was = ''
  const tell = () => {
    const v = want, k = v < 0.32 ? 0 : v < 0.76 ? 1 : 2
    advice = ['पानी दें', 'ठीक है', 'पानी रोकें'][k]
    lamp.color.set(['#ffb03a', '#7fe08a', '#5fb4ff'][k]).multiplyScalar(2.6)
    const s = ['Too dry. The probe says “give water”.', 'Healthy. The probe says “it’s fine”.', 'Too wet, and damp crops catch rust. The probe says “stop the water”.'][k]
    if (s !== was) say('agro-status', (was = s))
  }
  on('water', (v) => { want = v; tell() })
  tell()
  let drawn = -1
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 0 : f.t
      u.uWet.value = damp(u.uWet.value, want, 3.2, f.dt || 1)
      const q = u.uWet.value, good = 1 - Math.max(0, (0.4 - q) / 0.4)
      u.uLush.value = damp(u.uLush.value, good * (q > 0.8 ? 0.6 : 1), 1.6, f.dt || 1)
      u.uDroop.value = damp(u.uDroop.value, (1 - good) * 0.9 + Math.max(0, q - 0.8) * 1.4, 1.6, f.dt || 1)
      const n = Math.round(q * 100)
      if (n !== drawn) { drawn = n; scr.redraw() }
      deep.visible = f.aspect >= 1 // on tall screens the title sits where it hangs
      frameCam(camera, f.aspect, -1, 1.15, 0.17)
      dolly(camera, f, [[-1, [0.6, 2.6, 8.4], [-0.6, 0.9, -4]], [0, [-0.5, 1.25, 7.2], [-0.62, 0.4, 0]], [1, [-1.5, 0.95, 6.4], [-0.72, 0.3, 0]], [2, [-1.1, -0.35, 3.0], [-1.0, -0.6, 0]]], 0.3)
    },
  }
}
