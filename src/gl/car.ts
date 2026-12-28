import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cyl, low, mat, mesh, patch } from './kit'

/** One skin from sill over the roof to the other sill, 4.1 long, nose toward -z. Glass, lamps, gaps and bumpers are marked on it. */
//                 z      top    belt   half   roof   sill
const S: number[][] = [
  [-1.88, 0.40, 0.36, 0.62, 0.50, 0.29], [-2.02, 0.47, 0.42, 0.68, 0.56, 0.25], [-2.05, 0.56, 0.50, 0.71, 0.60, 0.23], [-2.02, 0.65, 0.58, 0.745, 0.62, 0.22], [-1.93, 0.735, 0.665, 0.79, 0.64, 0.21],
  [-1.72, 0.81, 0.745, 0.835, 0.67, 0.21], [-1.4, 0.875, 0.81, 0.862, 0.69, 0.21], [-1.08, 0.92, 0.86, 0.874, 0.7, 0.2], [-0.82, 0.955, 0.892, 0.88, 0.7, 0.2],
  [-0.5, 1.14, 0.915, 0.884, 0.67, 0.2], [-0.12, 1.33, 0.93, 0.886, 0.625, 0.2], [0.2, 1.425, 0.94, 0.888, 0.6, 0.2], [0.6, 1.465, 0.95, 0.888, 0.59, 0.2], [1.05, 1.455, 0.965, 0.885, 0.58, 0.2], [1.45, 1.405, 0.98, 0.872, 0.565, 0.21],
  [1.66, 1.345, 0.985, 0.858, 0.56, 0.22], [1.8, 1.2, 0.985, 0.845, 0.575, 0.22], [1.92, 1.04, 0.97, 0.83, 0.62, 0.23], [1.985, 0.95, 0.9, 0.815, 0.66, 0.24], [2.02, 0.82, 0.77, 0.8, 0.66, 0.25], [2.05, 0.67, 0.62, 0.79, 0.65, 0.26], [2.045, 0.52, 0.47, 0.77, 0.62, 0.28], [1.95, 0.4, 0.37, 0.72, 0.56, 0.3],
]
const FRONT = -1.27, REAR = 1.27, RAD = 0.345
let skin: THREE.BufferGeometry | undefined
function body() {
  if (skin) return skin
  const RINGS = low ? 90 : 170, seg = low ? [2, 5, 6, 9, 5, 6] : [3, 8, 9, 14, 8, 9]
  const col = [0, 1, 2, 3, 4, 5].map((k) => new THREE.CatmullRomCurve3(S.map((s, i) => new THREE.Vector3(i, s[k], 0)), false, 'centripetal'))
  const half = seg.reduce((a, b) => a + b, 0), P: number[] = [], T: number[] = [], I: number[] = [], A = new THREE.Vector3()
  for (let j = 0; j <= RINGS; j++) {
    const [z, top, belt, W, R, sill] = col.map((c) => c.getPoint(j / RINGS, A).y)
    const h = belt - sill, up = top - belt, k = THREE.MathUtils.smoothstep(up, 0.07, 0.3) // 0 on the bonnet, 1 where there are windows
    const c = new THREE.CatmullRomCurve3([
      [W * 0.93, sill], [W * 0.985, sill + h * 0.16], [W, sill + h * 0.52], [W * 0.972, belt - 0.01], [THREE.MathUtils.lerp(W * 0.88, R + 0.045, k), belt + up * THREE.MathUtils.lerp(0.62, 0.86, k)], [THREE.MathUtils.lerp(W * 0.6, R * 0.72, k), top - up * THREE.MathUtils.lerp(0.14, 0.035, k)], [0, top],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
    const ring: [number, number, number][] = []
    seg.forEach((n, s) => { for (let i = 0; i < n; i++) { const t = s + i / n, q = c.getPoint(t / 6, A); ring.push([q.x, q.y, t]) } })
    ring.push([0, top, 6])
    for (let i = 0; i <= half * 2; i++) {
      const [x, y, t] = ring[i <= half ? i : half * 2 - i], s = i <= half ? 1 : -1
      const d = Math.min(Math.hypot(z - FRONT, y - 0.31), Math.hypot(z - REAR, y - 0.31)), flare = t < 3 ? 0.028 * Math.exp(-Math.pow((d - RAD - 0.02) / 0.06, 2)) : 0
      const crease = t < 3.2 ? 0.012 * Math.exp(-Math.pow((y - belt + 0.1) / 0.03, 2)) * THREE.MathUtils.smoothstep(z, -1.4, -0.6) : 0
      P.push(s * (x + flare + crease), y, z); T.push(t)
    }
  }
  const C = half * 2 + 1
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < C - 1; i++) { const a = j * C + i, b = a + 1, c = a + C, d = c + 1; I.push(a, b, c, b, d, c) }
  skin = new THREE.BufferGeometry()
  skin.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); skin.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); skin.setIndex(I)
  skin.computeVertexNormals()
  if (skin.attributes.normal.getY(half + Math.floor(RINGS / 2) * C) < 0) { for (let i = 0; i < I.length; i += 3) { const a = I[i]; I[i] = I[i + 1]; I[i + 1] = a } skin.setIndex(I); skin.computeVertexNormals() }
  return skin
}

const disc = (r: number, w: number) => cyl(r, w, 40).rotateZ(Math.PI / 2)
let parts: { tyre: THREE.BufferGeometry; rim: THREE.BufferGeometry; well: THREE.BufferGeometry } | undefined
const wheel = () => (parts ??= {
  tyre: new THREE.LatheGeometry([[0.2, -0.1], [0.29, -0.105], [0.312, -0.085], [0.318, -0.05], [0.318, 0.05], [0.312, 0.085], [0.29, 0.105], [0.2, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateZ(Math.PI / 2),
  rim: mergeGeometries([
    new THREE.TorusGeometry(0.2, 0.014, 10, 48).rotateY(Math.PI / 2).translate(0.098, 0, 0).toNonIndexed(), disc(0.045, 0.05).translate(0.08, 0, 0).toNonIndexed(),
    ...Array.from({ length: 10 }, (_, i) => new RoundedBoxGeometry(0.022, 0.17, 0.021, 2, 0.007).translate(0.084, 0.115, i % 2 ? 0.02 : -0.02).rotateX((Math.floor(i / 2) / 5) * Math.PI * 2)),
  ])!,
  well: cyl(0.36, 1.6, 28).rotateZ(Math.PI / 2),
})

export interface CarLook { paint: string; plate?: string; tail?: number; head?: number; /** GLSL: light the skin mirrors, `vec3 seen(vec3 p, vec3 r)` with p and r in world space. */ seen?: string; uniforms?: Record<string, THREE.IUniform>; metal?: number }
export function car(o: CarLook) {
  const g = new THREE.Group(), uTail = { value: o.tail ?? 1 }, uHead = { value: o.head ?? 0 }
  const m = patch(mat(o.paint, 0.3, { metalness: o.metal ?? 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }), {
    uniforms: { uTail, uHead, uPlate: { value: new THREE.Color(o.plate ?? '#e8e6dc') }, ...o.uniforms },
    vHead: 'attribute float aT;varying float vT;', vMain: 'vT=aT;',
    fHead: `varying float vT;uniform float uTail,uHead;uniform vec3 uPlate;float cGlass,cLamp,cBlack,cPlate;
      float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      float ed(float d){float w=max(fwidth(d),.0006);return smoothstep(w,-w,d);}
      ${o.seen ?? ''}`,
    fColor: `{vec3 p=vO;float ax=abs(p.x);
      if(vT<3.05&&min(length(vec2(p.z-(${FRONT}),p.y-.31)),length(vec2(p.z-${REAR},p.y-.31)))<${RAD})discard;
      // windows: side panes between the pillars, then windscreen and hatch glass
      float s=smoothstep(3.04,3.08,vT)*smoothstep(4.02,3.96,vT);float a=p.z-(-.80+.93*(p.y-.94)/.42),b=1.40-.5*pow(max(p.y-.98,0.)/.4,1.6)-p.z;
      float side=s*smoothstep(0.,.012,a)*smoothstep(0.,.012,b);float pil=smoothstep(.034,.028,abs(p.z-.34-.1*(p.y-.95)));
      float ws=ed(rb(vec2(ax,p.z+.33),vec2(.69-.12*smoothstep(-.7,.1,p.z),.47),.07))*step(4.05,vT);
      float hg=ed(rb(vec2(ax,p.y-1.18),vec2(.60,.145),.05))*step(1.6,p.z);
      cGlass=max(max(side*(1.-pil),ws),hg);
      float trim=max(s*smoothstep(-.03,-.018,a)*smoothstep(-.03,-.018,b),max(ed(rb(vec2(ax,p.y-1.18),vec2(.625,.17),.06))*step(1.6,p.z),ed(rb(vec2(ax,p.z+.33),vec2(.715-.12*smoothstep(-.7,.1,p.z),.5),.08))*step(4.05,vT)));
      // gaps between panels
      float W=max(fwidth(p.z),.004),gap=0.;
      if(vT<3.96){float z0=-.86+.05*sin((p.y-.3)*3.),z1=.32,z2=1.05+.32*smoothstep(.62,.95,p.y);float on=step(.3,p.y);
        gap=max(gap,on*step(p.y,.95)*smoothstep(W+.003,.003,abs(p.z-z0)));gap=max(gap,on*step(p.y,1.38)*smoothstep(W+.003,.003,abs(p.z-z1)));gap=max(gap,step(.62,p.y)*step(p.y,1.)*smoothstep(W+.003,.003,abs(p.z-z2)));gap=max(gap,step(z0,p.z)*step(p.z,1.05)*smoothstep(.006,.002,abs(p.y-.3)));}
      float Y=max(fwidth(p.y),.003);
      if(p.z>1.85)gap=max(gap,smoothstep(Y+.003,.002,abs(rb(vec2(ax,p.y-.78),vec2(.60,.215),.05)))*step(p.y,.98));
      if(p.z<-.8&&p.z>-1.95)gap=max(gap,smoothstep(.009,.004,abs(ax-(.735+.05*smoothstep(-1.9,-1.,p.z)))));
      // lamps
      vec2 tq=vec2(ax-.665,p.y-.865);float tl=rb(tq,vec2(.165,.058),.03);float T=ed(tl)*step(1.7,p.z);float bar=ed(rb(vec2(ax,p.y-.868),vec2(.56,.009),.009))*step(1.8,p.z);
      vec2 hq=vec2(ax-.60+.25*(p.z+1.9),p.y-.655-.10*(ax-.55));float H=ed(rb(hq,vec2(.15,.042),.03))*step(p.z,-1.5);
      cPlate=ed(rb(vec2(ax,p.y-.665),vec2(.235,.055),.01))*step(1.9,p.z);
      cBlack=max(step(p.y,.3)*step(vT,2.9),max(ed(rb(vec2(ax,p.y-.37),vec2(.62,.075),.05))*step(1.6,p.z),max(ed(rb(vec2(ax,p.y-.43),vec2(.5,.07),.05)),ed(rb(vec2(ax,p.y-.585),vec2(.36,.02),.015)))*step(p.z,-1.8)));
      cLamp=max(T,H);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010),max(trim,gap*.92));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013),cBlack);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.008,.010),cGlass);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.008,.006),max(T,bar));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5),H);
      diffuseColor.rgb=mix(diffuseColor.rgb,uPlate*(1.-.85*step(.5,hash2(floor(vec2(p.x*34.,1.))))*step(abs(p.y-.665),.026)*step(ax,.18)*step(.22,fract(p.x*34.))),cPlate);
      gap=max(gap,trim*(1.-cGlass));cBlack=max(cBlack,gap);
      // rows of small lenses, brighter round the edge
      float ring=smoothstep(.022,.004,abs(tl+.017)),len=.75+.25*sin(p.x*260.)*sin(p.y*260.);
      cLamp=T*(.22+1.5*ring)*len+bar*.9;cPlate*=1.;vLampH=H*(.3+1.2*smoothstep(.05,.0,abs(abs(hq.x)-.07)));}`,
    fRough: 'roughnessFactor=mix(roughnessFactor,.04,max(cGlass,step(.05,cLamp)));roughnessFactor=mix(roughnessFactor,.6,max(cBlack,cPlate)*(1.-cGlass));',
    fEmit: `totalEmissiveRadiance+=vec3(1.,.035,.012)*cLamp*uTail*3.2+vec3(1.,.93,.80)*vLampH*uHead*4.+uPlate*cPlate*.12*uTail;
      ${o.seen ? `{vec3 V=normalize(cameraPosition-vW),n=inverseTransformDirection(normal,viewMatrix),r=reflect(-V,n);float F=.04+.96*pow(1.-max(dot(V,n),0.),5.);totalEmissiveRadiance+=seen(vW,r)*F*(1.-.8*cBlack)*1.6;}` : ''}`,
  })
  const obc = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    obc(s, r)
    s.fragmentShader = s.fragmentShader.replace('float cGlass,', 'float vLampH;float cGlass,').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-clamp(cGlass+cBlack+cPlate+cLamp*5.,0.,1.);')
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-cBlack*(1.-cGlass);')
  }
  const b = mesh(body(), m)
  const w = wheel(), rubber = mat('#0d0d0e', 0.88), alloy = mat('#b9bcbf', 0.28, { metalness: 0.95 }), dark = mat('#050506', 1), brake = mat('#5c5d60', 0.45, { metalness: 0.9 })
  const wells = [FRONT, REAR].map((z) => { const x = mesh(w.well, new THREE.MeshBasicMaterial({ color: '#020203', side: THREE.BackSide }), 0, 0.31, z, false); return x })
  const wheels: THREE.Object3D[] = []
  for (const x of [-1, 1]) for (const z of [FRONT, REAR]) {
    const q = new THREE.Group()
    q.add(mesh(w.tyre, rubber), mesh(w.rim, alloy), mesh(disc(0.13, 0.02), brake, 0.03), mesh(disc(0.2, 0.02), dark, -0.02))
    q.position.set(x * 0.775, 0.318, z); if (x < 0) q.rotation.y = Math.PI
    g.add(q); wheels.push(q)
  }
  const shell = mat(o.paint, 0.3, { metalness: o.metal ?? 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }), under = mesh(new RoundedBoxGeometry(1.42, 0.14, 3.7, 2, 0.05), dark, 0, 0.26, 0)
  g.add(b, ...wells, under)
  for (const s of [-1, 1]) {
    const mir = mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.1, 0.066, 0.06), shell, s * 0.98, 1.0, -0.56); mir.rotation.y = s * -0.2
    g.add(mir, mesh(new RoundedBoxGeometry(0.1, 0.022, 0.05, 2, 0.01), dark, s * 0.89, 0.955, -0.55), mesh(new THREE.SphereGeometry(1, 20, 12).scale(0.083, 0.052, 0.008), mat('#30353a', 0.03, { metalness: 1 }), s * 0.985, 1.0, -0.502, false))
    for (const z of [0.16, 0.92]) g.add(mesh(new RoundedBoxGeometry(0.03, 0.024, 0.15, 3, 0.011), shell, s * 0.888, 0.835, z))
  }
  return { g, body: b, uTail, uHead, wheels }
}
