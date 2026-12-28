import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { NOISE } from '../gl/glsl'
import { car } from '../gl/car'
import { box, calm, canvasTex, cyl, dolly, frameCam, glow, low, mat, mesh, model, motes, patch, pbr, V, world, type Set3 } from '../gl/kit'
import { image, own, url } from '../gl/media'
import { Pass } from '../gl/passes'

/** What is on: each one is a film of the client's own site, taken frame by frame from the live page (`media/reel-*`).
 *  `glow` is the light the film throws on the lot, one colour per second of it. */
const FILMS = [
  { id: 'sidereal', name: 'Sidereal', says: 'Now showing: the way in, through the letters.', glow: ['#988379', '#c86262', '#c9433e', '#9b877c', '#806a68', '#a89c9d', '#a59794', '#938075'] },
  { id: 'brandnest', name: 'BrandNest', says: 'Now showing: concert nights.', glow: ['#423943', '#443e45', '#413b46', '#403946', '#423a45', '#423a45', '#423a45'] },
  { id: 'artoliv', name: 'ArtOLiv', says: 'Now showing: one ring, three looks.', glow: ['#485962', '#47515b', '#b7a395', '#e3cfba', '#e3cfba', '#d1d8d9', '#d1d8d9', '#636f76'] },
]

/** A still that becomes a film once it can play. It stops by itself as soon as nobody looks at it. */
function reel(id: string) {
  const still = image(`reel-${id}`, { srgb: false, mips: false, wrap: false })
  let v: HTMLVideoElement | undefined, moving: THREE.VideoTexture | undefined, ran = false, rest = 0
  // a film that is out of sight holds nothing: neither its frames nor the decoder
  own({ dispose() { clearTimeout(rest); moving?.dispose(); if (v) { v.pause(); v.removeAttribute('src'); v.load() } v = moving = undefined; ran = false } })
  return {
    get tex(): THREE.Texture { ran ||= !!v && v.readyState > 1 && v.currentTime > 0; return ran ? moving! : still },
    get time() { return v?.currentTime ?? 0 },
    rewind() { if (v) v.currentTime = 0 },
    look() {
      if (calm) return
      if (!v) {
        v = document.createElement('video')
        v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = url(`reel-${id}.mp4`)
        moving = new THREE.VideoTexture(v); moving.colorSpace = THREE.NoColorSpace; moving.generateMipmaps = false
      }
      if (v.paused) v.play().catch(() => {})
      clearTimeout(rest); rest = window.setTimeout(() => v?.pause(), 500)
    },
  }
}

/** What a wet or polished thing at p sees along r: the screen, softer the rougher it is. */
const SEEN = `uniform sampler2D tFilm;vec3 screen(vec3 p,vec3 r,float s){if(r.z>-.02)return vec3(0.);float t=(-4.2-p.z)/r.z;if(t<0.)return vec3(0.);vec3 h=p+r*t;vec2 u=vec2(h.x/7.2,(h.y-3.35)/4.045);float e=.02+s*t*.35;vec2 k=smoothstep(.5+e,.5-e,abs(u));return textureLod(tFilm,clamp(u+.5,.01,.99),clamp(log2(1.+s*t*130.),0.,8.)).rgb*k.x*k.y;}`

export function clients(): Set3 {
  const w = world({
    photo: { env: 'drivein', plate: 'drivein', turn: -0.015, gain: 0.92 }, fog: ['#14161d', 0.007], env: 0.22, key: 0.8, keyColor: '#a9bcf0', from: [-6, 9, 5], area: 7, fov: 30, far: 260,
    fx: { ao: [0.6, 1.3], haze: 0.01, open: 0.2, hazeColor: '#8fa0c8', dof: 0.35, con: 1.06, sat: 0.95, exp: 1.12, shadows: '#e6ecfb', lights: '#fff4e4' },
  })
  const { scene, camera } = w
  const SW = 7.2, SH = SW / 1.78, SX = 0, SY = 3.35, SZ = -4.2
  const films = FILMS.map((f) => reel(f.id))
  const u = { tA: { value: films[0].tex }, tB: { value: films[0].tex }, uP: { value: 0 }, uT: { value: 0 }, uK: { value: 1 }, uG: { value: 0 } }
  // the film runs once a frame into its own picture; the screen, the ground and the cars all look at that
  const roll = new THREE.WebGLRenderTarget(low ? 512 : 1024, low ? 288 : 576, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 })
  own(roll)
  // changing reels pulls the film down by one frame, with the dark bar between two pictures passing through
  const projector = new Pass(`uniform sampler2D tA,tB;uniform float uP,uT,uK,uG;
    vec3 at(vec2 v){v.y+=uP*1.07;bool b=v.y>1.035;if(b)v.y-=1.07;float bar=smoothstep(1.004,.998,v.y)*smoothstep(-.004,.002,v.y);v=(v-.5)*(.985-.008*sin(uT*.21))+.5+.0011*vec2(sin(uT*7.3),sin(uT*9.1+1.));vec3 c=b?texture2D(tB,v).rgb:texture2D(tA,v).rgb;return pow(c,vec3(2.2))*bar;}
    void main(){vec2 p=vUv*2.-1.;vec3 c;if(uG<.002)c=at(vUv);else{c=vec3(0.);for(int i=0;i<12;i++)c+=at(vUv+vec2(0.,(float(i)-5.5)*uG/12.));c/=12.;}
    c/=1.+.7*dot(c,vec3(.3,.6,.1)); // a white page is still only a lamp on a board
    gl_FragColor=vec4(c*uK*(1.-.10*dot(p*p,p*p)),1.);}`, u)
  const uFilm = { tFilm: { value: roll.texture } }
  const film = new THREE.ShaderMaterial({
    uniforms: { ...u, ...uFilm }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // painted board: panels, a weave and a little dirt show through the picture
    fragmentShader: `varying vec2 v;uniform sampler2D tFilm;uniform float uT;${NOISE}void main(){vec3 c=texture2D(tFilm,v).rgb;c+=.35*max(textureLod(tFilm,v,4.).rgb-.25,0.);
      c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.92)+vec3(.011,.012,.015);vec2 g=abs(fract(v*vec2(6.,3.)+.5)-.5);float px=fwidth(v.x)*6.;c*=1.-.16*smoothstep(.006+px,.0,min(g.x,g.y));c*=.94+.08*fbm(v*vec2(9.,5.));vec2 q=abs(v-.5);c*=smoothstep(.5,.496,q.x)*smoothstep(.5,.493,q.y);gl_FragColor=vec4(c*1.25,1.);}`,
  })
  const steel = mat('#33373c', 0.55, { metalness: 0.7, wear: 1 }), paint = mat('#b9b4a8', 0.85, { wear: 1 })
  scene.add(mesh(new THREE.PlaneGeometry(SW, SH), film, SX, SY, SZ, false), mesh(box(SW + 0.24, SH + 0.24, 0.16), paint, SX, SY, SZ - 0.1))
  // scaffold
  const tr: THREE.BufferGeometry[] = [], beam = (a: THREE.Vector3, b: THREE.Vector3, R = 0.05) => { const d = b.clone().sub(a), g = cyl(R, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); tr.push(g) }
  for (let i = 0; i < 6; i++) { const x = SX - SW / 2 + 0.2 + i * ((SW - 0.4) / 5); beam(V(x, 0, SZ - 0.3), V(x, SY + SH / 2, SZ - 0.3), 0.07); beam(V(x, 0, SZ - 2.2), V(x, SY + SH / 2 - 0.3, SZ - 0.3), 0.06); if (i < 5) { const n = x + (SW - 0.4) / 5; beam(V(x, 0.1, SZ - 0.3), V(n, 1.35, SZ - 0.3), 0.03); beam(V(n, 0.1, SZ - 0.3), V(x, 1.35, SZ - 0.3), 0.03) } }
  scene.add(mesh(mergeGeometries(tr)!, steel))
  // the board on top says what's on
  let now = 0
  const sign = canvasTex(1400, 210, (c) => {
    c.fillStyle = '#f4ead2'; c.fillRect(0, 0, 1400, 210); c.fillStyle = '#d9ccae'; for (const y of [58, 152]) c.fillRect(0, y, 1400, 3)
    c.fillStyle = '#14161a'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `400 118px "BBH Hegarty", sans-serif`; c.fillText(FILMS[now].name, 700, 110)
  })
  const lit = new THREE.MeshBasicMaterial({ map: sign, color: '#cdb68c' }); lit.fog = false
  const top = SY + SH / 2 + 0.55
  scene.add(mesh(new RoundedBoxGeometry(4.5, 0.86, 0.3, 4, 0.06), mat('#7c2a21', 0.5, { clearcoat: 0.3, wear: 1 }), SX, top, SZ), mesh(new THREE.PlaneGeometry(4.2, 0.63), lit, SX, top, SZ + 0.152, false))
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 10, 8), glow('#ffc681', 2.4), 46), M = new THREE.Matrix4()
  for (let i = 0; i < 46; i++) { const e = i < 23 ? 1 : -1; bulbs.setMatrixAt(i, M.makeTranslation(SX - 2.12 + (i % 23) * 0.1927, top + e * 0.375, SZ + 0.165)) }
  scene.add(bulbs)

  // the lot: old tarmac, rained on an hour ago, so the picture lies in it
  const ground = mesh(new THREE.PlaneGeometry(700, 500).rotateX(-Math.PI / 2), patch(pbr('tarmac', { scale: 0.34, world: true, grey: 0.6, tint: '#8f8b87', bump: 0.9, uniforms: uFilm }), {
    fHead: `${SEEN}float wet;`,
    fColor: 'wet=smoothstep(-.3,.22,fbm(vW.xz*vec2(.34,.5))+.25*fbm(vW.xz*1.7))*smoothstep(30.,14.,length(vW.xz));diffuseColor.rgb*=mix(1.,.45,wet);',
    fRough: 'roughnessFactor=mix(roughnessFactor,.08,wet*.9);',
    fEmit: `{vec3 V=normalize(cameraPosition-vW),nn=inverseTransformDirection(normal,viewMatrix);nn=normalize(mix(nn,vec3(0.,1.,0.),mix(.35,.94,wet)));float F=.03+.97*pow(1.-max(dot(V,nn),0.),4.2);
      totalEmissiveRadiance+=screen(vW,reflect(-V,nn),mix(.11,.012,wet))*F*mix(.9,3.6,wet);
      float dz=max(vW.z+4.2,.0);totalEmissiveRadiance+=diffuseColor.rgb*textureLod(tFilm,vec2(clamp(vW.x/12.+.5,.1,.9),.45),7.).rgb*16.*smoothstep(.1,1.8,dz)/(1.+dz*dz*.05+pow(max(abs(vW.x)-3.,0.),2.)*.12);}`,
  }), 0, 0, -180); ground.castShadow = false; scene.add(ground)

  // cars facing the screen, seen from behind
  const park = (x: number, z: number, col: string, ry: number) => {
    const c = car({ paint: col, metal: 0.45, tail: 0.16, head: 0, plate: '#cfcdc4', seen: `${SEEN}vec3 seen(vec3 p,vec3 r){return screen(p,r,.02);}`, uniforms: uFilm })
    c.g.position.set(x, 0, z); c.g.rotation.y = ry; scene.add(c.g)
  }
  park(-2.65, 1.2, '#5d1f1a', 0.06); park(0.35, 0.9, '#9a9588', 0); park(3.3, 1.3, '#1d3a44', -0.07)
  // speaker posts
  for (const x of [-1.05, 1.8]) scene.add(mesh(cyl(0.035, 1.25, 12), steel, x, 0.62, 0.7), mesh(new RoundedBoxGeometry(0.2, 0.3, 0.16, 3, 0.04), mat('#8f8b80', 0.5, { metalness: 0.6, wear: 1 }), x, 1.2, 0.7))
  // the picture's light on what stands in front of it
  const bounce = new THREE.PointLight('#fff', 60, 16, 1.6); bounce.position.set(SX, SY - 0.4, SZ + 1.3); scene.add(bounce)

  // projector light, with dust in it
  const beamM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: u.uT, uC: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 p;varying float k;attribute float aK;void main(){k=aK;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;varying float k;uniform float uT;uniform vec3 uC;${NOISE}void main(){float n=.55+.45*fbm(p.xy*1.1+vec2(p.z*.5-uT*.05,uT*.03));float a=n*mix(.030,.004,pow(k,.6))*smoothstep(1.,.93,k)*smoothstep(0.,.12,k);gl_FragColor=vec4(uC*a,1.);}`,
  })
  const src = V(-1.4, 5.6, 13), bp: number[] = [], bk: number[] = []
  for (let i = 0; i < 9; i++) { const y0 = SY - SH / 2 + (i / 8) * SH; const a = [SX - SW / 2, y0, SZ], b = [SX + SW / 2, y0, SZ]; bp.push(...src.toArray(), ...a, ...b); bk.push(0, 1, 1); const x0 = SX - SW / 2 + (i / 8) * SW; bp.push(...src.toArray(), x0, SY - SH / 2, SZ, x0, SY + SH / 2, SZ); bk.push(0, 1, 1) }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('aK', new THREE.Float32BufferAttribute(bk, 1))
  const ray = new THREE.Mesh(bg, beamM); ray.frustumCulled = false; scene.add(ray)
  motes(w, { n: 220, at: [-0.4, 3.6, 2], size: [6, 3.4, 11], r: 0.011, color: '#ffe9c4', k: 0.7 })
  // dry brush at the edges
  const brush = model('twigs', { tint: '#8c8268' }), brush2 = model('rocks', {})
  brush.scale.setScalar(2.6); brush.position.set(-6.4, 0, 0.5); brush2.position.set(7.2, -0.03, -3.4); brush2.scale.setScalar(0.5); scene.add(brush, brush2)

  let to = 0, from = 0, go = 1
  const btns = () => document.querySelectorAll<HTMLElement>('[data-act=reel]')
  on('reel', (b: HTMLElement) => {
    const n = +b.dataset.n!
    if (n === to) return
    from = go < 0.5 ? from : to; to = n; go = 0; now = n; films[n].rewind(); sign.redraw(); say('reel-status', FILMS[n].says)
    btns().forEach((x) => { const v = +x.dataset.n! === n; x.setAttribute('aria-pressed', String(v)); x.classList.toggle('quiet', !v) })
    document.querySelectorAll('.sites a').forEach((x, i) => x.classList.toggle('on', i === n))
  })
  say('reel-status', FILMS[0].says)
  const cA = new THREE.Color(), cB = new THREE.Color(), c = new THREE.Color()
  const thrown = (n: number, o: THREE.Color) => { const g = FILMS[n].glow, t = films[n].time, i = Math.floor(t); return o.set(g[i % g.length]).lerp(c.set(g[(i + 1) % g.length]), t - i) }
  return {
    scene, camera,
    pre(r) { projector.render(r, roll) },
    update(f) {
      w.u.uT.value = f.t
      u.uT.value = f.calm ? 0 : f.t
      go = Math.min(1, go + (f.dt || 0) / (f.calm ? 0.01 : 0.9))
      // it leaves slowly, runs, and settles into the gate
      const was = u.uP.value; u.uP.value = go < 1 ? go * go * go * (go * (go * 6 - 15) + 10) : 0
      u.uG.value = go < 1 && !f.calm && f.dt ? Math.min(0.12, (Math.abs(u.uP.value - was) / f.dt) * 0.03) : 0
      if (go < 1) films[from].look()
      films[to].look()
      u.tA.value = films[go < 1 ? from : to].tex; u.tB.value = films[to].tex
      const fl = f.calm ? 1 : 0.95 + 0.05 * Math.sin(f.t * 23) * Math.sin(f.t * 7.3)
      u.uK.value = fl
      thrown(to, cB); thrown(from, cA); c.copy(cA).lerp(cB, go); bounce.color.copy(c); bounce.intensity = 40 * fl; beamM.uniforms.uC.value.copy(c).multiplyScalar(fl)
      frameCam(camera, f.aspect, 1, 1.12, 0.16)
      dolly(camera, f, [[-1, [1.5, 6.5, 17], [0, 3.2, -4]], [0, [-1.5, 1.75, 13.2], [0.15, 2.55, -4]], [1, [0.6, 1.95, 11.9], [0.1, 2.65, -4]], [2, [0.1, 3.3, 3.2], [0, 3.35, -4.2]]], 0.5)
    },
  }
}
