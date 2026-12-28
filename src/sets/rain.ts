import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { NOISE } from '../gl/glsl'
import { image } from '../gl/media'
import { box, canvasTex, cyl, damp, dolly, frameCam, low, mat, mesh, model, motes, patch, pbr, V, world, type Set3 } from '../gl/kit'
import { bell, setRain } from '../ui/sound'

/** The street outside: a photograph of a wet city evening, far out of focus, with its lamps as discs the lens would make. */
const CITY = `
vec3 lights(vec2 p,float n,float R,float seed,float lo,float hi){vec3 c=vec3(0.);vec2 g=p*n;vec2 b=floor(g);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 k=b+vec2(float(i),float(j));float h=hash2(k+seed);float y=(k.y+.5)/n;if(h<.58||y<lo||y>hi)continue;vec2 o=k+.5+(vec2(hash2(k+seed+3.),hash2(k+seed+7.))-.5)*.8;float r=R*(.45+.7*hash2(k+seed+5.));vec2 q=(g-o)/r;
    float a=atan(q.y,q.x);float d=length(q)*(1.+.02*cos(a*7.));float s=smoothstep(1.,.86,d)*(.62+.38*smoothstep(.4,.95,d))*(.92+.16*fbm(q*3.+h*9.));float t=hash2(k+seed+11.);
    vec3 col=t<.55?vec3(1.,.60,.27):t<.72?vec3(1.,.27,.15):t<.80?vec3(.35,.80,.72):t<.94?vec3(.98,.90,.76):vec3(.45,.62,1.);c+=col*s*(.2+.8*pow(hash2(k+seed+13.),2.))*(.92+.08*sin(uT*.7+h*50.));}return c;}
vec3 back(vec2 p,float l){vec3 c=textureLod(tCity,vec2(.56+p.x*.10,.27+p.y*.10),l).rgb;return mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*vec3(1.05,1.02,.86);}
vec3 city(vec2 p){vec3 c=back(p,4.6)*.62+.38*back(p,6.)*.7;c=pow(c*1.5,vec3(1.7))*vec3(.62,.74,.80)*.85;
  c+=lights(p,1.55,.34,1.,-1.1,1.2)*.75;c+=lights(p+vec2(.3,.1),2.6,.34,21.,-1.,.7)*.6;vec2 m=p;m.x+=uT*.035;c+=lights(m,3.4,.30,47.,-.95,-.45)*.7;return c;}`

export function rain(): Set3 {
  const w = world({
    // inside at night: a lamp behind you, the window ahead
    photo: { env: 'study', turn: 0.3 }, show: false, env: 0.32, key: 3, keyColor: '#ffc58e', from: [-4, 5, 6], area: 4.5, soft: 6, fov: 30,
    fx: { ao: [0.4, 1.35], haze: 0.012, open: 0, hazeColor: '#c0b0a0', dof: 0.6, con: 1.08, sat: 0.94, shadows: '#e2edf4', lights: '#fff3e2' },
  })
  const { scene, camera } = w
  const FW = low ? 400 : 800, FH = low ? 162 : 324, GW = 13, GH = 5.25
  // breath on the glass: a finger wipes it, time brings it back
  const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH
  const cx = cv.getContext('2d')!
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, FW, FH)
  const fog = new THREE.CanvasTexture(cv)
  const u = { uT: w.u.uT, tCity: { value: image('sky-city') }, tF: { value: fog }, uWet: { value: 1 }, uAsp: { value: GW / GH } }
  const glass = mesh(new THREE.PlaneGeometry(GW, GH), new THREE.ShaderMaterial({
    uniforms: u, vertexShader: 'varying vec2 v;varying vec3 vP;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying vec3 vP;uniform sampler2D tF;uniform sampler2D tCity;uniform float uT,uWet,uAsp;${NOISE}${CITY}
// one sheet of running drops: x,y bend the light, z says how clean the track is
vec3 run(vec2 q,float t,float s){vec2 a=vec2(5.,1.)*s;q.y+=t*.0;vec2 g=q*a;float c0=floor(g.x);g.y+=hash1(c0*1.7+s)*7.+t*(.10+.10*hash1(c0*3.1+s));vec2 id=vec2(c0,floor(g.y)),f=vec2(fract(g.x)-.5,fract(g.y));float h=hash2(id+s*13.);if(h>.55*uWet)return vec3(0.);
  float x=(hash2(id+2.)-.5)*.55;x+=sin(f.y*11.+h*20.)*.055*(1.-f.y);float ph=fract(t*.11+h*9.);float y=mix(.85,.13,smoothstep(0.,.82,ph)-.02*sin(ph*60.));
  vec2 d=(f-vec2(x,y))/a*s;float R=.030+.022*h*2.;float r=length(d*vec2(1.,.78));float drop=smoothstep(R,R*.55,r)*smoothstep(1.,.93,ph)*smoothstep(0.,.05,ph);
  float tr=smoothstep(.026,.0,abs(d.x))*step(y,f.y)*smoothstep(1.,y,f.y);vec2 b=d;float by=fract(f.y*9.)-.5;vec2 bd=vec2(d.x,by/9./a.y*s);float bead=smoothstep(.0125,.004,length(bd))*step(y+.04,f.y)*smoothstep(1.,.3,f.y);
  return vec3(-d/R*drop*.9-bd/.0125*bead*.55,max(drop,tr*.85));}
vec3 still(vec2 q,float n,float t){vec2 g=q*n;vec2 id=floor(g);vec2 f=fract(g)-.5;float h=hash2(id);vec2 o=(vec2(hash2(id+1.),hash2(id+2.))-.5)*.6;float life=fract(t*.045+h*7.);float R=(.10+.20*h*h)*smoothstep(0.,.1,life)*smoothstep(1.,.75,life);vec2 d=(f-o)*vec2(1.,.92);float r=length(d);float k=smoothstep(R,R*.72,r)*step(.42,h)*step(.01,R);return vec3(-d/max(R,.01)*k*.75,k);}
void main(){vec2 q=(v-.5)*vec2(uAsp,1.)*3.;float t=uT;
  vec3 a=run(q,t,1.)+run(q*1.35+vec2(3.7,1.),t*1.1,1.6)*.8;vec3 b=still(q,5.,t)+still(q*1.7+4.,5.6,t*1.3)*.75;vec2 n=a.xy+b.xy;float clr=clamp(a.z+b.z,0.,1.);
  float F=texture2D(tF,v).r;float m=F*(1.-clr);vec3 V=normalize(vP-cameraPosition);vec2 p=vP.xy*.36+V.xy/-V.z*1.6;
  vec3 sharp=city(p-n*.55);vec3 c=sharp;
  vec3 soft=back(p,6.5)*vec3(.55,.68,.74)*.20+vec3(.012,.018,.021)+vec3(.14,.080,.040)*exp(-pow((p.y+.25)*1.1,2.))*(.6+.6*fbm(p*.7+3.));soft+=vec3(.026,.030,.033)*(.7+.4*fbm(q*2.)+.25*fbm(q*22.));
  c=mix(c,soft,m*.94);float e=length(n);c+=vec3(.75,.85,.9)*pow(max(dot(normalize(vec3(-n*1.4,1.)),normalize(vec3(-.45,.75,.62))),0.),26.)*smoothstep(.12,.5,e)*.6;c*=1.-.22*smoothstep(.55,1.,e);
  float ed=texture2D(tF,v+vec2(0.,.006)).r-F;c+=vec3(.10,.12,.12)*clamp(ed,0.,1.)*1.3;gl_FragColor=vec4(c,1.);}`,
  }), 1.2, 1.72, 0, false)
  scene.add(glass)

  // frame, sill, wall
  const wood = pbr('walnut', { scale: 0.5, turn: true, tint: '#5e4a3d', rough: 0.85, phys: { clearcoat: 0.3, clearcoatRoughness: 0.3 } }), wall = pbr('plaster', { scale: 0.4, grey: 0.7, tint: '#5a5048', bump: 0.8 })
  for (const x of [-GW / 2, -0.25, GW / 2]) scene.add(mesh(new RoundedBoxGeometry(x === -0.25 ? 0.13 : 0.22, GH, 0.16, 3, 0.02), wood, 1.2 + x, 1.72, 0.05))
  scene.add(mesh(box(8, 9, 0.1), wall, 11.8, 1.5, 0), mesh(box(8, 9, 0.1), wall, -9.4, 1.5, 0))
  for (const y of [-0.92, 4.36]) scene.add(mesh(new RoundedBoxGeometry(GW + 0.3, 0.2, 0.18, 3, 0.02), wood, 1.2, y, 0.05))
  const oak = pbr('oak', { scale: 0.42, tint: '#b88f6c', bump: 0.9, rough: 0.75, phys: { clearcoat: 0.45, clearcoatRoughness: 0.25 } })
  scene.add(mesh(new RoundedBoxGeometry(26, 0.14, 1.9, 4, 0.04), oak, 0, -0.87, 0.85), mesh(box(26, 3, 0.1), wall, 0, -2.4, 1.6))
  const Y = -0.8

  // a one-minute timer: the coloured part is the time left
  const tm = new THREE.Group(); tm.position.set(-1.05, Y, 0.95); tm.rotation.y = 0.24; scene.add(tm)
  const shell = mat('#d3ccbd', 0.45, { clearcoat: 0.35, wear: 1 }), dark = mat('#1a1b1d', 0.5), hands = { v: 1 }
  tm.add(mesh(new RoundedBoxGeometry(1.5, 1.5, 0.42, 8, 0.2), shell, 0, 0.77, 0), mesh(new THREE.TorusGeometry(0.62, 0.022, 14, 90), mat('#b9b3a5', 0.28, { metalness: 0.9, wear: 1 }), 0, 0.77, 0.212))
  const dial = canvasTex(640, 640, (c, s) => {
    const m = s / 2; c.fillStyle = '#ece6d8'; c.fillRect(0, 0, s, s); c.fillStyle = '#b8432a'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, s * 0.37, -Math.PI / 2 - hands.v * Math.PI * 2, -Math.PI / 2); c.closePath(); if (hands.v > 0.002) c.fill()
    c.strokeStyle = '#22252a'; c.lineCap = 'round'; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, b = i % 5 === 0; c.lineWidth = b ? 9 : 4; c.beginPath(); c.moveTo(m + Math.cos(a) * s * (b ? 0.42 : 0.44), m + Math.sin(a) * s * (b ? 0.42 : 0.44)); c.lineTo(m + Math.cos(a) * s * 0.465, m + Math.sin(a) * s * 0.465); c.stroke() }
  })
  const face = mat('#fff', 0.5, { map: dial, emissive: '#fff', emissiveMap: dial, emissiveIntensity: 0.04, clearcoat: 1, clearcoatRoughness: 0.04 })
  tm.add(mesh(new THREE.CircleGeometry(0.605, 72), face, 0, 0.77, 0.214, false))
  const hand = mesh(new RoundedBoxGeometry(0.05, 0.3, 0.03, 3, 0.014), dark, 0, 0.77, 0.235); hand.geometry.translate(0, 0.1, 0); tm.add(hand, mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.07, 32).rotateX(Math.PI / 2), dark, 0, 0.77, 0.245))
  // tea
  const cup = new THREE.Group(); cup.position.set(0.42, Y, 1.05); scene.add(cup)
  const clay = patch(mat('#3f565e', 0.3, { clearcoat: 0.8, clearcoatRoughness: 0.12, wear: 0.6 }), { fColor: 'float sp=fbm(vO.xy*5.+vO.z*5.);diffuseColor.rgb*=.8+.35*sp;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.22,.13),smoothstep(.385,.415,vO.y+.01*sp)*.8);' })
  cup.add(mesh(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.24, 0.08], [0.27, 0.42], [0.25, 0.42], [0.225, 0.1], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 60), clay), mesh(cyl(0.25, 0.004, 48), mat('#5a2609', 0.05, { clearcoat: 1 }), 0, 0.35, 0), mesh(new THREE.TorusGeometry(0.11, 0.028, 14, 32, 3.6).rotateZ(-1.8).translate(0.3, 0.23, 0), clay))
  const steam = mesh(new THREE.PlaneGeometry(0.7, 1.3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: w.u.uT }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float uT;${NOISE}void main(){vec2 p=v;p.x+=.16*snoise(vec2(p.y*1.6-uT*.22,1.))*p.y;float n=fbm(vec2(p.x*3.4,p.y*1.5-uT*.3));float a=smoothstep(.33,.0,abs(p.x-.5))*smoothstep(0.,.12,v.y)*smoothstep(1.,.25,v.y)*smoothstep(-.1,.7,n);gl_FragColor=vec4(vec3(.85,.88,.88),a*.26);}` }), 0.42, Y + 0.98, 1.05, false); scene.add(steam)
  const books = model('books', {}); books.scale.setScalar(1.9); books.position.set(-2.75, Y, 0.85); books.rotation.y = 0.2; scene.add(books)
  motes(w, { n: 70, at: [-0.4, 0.6, 1.6], size: [6, 3, 3], r: 0.005, k: 0.35, color: '#ffdcb4' })

  let left = 0, last: { x: number; y: number } | null = null, tick = 0, dirty = true, shown = -1, quiet = 0
  const hint = () => say('rain-status', '')
  const wipe = (x: number, y: number) => {
    cx.globalCompositeOperation = 'multiply'; cx.lineCap = 'round'; cx.lineJoin = 'round'
    for (const [k, a] of [[1, 0.55], [0.72, 0.4], [0.45, 0.2]]) { cx.strokeStyle = `rgb(${a * 255} ${a * 255} ${a * 255})`; cx.lineWidth = FW * 0.045 * k; cx.beginPath(); cx.moveTo(last ? last.x : x - 0.1, last ? last.y : y); cx.lineTo(x, y); cx.stroke() }
    cx.globalCompositeOperation = 'source-over'; dirty = true
  }
  // the first visitor finds a stroke already there
  last = { x: FW * 0.2, y: FH * 0.36 }; wipe(FW * 0.27, FH * 0.29); last = { x: FW * 0.27, y: FH * 0.29 }; wipe(FW * 0.36, FH * 0.35); last = null
  const mb = document.querySelector<HTMLElement>('[data-act=minute]')!
  on('minute', () => { if (left > 0) { left = 0; mb.textContent = 'Start a minute'; hint() } else { left = 60; mb.textContent = 'Stop'; say('rain-status', 'One minute. Nothing to do.') } })
  const rb = document.querySelector<HTMLElement>('[data-act=rain]')!
  let raining = false
  const hear = (v: boolean) => { if (v === raining) return; raining = v; setRain(v); rb.setAttribute('aria-pressed', String(v)); rb.textContent = v ? 'Stop the rain' : 'Hear the rain' }
  on('rain', () => hear(!raining)); on('chapter', (i) => { if (i !== 9) hear(false) })
  const P = V()
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 20 : f.t
      if (left > 0) { left -= f.dt; if (left <= 0) { left = 0; bell(); mb.textContent = 'Another minute'; say('rain-status', 'That was a minute.') } }
      quiet = damp(quiet, left > 0 ? 1 : 0, 0.8, f.dt)
      hands.v = damp(hands.v, left > 0 ? left / 60 : 1, left > 0 ? 6 : 3, f.dt || 1)
      const s = Math.round(hands.v * 480); if (s !== shown) { shown = s; dial.redraw() }
      hand.rotation.z = hands.v * Math.PI * 2
      // while a minute runs the rain eases
      u.uWet.value = 1 - quiet * 0.55
      if (f.active) { const h = f.ray.intersectObject(glass)[0]; if (h?.uv) { const x = h.uv.x * FW, y = (1 - h.uv.y) * FH; P.copy(h.point); if (!last || Math.hypot(x - last.x, y - last.y) > 2) { if (last && Math.hypot(x - last.x, y - last.y) < FW * 0.35) wipe(x, y); last = { x, y } } } else last = null } else last = null
      tick += f.dt
      if (tick > 0.12) { tick = 0; cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgb(2 2 2)'; cx.fillRect(0, 0, FW, FH); cx.globalCompositeOperation = 'source-over'; dirty = true }
      if (dirty) { fog.needsUpdate = true; dirty = false }
      frameCam(camera, f.aspect, -1, 1.35, 0.16)
      dolly(camera, f, [[-1, [0.8, 1.0, 11], [-0.4, 0.6, 0]], [0, [-0.6, 0.75, 8.2], [-0.45, 0.62, 0]], [1, [-0.25, 0.85, 7.6], [-0.42, 0.68, 0]], [2, [-0.8, 1.5, 3.2], [-0.8, 1.6, 0]]], 0.3)
      steam.lookAt(camera.position.x, steam.position.y, camera.position.z)
    },
  }
}
