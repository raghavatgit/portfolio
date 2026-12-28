import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { emit } from '../bus'
import { box, frameCam, low, mat, model, motes, patch, pbr, rng, V, world, type Set3 } from '../gl/kit'
import { Water } from '../gl/water'
import { drop } from '../ui/sound'

export function contact(): Set3 {
  const w = world({
    // a lake long after sunset: a photographed night, a town's glow behind the far hills
    photo: { env: 'night', plate: 'night', turn: 0.02, gain: 0.42, air: 'vec3 air(vec3 c,vec3 d){float l=dot(c,vec3(.3,.6,.1));return mix(c,l*vec3(.55,.80,1.32),.80*smoothstep(.0,.26,d.y)+.08);}' }, fog: ['#10151f', 0.012], env: 0.2, key: 0.5, keyColor: '#a9bce6', from: [5, 8, 3], area: 8, fov: 30,
    fx: { ao: [0.4, 1.2], haze: 0.008, open: 0.4, hazeColor: '#a7b2d4', dof: 0.5, con: 1.08, sat: 0.94, shadows: '#e4ebf8', lights: '#fff4e2' },
  })
  const { scene, camera } = w, r = rng(41)
  const water = new Water(scene, camera, { deep: '#04090d', fog: scene.fog as THREE.FogExp2, wind: 0.85 })
  // paper on a wooden float, a candle inside
  const MAX = low ? 18 : 30
  const side = new THREE.CylinderGeometry(0.235, 0.185, 0.46, 4, 6, true).rotateY(Math.PI / 4).translate(0, 0.3, 0).toNonIndexed(); side.computeVertexNormals()
  const paper = new THREE.InstancedMesh(side, patch(mat('#d9bf95', 0.92, { side: THREE.DoubleSide }), {
    vHead: 'varying float vI;varying vec3 vL;', vMain: 'vI=float(gl_InstanceID);vL=position;', uniforms: { uT: w.u.uT },
    fHead: 'uniform float uT;varying float vI;varying vec3 vL;',
    fEmit: `float hh=(vL.y-.07)/.46;vec2 c=vec2(abs(vL.x),abs(vL.z));float rad=mix(.131,.166,hh);float rib=smoothstep(.016,.008,rad-min(c.x,c.y))+smoothstep(.02,.012,min(hh,1.-hh)*.46);
      float fl=.88+.08*sin(uT*7.+vI*4.)+.06*sin(uT*17.3+vI*9.);float hot=exp(-pow((hh-.26)*2.3,2.))*exp(-pow(min(c.x,c.y)*5.5,2.));float A=atan(vL.x,vL.z);float fib=.80+.22*fbm(vec2(A*9.,vL.y*16.)+vI)+.14*fbm(vec2(A*60.,vL.y*22.)+vI)-.16*smoothstep(.25,.7,fbm(vec2(A*3.,vL.y*7.)+vI*3.));
      vec3 em=mix(vec3(.62,.15,.03),vec3(1.,.60,.24),hot)*(.16+1.75*hot*hot+.35*hot)*fl*fib;totalEmissiveRadiance+=em*(1.-.8*clamp(rib,0.,1.));diffuseColor.rgb*=.25;`,
  }), MAX)
  const base = new THREE.InstancedMesh(mergeGeometries([box(0.44, 0.05, 0.44).translate(0, 0.035, 0), box(0.34, 0.02, 0.34).translate(0, 0.07, 0)])!, pbr('oak', { scale: 1.6, tint: '#5a4230', bump: 1 }), MAX)
  paper.frustumCulled = base.frustumCulled = false
  scene.add(paper, base)
  type L = { x: number; z: number; s: number; r: number; born: number; k: number }
  const list: L[] = []
  const put = (x: number, z: number, born: number) => { const l = { x, z, s: 0.85 + r() * 0.4, r: r() * 6, born, k: r() * 6 }; if (list.length < MAX) list.push(l); else { list.sort((a, b) => a.born - b.born); list[0] = l } }
  const tall = innerWidth < innerHeight
  for (const [x, z] of tall ? [[-0.75, 3.4], [1.0, 2.2], [-1.7, 0.4], [0.35, -0.6], [2.2, -2.4], [-2.9, -4.5], [1.4, -8], [-3.6, -14], [3.8, -16]] : [[-3.9, 0.9], [-5.6, -3.2], [4.1, -0.4], [4.4, -5.2], [6.4, -7.5], [-5.4, -9], [-8.6, -12], [3.9, -15], [9.4, -16], [-6.2, -20], [5.6, -23]]) put(x, z, -20)
  // a few stones break the surface at the edges
  const stones = model('rocks', { tint: '#5d5f63', rough: 0.55 }); stones.position.set(-6.4, -0.12, -1.2); stones.scale.setScalar(0.55); stones.rotation.y = 1.1; scene.add(stones)
  motes(w, { n: 60, at: [0, 0.8, 2], size: [12, 1.6, 8], r: 0.008, k: 0.5, color: '#ffd9a0' })
  // reeds at the near edge
  const reed = new THREE.PlaneGeometry(0.035, 1, 1, 7).translate(0, 0.5, 0), rp = reed.attributes.position; for (let i = 0; i < rp.count; i++) rp.setX(i, rp.getX(i) * (1 - rp.getY(i) * 0.9))
  const RN = low ? 90 : 240, reeds = new THREE.InstancedMesh(reed, patch(mat('#0b1210', 0.9, { side: THREE.DoubleSide }), { uniforms: { uT: w.u.uT }, vHead: 'uniform float uT;', vMain: 'vec3 at=instanceMatrix[3].xyz;float b=hash2(at.xz);transformed.x+=(.24*(b-.5)+.05*sin(uT*.9+at.x*1.3+b*3.))*position.y*position.y*1.4;' }), RN)
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0)
  for (let i = 0; i < RN; i++) { const s = i % 2 ? 1 : -1; reeds.setMatrixAt(i, M.compose(V(s * (3.3 + r() * r() * 4), -0.02, 3.4 + r() * 2.6), Q.setFromAxisAngle(Y, r() * 1.2 - 0.6), V(1, 0.6 + r() * 1.2, 1))) }
  reeds.frustumCulled = false; scene.add(reeds)

  const p = V(); let hot = false
  return {
    scene, camera,
    update(f) {
      const t = w.u.uT.value = water.u.uT.value = f.t
      list.forEach((l, i) => {
        if (!f.calm) { l.x += f.dt * 0.018 * Math.sin(f.t * 0.11 + l.k); l.z -= f.dt * (l.z > -26 ? 0.03 : 0) }
        const a = Math.min(1, (t - l.born) * 3), g = f.calm ? 1 : 1 - Math.pow(1 - a, 3)
        Q.setFromEuler(new THREE.Euler(0.025 * Math.sin(f.t * 0.9 + l.k), l.r + f.t * 0.03, 0.025 * Math.cos(f.t * 0.8 + l.k)))
        M.compose(V(l.x, 0.008 * Math.sin(f.t * 1.1 + l.k) + (1 - g) * 0.5, l.z), Q, V(l.s, l.s, l.s).multiplyScalar(0.4 + 0.6 * g))
        paper.setMatrixAt(i, M); base.setMatrixAt(i, M)
      })
      paper.count = base.count = list.length; paper.instanceMatrix.needsUpdate = base.instanceMatrix.needsUpdate = true
      hot = false
      if (f.active) { const at = water.hit(f.ray.ray, p); hot = !!at && at.z > -30; emit('cursor', hot) }
      frameCam(camera, f.aspect, 0, 1.2, 0.02)
      const g = f.calm ? 0 : 1, e = 1 - f.enter
      camera.position.set(f.mx * 0.5 * g, 1.7 + e * 2.2 + f.my * 0.12 * g, 9.2 + e * 3)
      camera.lookAt(f.mx * 0.12 * g, 1.5 - e * 0.5, -6)
    },
    pre(q) { water.pre(q) },
    click(f) { const at = water.hit(f.ray.ray, p); if (!at || at.z < -30) return; put(at.x, at.z, f.t); water.drop(at.x, at.z, 1.1); drop(0.6 + r() * 0.5, 0.07) },
  }
}
