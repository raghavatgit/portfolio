import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { on } from '../bus'
import { base, damp, frameCam, low, mat, mesh, patch, rng, type Set3 } from '../gl/kit'

const RAD = 4.1, CELL = 0.92

/** A small city on a disc. Picking a service raises the places that offer it. */
export function orbit(): Set3 {
  const b = base({ fov: 26, floor: 0, shadow: 0.42, area: 5.6, key: 3, from: [-5, 7, 3.5] })
  const city = new THREE.Group(); b.scene.add(city)
  const r = rng(12)
  const slab = patch(mat('#e9ebea', 0.6), {
    fColor: `if(vO.y>.0){vec2 g=vO.xz/${CELL.toFixed(2)};vec2 e=abs(fract(g)-.5);float road=step(.36,max(e.x,e.y));
      vec2 d=abs(fract(g+.5)-.5);float mid=1.-smoothstep(.008,.014,min(d.x,d.y));float dash=d.x<d.y?step(.5,fract(vO.z*7.)):step(.5,fract(vO.x*7.));
      float cross_=step(.36,min(e.x,e.y));
      float kerb=smoothstep(.335,.345,max(e.x,e.y))*(1.-road);
      vec3 c=mix(vec3(.78,.79,.78),vec3(.055,.062,.072),road);c=mix(c,vec3(.95),mid*dash*road*(1.-cross_));c=mix(c,vec3(.55),kerb);
      diffuseColor.rgb=length(vO.xz)>${(RAD - 0.06).toFixed(2)}?vec3(.8):c;}`,
  })
  city.add(mesh(new THREE.CylinderGeometry(RAD, RAD, 0.3, 160), slab, 0, 0.35, 0), mesh(new THREE.CylinderGeometry(RAD - 0.25, RAD - 0.5, 0.2, 128), mat('#0c0e11', 0.2, { clearcoat: 1 }), 0, 0.1, 0))
  const Y = 0.5

  interface B { x: number; z: number; w: number; d: number; h: number; s: number; up: number }
  const list: B[] = [], parks: [number, number][] = []
  for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) {
    const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, dist = Math.hypot(cx, cz)
    if (dist > RAD - 0.5) continue
    if (r() < 0.13) { parks.push([cx, cz]); continue }
    const tall = Math.exp(-(((cx - 0.4) ** 2 + (cz + 0.5) ** 2) / 4.4))
    const split = r()
    const put = (x: number, z: number, w: number, d: number) => list.push({ x, z, w, d, h: 0.22 + r() * 0.32 + tall * (0.35 + r() * 1.75), s: -1, up: 0 })
    if (split < 0.3) put(cx, cz, 0.54, 0.54)
    else if (split < 0.6) { put(cx - 0.15, cz, 0.25, 0.54); put(cx + 0.155, cz, 0.24, 0.54) }
    else for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (r() < 0.9) put(cx + a * 0.15, cz + c * 0.15, 0.25, 0.25)
  }
  for (let s = 0; s < 4; s++) for (let k = 0; k < 7;) { const q = list[Math.floor(r() * list.length)]; if (q.s < 0) { q.s = s; k++ } }

  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const roofed = mergeGeometries([box, new THREE.BoxGeometry(0.42, 0.06, 0.34).translate(0.12, 1.0, -0.14)])!
  const clay = patch(mat('#ffffff', 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.25 }), {
    vHead: 'varying vec3 vN0;', vMain: 'vN0=normal;', fHead: 'varying vec3 vN0;',
    fColor: `if(abs(vN0.y)<.5){vec2 q=vec2(abs(vN0.x)>.5?vW.z:vW.x,vW.y)*vec2(17.,13.);vec2 a=abs(fract(q)-.5);vec2 aa=fwidth(q);
      float win=smoothstep(.3+aa.x,.3-aa.x,a.x)*smoothstep(.3+aa.y,.3-aa.y,a.y)*(1.-smoothstep(.35,.9,max(aa.x,aa.y)));diffuseColor.rgb*=1.-win*.72;}`,
    fRough: 'roughnessFactor=mix(roughnessFactor,.1,abs(vN0.y)<.5?.35:0.);',
  })
  const towers = new THREE.InstancedMesh(roofed, clay, list.length), o = new THREE.Object3D()
  towers.castShadow = towers.receiveShadow = true; city.add(towers)

  const TREES = parks.length * 9, trees = new THREE.InstancedMesh(mergeGeometries([new THREE.IcosahedronGeometry(0.075, 2).scale(1, 1.25, 1).translate(0, 0.17, 0), new THREE.CylinderGeometry(0.012, 0.016, 0.12, 6).toNonIndexed().translate(0, 0.06, 0)])!, mat('#4f8a5b', 0.8), TREES)
  parks.forEach(([x, z], i) => { for (let k = 0; k < 9; k++) { o.position.set(x + (r() - 0.5) * 0.5, Y, z + (r() - 0.5) * 0.5); o.scale.setScalar(0.7 + r() * 0.8); o.rotation.y = r() * 6; o.updateMatrix(); trees.setMatrixAt(i * 9 + k, o.matrix) } })
  trees.castShadow = true; city.add(trees)

  // traffic keeps left, as it does in Delhi
  const CARS = low ? 60 : 130, cars = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.13, 0.04, 0.062).translate(0, 0.035, 0), new THREE.BoxGeometry(0.07, 0.035, 0.054).translate(-0.006, 0.07, 0)])!, mat('#ffffff', 0.25, { clearcoat: 1 }), CARS)
  const lanes = Array.from({ length: CARS }, () => ({ along: r() < 0.5, line: (Math.floor(r() * 9) - 4) * CELL, dir: r() < 0.5 ? 1 : -1, at: (r() - 0.5) * RAD * 2, v: 0.28 + r() * 0.34 }))
  const paint = ['#f4f4f1', '#f4f4f1', '#22262c', '#f5b82e', '#3d6bd6']
  const col = new THREE.Color()
  lanes.forEach((_, i) => cars.setColorAt(i, col.set(paint[i % paint.length])))
  cars.castShadow = true; cars.frustumCulled = false; city.add(cars)

  // drops of the liquid mark each place
  const prof = Array.from({ length: 26 }, (_, i) => { const t = i / 25; return new THREE.Vector2(0.135 * Math.sin(Math.PI * t) ** 0.8 * (0.25 + t) * 1.02, t * 0.42) })
  prof[0].x = prof[25].x = 0
  const drops = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 40), mat('#07080a', 0.04, { clearcoat: 1 }), 7)
  drops.castShadow = true; drops.frustumCulled = false; city.add(drops)

  let pick = 0
  on('city', (i: number) => { pick = i })
  const tint = ['#f5b82e', '#3d8bff', '#ffffff', '#35c98b'].map((c) => new THREE.Color(c)), plain = new THREE.Color('#e6e8e7')
  let grow = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.a, 0.62); tint[0].set(t.b); tint[2].set(t.pop); if (t.id === 'rust') tint[2].set('#b3122a') },
    update(f) {
      const cam = b.camera
      cam.position.set(f.mx * 0.8, 8.2 + f.my * 0.6, 12.6 + (1 - f.enter) * 3)
      cam.lookAt(0, 0.72, 0)
      frameCam(cam, f.aspect, 1, 1.46)
      city.rotation.y = 0.55 + (f.calm ? 0 : f.t * 0.035) + f.mx * 0.22
      grow = damp(grow, f.active || f.enter > 0.35 ? 1 : 0, 2.2, f.dt)
      let n = 0
      list.forEach((q, i) => {
        q.up = damp(q.up, q.s === pick ? 1 : 0, 5, f.dt)
        const wait = THREE.MathUtils.clamp(grow * 1.7 - Math.hypot(q.x, q.z) * 0.17, 0.02, 1)
        const h = (q.h + q.up * 0.55) * wait
        o.position.set(q.x, Y, q.z); o.rotation.set(0, 0, 0); o.scale.set(q.w, h, q.d); o.updateMatrix(); towers.setMatrixAt(i, o.matrix)
        towers.setColorAt(i, col.copy(plain).lerp(tint[pick], q.s === pick ? q.up : 0))
        if (q.s === pick && n < 7) {
          o.position.set(q.x, Y + h + 0.1 + (1 - q.up) * 0.9 + (f.calm ? 0 : Math.sin(f.t * 2 + n) * 0.03), q.z); o.scale.setScalar(0.4 + q.up * 0.75); o.updateMatrix(); drops.setMatrixAt(n++, o.matrix)
        }
      })
      towers.instanceMatrix.needsUpdate = drops.instanceMatrix.needsUpdate = true
      towers.instanceColor!.needsUpdate = true
      const rush = pick === 0 ? 1.7 : 1
      lanes.forEach((c, i) => {
        const half = Math.sqrt(Math.max(0, (RAD - 0.12) ** 2 - c.line ** 2))
        if (!f.calm) c.at += c.v * c.dir * f.dt * rush
        if (Math.abs(c.at) > half) c.at = -Math.sign(c.at) * half
        const edge = Math.min(1, (half - Math.abs(c.at)) * 6), off = 0.055 * c.dir
        o.position.set(c.along ? c.at : c.line + off, Y, c.along ? c.line - off : c.at); o.rotation.set(0, c.along ? (c.dir > 0 ? 0 : Math.PI) : c.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0); o.scale.setScalar(Math.max(0.01, edge)); o.updateMatrix(); cars.setMatrixAt(i, o.matrix)
      })
      cars.instanceMatrix.needsUpdate = true
    },
  }
}
