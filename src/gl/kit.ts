import * as THREE from 'three'
import { NOISE } from './glsl'
import { blob, image, later, low, own, type Picture } from './media'
export { later, low } from './media'

export interface Frame {
  t: number; dt: number
  /** 0 to 1 while the place arrives, is looked at, and is left. */
  enter: number; hold: number; leave: number
  /** Smoothed pointer, -1 to 1. */
  mx: number; my: number
  ray: THREE.Raycaster
  aspect: number
  /** Only the place being looked at reacts to input. */
  active: boolean
  calm: boolean
}

export interface Set3 {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  update(f: Frame): void
  /** Extra passes, such as a mirror, before the place itself is drawn. */
  pre?(r: THREE.WebGLRenderer): void
  click?(f: Frame): void
  key?(e: KeyboardEvent, down: boolean): void
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || (import.meta.env.DEV && location.search.includes('calm'))

/** Set by the stage: false once the machine has shown it can't keep up. */
export const quality = { fine: !low }

export const damp = THREE.MathUtils.damp
export const lerp = THREE.MathUtils.lerp
export const clamp = THREE.MathUtils.clamp
export const smooth = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
export const span = (x: number, a: number, b: number) => smooth((x - a) / (b - a))
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Seeded random, so every visit builds the same objects. */
export function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

/** A plain material. `patch` adds the smudges and hairline scratches that every real surface has; `wear` is how much. */
export function mat(color: THREE.ColorRepresentation, rough = 0.5, o: THREE.MeshPhysicalMaterialParameters & { wear?: number } = {}) {
  const { wear = 1, ...rest } = o
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, ...rest })
  m.userData.wear = wear
  return patch(m, {})
}
/** A light source you can see. Values above 1 bloom. */
export function glow(color: THREE.ColorRepresentation, k = 1) {
  const m = new THREE.MeshBasicMaterial({ color })
  m.color.multiplyScalar(k)
  m.fog = false
  return m
}

export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = shadow
  return o
}

const boxed = `vec3 boxK(vec3 n){n=abs(n);n*=n;n*=n;n*=n;return n/(n.x+n.y+n.z);}
vec4 box3(sampler2D t,vec3 p,vec3 k){return texture2D(t,p.zy)*k.x+texture2D(t,p.xz)*k.y+texture2D(t,p.xy)*k.z;}`

interface Patch { uniforms?: Record<string, THREE.IUniform>; vHead?: string; vMain?: string; fHead?: string; fColor?: string; fEmit?: string; fRough?: string; fNormal?: string }
/** Injects code into a standard material while keeping its lighting. `vW` is the world position, `vO` the object position, `vN` the object normal. */
export function patch<M extends THREE.Material>(m: M, o: Patch) {
  const wear = (m.userData.wear ?? 0) as number, base = m.userData.base as Patch | undefined
  const j = (k: keyof Patch) => `${(base?.[k] as string) ?? ''}\n${(o[k] as string) ?? ''}`
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, base?.uniforms, o.uniforms)
    if (wear) s.uniforms.tWear = { value: image('smudge', { srgb: false }) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vN;\n${NOISE}\n${j('vHead')}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position;vN=normal;\n${j('vMain')}
      #ifdef USE_INSTANCING\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vN;uniform mat4 modelViewMatrix;\n${NOISE}${boxed}\n${wear ? 'uniform sampler2D tWear;vec3 worn;' : ''}${j('fHead')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${wear ? `worn=box3(tWear,vO*1.7,boxK(vN)).rgb;diffuseColor.rgb*=1.+(worn.g-.5)*${(wear * 0.14).toFixed(3)};` : ''}${j('fColor')}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${j('fRough')}${wear ? `roughnessFactor=clamp(roughnessFactor+(worn.r-.42)*${(wear * 0.34).toFixed(3)}*(1.-.5*roughnessFactor)+worn.b*${(wear * 0.16).toFixed(3)},.03,1.);` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${j('fNormal')}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${j('fEmit')}`)
  }
  m.customProgramCacheKey = () => JSON.stringify([wear, ...(['vHead', 'vMain', 'fHead', 'fColor', 'fEmit', 'fRough', 'fNormal'] as const).map(j)])
  return m
}

/** A photographed surface: colour with its own occlusion, relief and roughness, laid on from three sides so nothing needs unwrapping.
 *  `scale` is repeats per unit. `world` pins it to the place instead of the object. Slow noise hides the repeat. */
export function pbr(name: string, o: {
  scale?: number; tint?: THREE.ColorRepresentation; k?: number; grey?: number; rough?: number; add?: number; bump?: number; world?: boolean; turn?: boolean; vary?: number
  at?: string; uniforms?: Record<string, THREE.IUniform>; phys?: THREE.MeshPhysicalMaterialParameters
} = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: o.tint ?? '#ffffff', roughness: 1, ...o.phys })
  m.color.multiplyScalar(o.k ?? 1)
  const f = (x: number) => x.toFixed(4)
  const P = o.at ?? (o.world ? 'vW' : 'vO')
  m.userData.base = {
    uniforms: { tSd: { value: image(name + '-d') }, tSn: { value: image(name + '-n', { srgb: false }) }, ...o.uniforms },
    fHead: 'uniform sampler2D tSd,tSn;vec3 sP,sK;vec3 sN;',
    fColor: `sK=boxK(vN);sP=${P}*${f(o.scale ?? 1)};${o.turn ? 'sP=sP.yxz;sK=sK.yxz;' : ''}vec3 sC=box3(tSd,sP,sK).rgb;
      ${o.grey ? `sC=mix(sC,vec3(dot(sC,vec3(.3,.6,.1))),${f(o.grey)});` : ''}sN=box3(tSn,sP,sK).rgb;sC*=1.+${f(o.vary ?? 0.22)}*(fbm(sP.xz*.31+sP.y*.23)+.5*snoise(sP.xy*.11));diffuseColor.rgb*=sC;`,
    fRough: `roughnessFactor=clamp(sN.b*${f(o.rough ?? 1)}+${f(o.add ?? 0)},.04,1.);`,
    fNormal: `{vec2 a=texture2D(tSn,sP.zy).xy*2.-1.,b=texture2D(tSn,sP.xz).xy*2.-1.,c=texture2D(tSn,sP.xy).xy*2.-1.;vec3 d=vec3(0.,a.y,a.x)*sK.x+vec3(b.x,0.,b.y)*sK.y+vec3(c.x,c.y,0.)*sK.z;${o.turn ? 'd=d.yxz;' : ''}
      normal=normalize(normal+${o.world ? 'mat3(viewMatrix)*d' : 'mat3(modelViewMatrix)*d/length(modelViewMatrix[0].xyz)'}*${f(o.bump ?? 1)}*faceDirection);}`,
  } as Patch
  return patch(m, {})
}

/** Light that gets into a thin or milky thing and comes out the other side: paper, leaves, wax, straw. */
export const through = (k: number, tint = 'vec3(1.)') => `
  #if NUM_DIR_LIGHTS>0
  {vec3 _l=directionalLights[0].direction;float _b=max(dot(-normal,_l),0.),_v=pow(max(dot(normalize(vViewPosition),-_l),0.),3.);totalEmissiveRadiance+=diffuseColor.rgb*${tint}*directionalLights[0].color*(_b*.22+_v*.3)*${k.toFixed(3)};}
  #endif
`

/** A photographed object. It is empty until its files arrive; the place waits for them before it is shown. */
export function model(name: string, o: { k?: number; tint?: string; rough?: number; metal?: number[]; bump?: number; glow?: Record<number, THREE.Material>; leaf?: number; shadow?: boolean; phys?: THREE.MeshPhysicalMaterialParameters; ready?: (g: THREE.Group) => void } = {}) {
  const g = new THREE.Group()
  later(blob(name + '.bin').then((b) => {
    const n = new DataView(b).getUint32(0, true), at = 4 + n
    const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { t: string; v: number; i: number; p: number; n: number; u: number; x: number; lo: number[]; hi: number[]; ul: number[]; uh: number[]; cut?: number }[]
    parts.forEach((h, k) => {
      const q = new Uint16Array(b, at + h.p, h.v * 4), w = new Uint16Array(b, at + h.u, h.v * 2), pos = new Float32Array(h.v * 3), uv = new Float32Array(h.v * 2)
      for (let i = 0; i < h.v; i++) { for (let c = 0; c < 3; c++) pos[i * 3 + c] = h.lo[c] + (q[i * 4 + c] / 65535) * (h.hi[c] - h.lo[c]); for (let c = 0; c < 2; c++) uv[i * 2 + c] = h.ul[c] + (w[i * 2 + c] / 65535) * (h.uh[c] - h.ul[c]) }
      const e = new THREE.BufferGeometry()
      e.setAttribute('position', new THREE.BufferAttribute(pos, 3)); e.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      e.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, at + h.n, h.v * 4), 4, true))
      e.setIndex(new THREE.BufferAttribute(h.v < 65536 ? new Uint16Array(b, at + h.x, h.i) : new Uint32Array(b, at + h.x, h.i), 1))
      const m = o.glow?.[k] ?? photo(h.t, { ...o, metal: o.metal?.[k], cut: !!h.cut })
      const x = mesh(e, m, 0, 0, 0, o.shadow !== false)
      g.add(x)
    })
    o.ready?.(g)
  }))
  return g
}
export function photo(name: string, o: { k?: number; tint?: string; rough?: number; metal?: number; bump?: number; cut?: boolean; leaf?: number; phys?: THREE.MeshPhysicalMaterialParameters } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map: image(name + '-d', { flip: false }), color: o.tint ?? '#ffffff', roughness: 1, metalness: o.metal ?? 0, ...(o.cut ? { alphaTest: 0.45, side: THREE.DoubleSide } : {}), ...o.phys })
  m.color.multiplyScalar(o.k ?? 1)
  m.userData.base = {
    uniforms: { tSn: { value: image(name + '-n', { srgb: false, flip: false }) } },
    fHead: 'uniform sampler2D tSn;vec3 sN;', fColor: 'sN=texture2D(tSn,vMapUv).rgb;', fRough: `roughnessFactor=clamp(sN.b*${(o.rough ?? 1).toFixed(3)},.04,1.);`,
    fNormal: `{vec2 _m=(sN.xy*2.-1.)*vec2(1.,-1.)*${(o.bump ?? 1).toFixed(3)};vec3 _p=-vViewPosition,_a=dFdx(_p),_b=dFdy(_p);vec2 _u=dFdx(vMapUv),_w=dFdy(vMapUv);vec3 _x=cross(_b,normal),_y=cross(normal,_a);
      vec3 _T=_x*_u.x+_y*_w.x,_B=_x*_u.y+_y*_w.y;float _s=inversesqrt(max(max(dot(_T,_T),dot(_B,_B)),1e-20));normal=normalize(normal+(_T*_m.x+_B*_m.y)*_s);}`,
    fEmit: o.leaf ? through(o.leaf, 'vec3(.9,1.1,.45)') : '',
  } as Patch
  return patch(m, {})
}

/** Fine surface relief from noise, in world units: plaster, soil, asphalt. Add to `fNormal`. */
export const relief = (height: string) => `{
  vec3 _dx=dFdx(-vViewPosition),_dy=dFdy(-vViewPosition);
  float _h=${height};float _hx=dFdx(_h),_hy=dFdy(_h);
  vec3 _r1=cross(_dy,normal),_r2=cross(normal,_dx);float _d=dot(_dx,_r1);
  normal=normalize(abs(_d)*normal-sign(_d)*(_hx*_r1+_hy*_r2));}`

export type Tex = THREE.CanvasTexture & { redraw(): void; ctx: CanvasRenderingContext2D }
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): Tex {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const c = cv.getContext('2d')!
  draw(c, w, h)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return Object.assign(tex, { ctx: c, redraw() { draw(c, w, h); tex.needsUpdate = true } })
}
export const font = (px: number, w = 600) => `${w} ${px}px "Host Grotesk", sans-serif`

let gl: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator
export function initKit(r: THREE.WebGLRenderer) { gl = r; pmrem = new THREE.PMREMGenerator(r) }

/** How the camera sees a place: contact shading, light in the air, focus, and the colour of the print. */
export interface Fx {
  key: THREE.DirectionalLight
  /** Reach in units, and strength, of the darkening where things meet. */
  ao: [number, number]
  /** How thick the air is, its colour, and how much light it holds beyond the reach of the shadows. */
  haze: number; hazeColor: THREE.Color; open: number
  /** Blur away from the focus. 1 is a normal lens close up. `focus` is a distance; 0 follows the camera's own aim. */
  dof: number; focus: number
  /** Exposure, contrast, saturation. */
  exp: number; con: number; sat: number
  shadows: THREE.Color; lights: THREE.Color
  /** World speed the picture moves at although the camera doesn't, and the box that stays still. */
  move?: THREE.Vector3; still?: THREE.Box3
}
export interface World { scene: THREE.Scene; camera: THREE.PerspectiveCamera; key: THREE.DirectionalLight; sky: THREE.Mesh; u: Record<string, THREE.IUniform>; fx: Fx; relight(): void }

/** Where each sky photograph sits: its middle on the full circle, and its lowest and highest angle. */
const PLATES: Record<string, [mid: number, lo: number, hi: number]> = {
  summit: [0.676, -14, 58], lake: [0.55, -2, 58], dusk: [0.6, -10, 58], field: [0.53, -6, 58], drivein: [0.33, -3, 58], city: [0.62, -14, 50], night: [0.38, -1, 58],
}
/** A photographed sky or room. `air(c,d)` can add to what is seen. */
const photoSky = (plate: boolean, extra = '') => `uniform sampler2D tEnv,tPlate;uniform vec4 uPlate;uniform vec3 uTurn;uniform float uSee,uGain;
  ${extra || 'vec3 air(vec3 c,vec3 d){return c;}'}
  vec3 sky(vec3 d){d=normalize(d);float u=atan(d.x,-d.z)/6.2831853+uTurn.x,v=asin(clamp(d.y+0.,-1.,1.))/3.1415927+.5;
    vec3 e=texture2D(tEnv,vec2(u,v)).rgb;e*=e;vec3 c=e/max(1.-e,vec3(.006));
    ${plate ? `if(uSee>.5){float w=(fract(u-uPlate.x+.5)-.5)/(150./360.)+.5,h=(degrees(asin(clamp(d.y,-1.,1.)))+uTurn.y-uPlate.y)/(uPlate.z-uPlate.y);
      vec3 s=texture2D(tPlate,clamp(vec2(w,h),.001,.999)).rgb;float l=max(s.r,max(s.g,s.b));s*=uGain*(1.+1.6*pow(l,7.));
      c=mix(c,s,smoothstep(0.,.05,w)*smoothstep(1.,.95,w)*smoothstep(1.,.9,h));c=air(c,d);}` : ''}
    return c;}`

/** A place. Its light and backdrop come from a photograph (`photo`), or from GLSL that defines `vec3 sky(vec3 d)`. */
export function world(o: {
  sky?: string; photo?: { env: string; plate?: string; turn?: number; tilt?: number; gain?: number; air?: string }
  u?: Record<string, THREE.IUniform>; show?: boolean; env?: number
  fov?: number; far?: number; fog?: [string, number]
  key?: number; keyColor?: string; from?: [number, number, number]; area?: number; soft?: number
  fx?: Partial<Omit<Fx, 'key' | 'shadows' | 'lights' | 'hazeColor'>> & { shadows?: string; lights?: string; hazeColor?: string }
}): World {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(o.fov ?? 30, 1, 0.1, o.far ?? 200)
  camera.userData.fov = o.fov ?? 30
  const u: Record<string, THREE.IUniform> = { uT: { value: 0 }, ...o.u }
  const ph = o.photo
  if (ph) {
    const [mid, lo, hi] = PLATES[ph.plate ?? ''] ?? [0.5, 0, 1]
    Object.assign(u, {
      tEnv: { value: image('env-' + ph.env, { srgb: false, mips: false, wrap: true }) }, tPlate: { value: ph.plate ? image('sky-' + ph.plate, { mips: false, wrap: false }) : null },
      uPlate: { value: new THREE.Vector4(mid, lo, hi) }, uTurn: { value: new THREE.Vector3(mid + (ph.turn ?? 0), ph.tilt ?? 0) }, uSee: { value: 1 }, uGain: { value: ph.gain ?? 1 },
    })
  }
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position*50.,1.);gl_Position=p;}',
    fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}${ph ? photoSky(!!ph.plate, ph.air) : o.sky}void main(){gl_FragColor=vec4(sky(normalize(vD)),1.);}`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m)
  sky.frustumCulled = false; sky.renderOrder = -100; sky.visible = o.show ?? (!ph || !!ph.plate)
  scene.add(sky)
  if (o.fog) scene.fog = new THREE.FogExp2(o.fog[0], o.fog[1])
  scene.background = o.fog ? new THREE.Color(o.fog[0]) : null
  const key = new THREE.DirectionalLight(o.keyColor ?? '#fff3e2', o.key ?? 2)
  key.position.set(...(o.from ?? [-4, 8, 4]))
  key.castShadow = (o.key ?? 2) > 0
  const S = low ? 1024 : 2048, a = o.area ?? 5
  key.shadow.mapSize.setScalar(S)
  Object.assign(key.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 0.5, far: 60 })
  // texels of blur for every unit between the thing and its shadow: sharp where they touch, soft far away
  key.shadow.radius = low ? (o.soft ?? 4) : ((o.soft ?? 4) * 0.02 * S) / (2 * a)
  key.shadow.normalBias = 0.03
  scene.add(key, key.target)
  scene.environmentIntensity = o.env ?? 1
  const { shadows, lights, hazeColor, ...fxo } = o.fx ?? {}
  const fx: Fx = { ao: [0.5, 1], haze: 0, open: 0, dof: 0.6, focus: 0, exp: 1, con: 1.06, sat: 1, ...fxo, key, hazeColor: new THREE.Color(hazeColor ?? o.keyColor ?? '#fff3e2'), shadows: new THREE.Color(shadows ?? '#ffffff'), lights: new THREE.Color(lights ?? '#ffffff') }
  scene.userData.fx = fx
  const rig = new THREE.Scene()
  const twin = new THREE.Mesh(sky.geometry, m); twin.frustumCulled = false
  rig.add(twin)
  let glow: THREE.WebGLRenderTarget | undefined
  const relight = () => {
    const was = gl.getRenderTarget(), old = glow
    if (ph) u.uSee.value = 0
    glow = pmrem.fromScene(rig, ph ? 0 : 0.01, 0.1, 60)
    scene.environment = glow.texture
    if (ph) u.uSee.value = 1
    old?.dispose()
    gl.setRenderTarget(was)
  }
  const lit = () => { if (ph) later(Promise.all([u.tEnv, u.tPlate].map((x) => (x.value as Picture | null)?.ready)).then(relight)); else relight() }
  lit()
  own({ dispose() { glow?.dispose(); glow = undefined } }, lit)
  return { scene, camera, key, sky, u, fx, relight }
}

/** Specks that hang in the air and catch the light. They drift with the place's own clock. */
export function motes(w: World, o: { n?: number; at: [number, number, number]; size: [number, number, number]; r?: number; color?: string; k?: number; speed?: number }) {
  const n = Math.round((o.n ?? 160) * (low ? 0.5 : 1)), r = rng(77), p = new Float32Array(n * 3), s = new Float32Array(n)
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) p[i * 3 + c] = r(); s[i] = r() }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: w.u.uT, uC: { value: new THREE.Color(o.color ?? '#fff1dc').multiplyScalar(o.k ?? 0.5) }, uA: { value: V(...o.at) }, uS: { value: V(...o.size) }, uR: { value: o.r ?? 0.006 }, uV: { value: o.speed ?? 1 }, uH: { value: 1 } },
    vertexShader: `attribute float aS;uniform float uT,uR,uV,uH;uniform vec3 uA,uS;varying float vA;void main(){float t=uT*uV;vec3 q=fract(position+vec3(.011,-.006,.008)*t*(.4+aS)+.02*vec3(sin(t*.31+aS*40.),sin(t*.23+aS*70.),cos(t*.27+aS*55.)));
      vec3 e=min(q,1.-q);vA=smoothstep(0.,.12,min(e.x,min(e.y,e.z)))*(.35+.65*pow(.5+.5*sin(t*(.5+aS)+aS*90.),3.));vec4 p=viewMatrix*vec4(uA+(q-.5)*uS,1.);gl_Position=projectionMatrix*p;float s=uR*(.5+aS)*projectionMatrix[1][1]*uH/-p.z;gl_PointSize=max(s,1.4);vA*=min(1.,s*s/1.96);}`,
    fragmentShader: 'uniform vec3 uC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC*vA*smoothstep(1.,.1,d),1.);}',
  }))
  m.frustumCulled = false; m.renderOrder = 20
  m.onBeforeRender = (r) => { const t = r.getRenderTarget(); (m.material as THREE.ShaderMaterial).uniforms.uH.value = (t?.height ?? 900) / 2 }
  w.scene.add(m)
  return m
}

/** While the list is open it takes the left, so every subject moves right. */
export const view = { list: false }

/** Keeps the subject whole on any screen and clear of the text.
 *  side: 1 puts it right of centre, -1 left, 0 centred. On tall screens it moves up.
 *  need: how wide the subject is, measured in screen heights, at the camera's own zoom. */
export function frameCam(cam: THREE.PerspectiveCamera, aspect: number, side = 0, need = 1, lift = 0.16) {
  const base = cam.userData.fov as number
  const tall = aspect <= 1
  if (view.list && !tall) { side = 1; need *= 1.12 }
  const zoom = tall ? Math.max(side ? 1.45 : 1, need / aspect) : Math.max(1, need / (aspect * (side ? 0.58 : 0.94)))
  cam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * zoom))
  cam.aspect = aspect
  const w = 1000 * aspect
  cam.setViewOffset(w, 1000, tall ? 0 : -side * (aspect > 1.95 ? 0.22 : 0.18) * w, tall ? lift * 1000 : 0, w, 1000)
}

/** Moves a camera between framings as the chapter is scrolled, with a little give to the pointer. */
export function dolly(cam: THREE.PerspectiveCamera, f: Frame, keys: [at: number, pos: number[], look: number[]][], give = 0.25) {
  // reduced motion: the view you get on arrival, held still
  const s = f.calm ? 0 : f.enter < 1 ? f.enter - 1 : f.hold + f.leave
  let i = 0
  while (i < keys.length - 2 && s > keys[i + 1][0]) i++
  const [a, p, l] = keys[i], [b, q, m] = keys[i + 1]
  const k = smooth((s - a) / (b - a))
  const v = (x: number[], y: number[], n: number) => lerp(x[n], y[n], k)
  const g = f.calm ? 0 : give
  cam.position.set(v(p, q, 0) + f.mx * g, v(p, q, 1) + f.my * g * 0.5, v(p, q, 2))
  const x = v(l, m, 0), y = v(l, m, 1), z = v(l, m, 2)
  cam.lookAt(x, y, z)
  cam.userData.aim = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z)
}

/** Short names for the two shapes everything starts from. */
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
export const cyl = (r: number, h: number, seg = 40, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg)
