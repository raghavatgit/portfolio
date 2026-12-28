import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { NOISE } from '../gl/glsl'
import { car } from '../gl/car'
import { box, canvasTex, cyl, damp, dolly, frameCam, glow, low, mat, mesh, model, motes, patch, pbr, V, world, type Set3 } from '../gl/kit'
import { Pass } from '../gl/passes'

/** Two reels. The film is shown out of focus the way night footage is: lights turn into discs. x is -1.78 to 1.78, y is -1 to 1. */
const REEL = `
float box2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float fill(float d){return smoothstep(.012,-.012,d);}
float disc(vec2 q,float R,float s){float d=length(q);return smoothstep(R,R-s,d)*(.72+.5*smoothstep(R*.55,R*.95,d));}
vec3 ride(vec2 p,float t){
  float lean=sin(t*.45)*.8;p+=.004*vec2(sin(t*9.),sin(t*13.));float sn=sin(lean*.05),cs=cos(lean*.05);p=mat2(cs,sn,-sn,cs)*p;
  float hz=.14;vec2 v=vec2(-lean*.18,hz);float d=max(hz-p.y,0.);
  vec3 c=mix(vec3(.050,.046,.060),vec3(.010,.014,.028),smoothstep(hz,1.,p.y))+vec3(.55,.30,.13)*.5*exp(-dot((p-v)*vec2(1.2,3.),(p-v)*vec2(1.2,3.))*2.2);
  if(p.y<hz){float z=1./(d+.05);float X=(p.x-v.x)*z;float n=fbm(vec2(X*7.,z*.7+t*2.))*smoothstep(9.,2.,z);c=vec3(.018,.019,.024)*(1.+.7*n)+vec3(.5,.29,.13)*.20*exp(-pow((p.x-v.x)*2.2,2.))*(.8+.5*n);float ln=fract(z*.55+t*2.2);c+=vec3(.75,.70,.62)*.42*smoothstep(.09,.03,abs(X-.62))*smoothstep(0.,.08,ln)*smoothstep(.5,.38,ln)*smoothstep(8.,3.,z);c+=vec3(.75,.70,.62)*.30*smoothstep(.07,.02,abs(X+1.5))*smoothstep(8.,3.,z);}
  for(int i=0;i<30;i++){float f=float(i);float h=hash1(f*3.7),g=hash1(f*9.1+2.),k=fract(h+t*(.07+.02*g));float z=1.25-k*1.12;float sd=mod(f,2.)*2.-1.;vec2 w=vec2(sd*(.34+.5*g),.05+.42*hash1(f*5.3));
    vec2 q=v+w/z*.62;float R=(.018+.024*g)/z+.012;float on=smoothstep(0.,.18,k)*smoothstep(1.,.86,k);vec3 col=g>.72?vec3(.35,.72,1.):g>.5?vec3(1.,.22,.12):g>.2?vec3(1.,.62,.26):vec3(1.,.88,.70);
    c+=col*disc(p-q,R,.012+.02/z)*on*.62;
    vec2 m=vec2(q.x,2.*hz-q.y-.10/z);vec2 e=(p-m)/vec2(R*1.1,R*4.5);c+=col*exp(-dot(e,e))*on*.20*step(p.y,hz)*(.8+.3*sin(p.y*34.+f*5.+t*2.));}
  vec2 b=(p-vec2(lean*.22,-.40))/1.18;float r=-lean*.16;b=mat2(cos(r),sin(r),-sin(r),cos(r))*b;
  c*=mix(.25,1.,smoothstep(-.02,.22,length((b-vec2(0.,-.40))*vec2(1.,3.4))-.16));
  float bike=min(box2(b-vec2(0.,-.25),vec2(.050,.155),.05),box2(b-vec2(0.,-.04),vec2(.100,.11),.07));bike=min(bike,box2(b-vec2(0.,.125),vec2(.25,.013),.013));
  float man=min(box2(b-vec2(0.,.16),vec2(.128,.17),.10),length((b-vec2(0.,.405))*vec2(1.10,.98))-.092);man=min(man,box2(vec2(abs(b.x)-.165,b.y-.15)*mat2(.86,-.5,.5,.86),vec2(.038,.135),.038));man=min(man,box2(vec2(abs(b.x)-.115,b.y+.04),vec2(.047,.085),.04));
  float all=min(bike,man);float side=smoothstep(.0,.16,abs(b.x))*smoothstep(-.1,.3,b.y);float rim=smoothstep(.05,.0,abs(all+.01))*side;c=mix(c,vec3(.010,.011,.014)+vec3(.50,.31,.17)*rim*.20*(1.+.6*fbm(b*18.))+vec3(.020,.022,.028)*(1.+fbm(b*14.))*smoothstep(-.3,.5,b.y),fill(all));
  float vz=length((b-vec2(0.,.42))*vec2(1.,1.7));c+=vec3(.5,.42,.36)*.12*smoothstep(.09,.0,vz)*fill(all);
  c+=vec3(1.,.07,.03)*(3.*fill(box2(b-vec2(0.,-.005),vec2(.050,.010),.010))+.65*exp(-length(b-vec2(0.,-.005))*11.));
  return c;}
vec3 wed(vec2 p,float t){
  p+=.012*vec2(sin(t*.31),cos(t*.23));vec3 c=mix(vec3(.045,.016,.012),vec3(.16,.055,.022),smoothstep(-1.,1.,p.y))+vec3(1.,.50,.20)*.26*exp(-dot(p-vec2(.3,-.1),p-vec2(.3,-.1))*1.3);
  for(int i=0;i<34;i++){float f=float(i);vec2 o=vec2(hash1(f*3.1)*3.9-1.95,hash1(f*7.7)*2.-1.);o+=.03*vec2(sin(t*.3+f),cos(t*.24+f*2.));float R=.05+.11*hash1(f*1.9);c+=mix(vec3(1.,.52,.18),vec3(1.,.80,.52),hash1(f+.5))*disc(p-o,R,.018)*.26*(.65+.35*sin(t*1.1+f*4.));}
  // strings of marigolds: one set far and soft, one near and sharp
  for(int L=0;L<2;L++){float near=float(L);float S=mix(8.5,5.4,near),bl=mix(.34,.07,near);
    for(int i=0;i<7;i++){float f=float(i);float x=(f-3.)*mix(.44,.86,near)+mix(.2,.0,near)+(hash1(f+near*9.)-.5)*.16;float Ln=mix(.75,.95,near)*(.7+.75*hash1(f*2.3+near*4.));if(near>.5&&abs(f-3.)<1.5)Ln*=.32;
      float y=1.04-p.y;float sw=.022*sin(t*.6+f*1.7+near)*y;vec2 q=vec2((p.x-x-sw)*S,y*S);if(abs(q.x)<.9&&y<Ln){float id=floor(q.y);q.y=fract(q.y)-.5;q.x+=.10*(hash1(id+f*3.)-.5);float d=length(q*vec2(1.,1.08));float an=atan(q.y,q.x);
        float pet=.5+.5*cos(an*13.+id*2.+3.*sin(d*22.));float ruf=.55+.45*sin(d*34.-pet*2.4);vec3 m=mix(vec3(.86,.24,.012),vec3(1.,.56,.035),hash1(id*1.7+f*5.));
        float lit=clamp(.62+.55*dot(normalize(vec3(q,.42)),normalize(vec3(.45,-.5,.75))),0.,1.3);m*=(.28+.52*ruf*mix(.6,1.,pet))*lit*mix(.62,1.05,near);c=mix(c,m,smoothstep(.52+bl*.5,.50-bl,d));}}}
  // clay lamps along the bottom
  for(int i=0;i<6;i++){float f=float(i);vec2 o=vec2((f-2.5)*.56+.05*sin(f*4.),-.80-.05*sin(f*2.6));float s=.8+.35*hash1(f*3.3);vec2 q=(p-o)/s;float cup=max(length(q*vec2(1.,1.9))-.115,q.y-.005);c=mix(c,vec3(.17,.055,.024)*(1.+2.*smoothstep(-.06,.01,q.y)),smoothstep(.02,-.02,cup));
    float fk=.9+.1*sin(t*9.+f*5.)+.05*sin(t*23.+f);vec2 fl=(q-vec2(.05+.006*sin(t*5.+f*3.),.075));fl.x*=2.3+2.6*smoothstep(.0,.08,fl.y);float F=length(fl);c+=vec3(1.,.72,.34)*(2.6*smoothstep(.062,.02,F)*fk)+vec3(1.,.42,.12)*(.42*exp(-length(q-vec2(.05,.07))*7.5)*fk);}
  return c;}`

/** What a wet or polished thing at p sees along r: the screen, softer the rougher it is. */
const SEEN = `uniform sampler2D tFilm;vec3 screen(vec3 p,vec3 r,float s){if(r.z>-.02)return vec3(0.);float t=(-4.2-p.z)/r.z;if(t<0.)return vec3(0.);vec3 h=p+r*t;vec2 u=vec2(h.x/7.2,(h.y-3.35)/4.045);float e=.02+s*t*.35;vec2 k=smoothstep(.5+e,.5-e,abs(u));return textureLod(tFilm,clamp(u+.5,.01,.99),clamp(log2(1.+s*t*130.),0.,8.)).rgb*k.x*k.y;}`

export function clients(): Set3 {
  const w = world({
    photo: { env: 'drivein', plate: 'drivein', turn: -0.015, gain: 0.92 }, fog: ['#14161d', 0.007], env: 0.22, key: 0.8, keyColor: '#a9bcf0', from: [-6, 9, 5], area: 7, fov: 30, far: 260,
    fx: { ao: [0.6, 1.3], haze: 0.01, open: 0.2, hazeColor: '#8fa0c8', dof: 0.35, con: 1.06, sat: 0.95, exp: 1.12, shadows: '#e6ecfb', lights: '#fff4e4' },
  })
  const { scene, camera } = w
  const SW = 7.2, SH = SW / 1.78, SX = 0, SY = 3.35, SZ = -4.2
  const u = { uP: { value: 0 }, uT: { value: 0 }, uK: { value: 1 }, uG: { value: 0 } }
  // the film runs once a frame into its own picture; the screen, the ground and the cars all look at that
  const roll = new THREE.WebGLRenderTarget(low ? 512 : 1024, low ? 288 : 576, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 })
  const projector = new Pass(`uniform float uP,uT,uK,uG;${NOISE}${REEL}void main(){vec2 v=vUv,p=(v-.5)*vec2(3.56,2.);p.y+=uG;
    float e=uP*4.4-2.2,m=smoothstep(e+.25,e-.25,p.x+.12*p.y);vec3 a=m<.999?ride(p,uT):vec3(0.),b=m>.001?wed(p,uT):vec3(0.);vec3 c=mix(a,b,m)*uK;c*=1.-.09*dot(p,p);gl_FragColor=vec4(c,1.);}`, u)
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
  const reels = ['Sidereal', 'BrandNest']
  let now = 0
  const sign = canvasTex(1400, 210, (c) => {
    c.fillStyle = '#f4ead2'; c.fillRect(0, 0, 1400, 210); c.fillStyle = '#d9ccae'; for (const y of [58, 152]) c.fillRect(0, y, 1400, 3)
    c.fillStyle = '#14161a'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `400 118px "BBH Hegarty", sans-serif`; c.fillText(reels[now], 700, 110)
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

  const said = ['Now showing: a motorcycle ride through a night city.', 'Now showing: marigolds, lamps and a wedding hall.']
  let to = 0, slip = 0
  const btns = () => document.querySelectorAll<HTMLElement>('[data-act=reel]')
  on('reel', (b: HTMLElement) => {
    const n = +b.dataset.n!
    if (n === to) return
    to = n; slip = 1; now = n; sign.redraw(); say('reel-status', said[n])
    btns().forEach((x) => { const v = +x.dataset.n! === n; x.setAttribute('aria-pressed', String(v)); x.classList.toggle('quiet', !v) })
  })
  say('reel-status', said[0])
  const cA = new THREE.Color('#8fa6d8'), cB = new THREE.Color('#ff9a52'), c = new THREE.Color()
  return {
    scene, camera,
    pre(r) { projector.render(r, roll) },
    update(f) {
      w.u.uT.value = f.t
      // scrolling winds the film on; standing still, it runs slowly by itself
      u.uT.value = f.calm ? 4 : f.t * 0.45 + (f.enter + f.hold * 2 + f.leave) * 5
      u.uP.value += Math.sign(to - u.uP.value) * Math.min(Math.abs(to - u.uP.value), (f.dt || 0) / (f.calm ? 0.01 : 1.1))
      slip = damp(slip, 0, 5, f.dt); u.uG.value = f.calm ? 0 : slip * 0.03 * Math.sin(f.t * 40)
      const fl = f.calm ? 1 : 0.95 + 0.05 * Math.sin(f.t * 23) * Math.sin(f.t * 7.3)
      u.uK.value = fl
      c.copy(cA).lerp(cB, u.uP.value); bounce.color.copy(c); bounce.intensity = 40 * fl; beamM.uniforms.uC.value.copy(c).multiplyScalar(fl)
      frameCam(camera, f.aspect, 1, 1.12, 0.16)
      dolly(camera, f, [[-1, [1.5, 6.5, 17], [0, 3.2, -4]], [0, [-1.5, 1.75, 13.2], [0.15, 2.55, -4]], [1, [0.6, 1.95, 11.9], [0.1, 2.65, -4]], [2, [0.1, 3.3, 3.2], [0, 3.35, -4.2]]], 0.5)
    },
  }
}
