import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { on, say } from '../bus'
import { car } from '../gl/car'
import { image } from '../gl/media'
import { clamp, damp, dolly, frameCam, glow, low, mesh, motes, patch, pbr, V, world, type Set3 } from '../gl/kit'

/** What the car's paint sees: two rows of sodium lamps over dark tiles. */
const SKY = `vec3 sky(vec3 d){vec3 c=mix(vec3(.05,.04,.035),vec3(.12,.075,.04),smoothstep(-.3,.8,d.y));
  if(d.y>.05){vec2 q=d.xz/d.y;float s=smoothstep(.16,.06,abs(abs(q.x)-.62))*smoothstep(.36,.3,abs(fract(q.y*.55+uT)-.5));c+=vec3(1.,.52,.16)*9.*s*smoothstep(.05,.3,d.y);}return c;}`

const GAP = 6
const BEND = `float _z=min((modelMatrix*vec4(position,1.)).z-2.,0.);transformed.x+=uBend*_z*_z;`

/** Two rows of lamps, 3.96 up and 3.15 out. A mirror at `p` looking along `r` sees them here, softer the rougher it is. */
const LAMPS = `vec3 lamps(vec3 p,vec3 r,float s){if(r.y<.02)return vec3(0.);float t=(3.96-p.y)/r.y;vec3 h=p+r*t;float bz=min(h.z-2.,0.);h.x-=uBend*bz*bz;float w=.16+s*t;
  float d=abs(mod(h.z+uS+${GAP / 2}.,${GAP}.)-${GAP / 2}.);float a=exp(-pow(max(abs(abs(h.x)-3.15)-.1,0.)/w,2.)),b=exp(-pow(max(d-.8,0.)/(w*1.6),2.));return vec3(1.,.47,.13)*a*b/(1.+s*t*7.)*exp(-t*.018);}`

export function nav(): Set3 {
  const uS = { value: 0 }, uBend = { value: 0.0016 }
  const w = world({
    sky: SKY, show: false, fog: ['#2b1a10', 0.013], env: 0.55, key: 0.9, keyColor: '#ffb067', from: [2, 9, 3], area: 5, soft: 3, fov: 34, far: 240,
    fx: { ao: [0.55, 1.25], haze: 0.02, open: 0, hazeColor: '#ff9c4d', dof: 0.45, con: 1.1, sat: 0.92, shadows: '#e4edf6', lights: '#fff2dc', move: V(0, 0, 0), still: new THREE.Box3(V(0.8, -0.1, -2.4), V(3.1, 1.8, 2.4)) },
  })
  const { scene, camera } = w
  const U = { uS, uBend }, uCar = { value: new THREE.Vector4(1.92, 0, 0, 0) }
  // the tube: tiled sides, dark crown
  const s = new THREE.Shape(), R = 5.2
  s.moveTo(-R, 0)
  const ring: THREE.Vector2[] = []
  for (let i = 0; i <= 48; i++) { const a = Math.PI - (Math.PI * i) / 48; ring.push(new THREE.Vector2(Math.cos(a) * R, 0.6 + Math.sin(a) * R * 0.86)) }
  const pts = [new THREE.Vector2(-R, -0.1), ...ring, new THREE.Vector2(R, -0.1)], L = 170, SEG = 170
  const g = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = []
  for (let j = 0; j <= SEG; j++) for (const p of pts) pos.push(p.x, p.y, 14 - (j / SEG) * L)
  const C = pts.length
  for (let j = 0; j < SEG; j++) for (let i = 0; i < C - 1; i++) { const a = j * C + i, b = a + 1, c = a + C, d = c + 1; idx.push(a, b, c, b, d, c) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // glazed tiles to shoulder height, cast concrete above, both filmed with road dirt that runs down in streaks
  const U2 = { ...U, tTd: { value: image('tiles-d') }, tTn: { value: image('tiles-n', { srgb: false }) } }
  const tube = mesh(g, patch(pbr('concrete', { at: 'vec3(vO.x,vO.y,vW.z+uS)', uniforms: U2, scale: 0.36, grey: 0.6, tint: '#8f8a84', bump: 1.3, phys: { side: THREE.DoubleSide } }), {
    vHead: 'uniform float uBend;', vMain: BEND, fHead: `uniform float uS,uBend;uniform sampler2D tTd,tTn;float side,wet;vec3 tN;${LAMPS}`,
    fColor: `float zz=vW.z+uS;side=smoothstep(2.62,2.6,vO.y);vec2 tq=vec2(zz,vO.y)*.42;tN=texture2D(tTn,tq).rgb;vec3 tile=texture2D(tTd,tq).rgb;tile=mix(vec3(dot(tile,vec3(.33))),tile,.35)*vec3(.92,.90,.84);
      float drip=smoothstep(-.1,.9,snoise(vec2(zz*3.1,vO.y*.22))+.35*snoise(vec2(zz*11.,vO.y*.4)))*smoothstep(.2,2.6,vO.y);float soot=smoothstep(1.3,-.1,vO.y+.25*fbm(vec2(zz*.7,vO.y)));
      tile=mix(tile,tile*vec3(.50,.15,.09),step(abs(vO.y-1.05),.2)*.85);tile*=(1.-.42*drip)*(1.-.62*soot);
      vec3 con=diffuseColor.rgb*(1.-.55*smoothstep(.03,.0,abs(fract(zz/6.)-.5)))*(.62+.38*smoothstep(4.9,3.,vO.y))*(1.-.35*smoothstep(.2,.8,snoise(vec2(zz*1.6,atan(vO.x,vO.y)*2.))));
      diffuseColor.rgb=mix(con,tile,side);float ledge=smoothstep(.05,.03,abs(vO.y-2.64));diffuseColor.rgb*=1.-.7*ledge;wet=drip;`,
    fRough: 'roughnessFactor=mix(roughnessFactor,clamp(tN.b*.55+.12+.35*wet,.08,1.),side);',
    fNormal: 'if(side>.5){vec2 q=tN.xy*2.-1.;vec3 v=normalize(-vViewPosition);normal=normalize(faceDirection*normalize(vNormal)+mat3(viewMatrix)*vec3(0.,q.y,q.x)*.9);}',
    fEmit: `{float _d=mod(vW.z+uS+${GAP / 2}.,${GAP}.)-${GAP / 2}.;float up=length(vec2(abs(vO.x)-3.15,vO.y-4.));totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.50,.17)*(3.1/(1.+up*up*1.1+_d*_d*.45)+.05);
      vec3 V=normalize(cameraPosition-vW),nn=inverseTransformDirection(normal,viewMatrix);if(dot(nn,V)<0.)nn=-nn;float F=.05+.95*pow(1.-max(dot(V,nn),0.),5.);totalEmissiveRadiance+=lamps(vW,reflect(-V,nn),roughnessFactor*.6)*F*9.*side;}`,
  }))
  tube.castShadow = tube.receiveShadow = false
  // the road: worn where tyres run, with a skin of damp that mirrors the lamps
  const road = mesh(new THREE.PlaneGeometry(10.4, L, 1, 120).rotateX(-Math.PI / 2).translate(0, 0, 14 - L / 2), patch(pbr('road', { at: 'vec3(vO.x,vO.y,vW.z+uS)', uniforms: { ...U, uCar }, scale: 0.3, grey: 0.8, tint: '#8a8580', bump: 1.2 }), {
    vHead: 'uniform float uBend;', vMain: BEND, fHead: `uniform float uS,uBend;uniform vec4 uCar;float damp;${LAMPS}`,
    fColor: `float zz=vW.z+uS;float n=fbm(vec2(vO.x*.9,zz*.32));float track=exp(-pow((abs(abs(vO.x)-1.9)-.75)/.3,2.));
      float px=fwidth(vO.x);float m=smoothstep(.06+px,.06-px,abs(vO.x))*smoothstep(.26,.24,abs(fract(zz/6.)-.5));m=max(m,smoothstep(.06+px,.06-px,abs(abs(vO.x)-3.85)));m*=.55+.45*smoothstep(.25,.6,sC.g*2.4+.2*n);
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.25*track),vec3(.60,.58,.53),m);damp=clamp(.55+.6*n+.3*track,0.,1.);float kerb=smoothstep(4.25,4.3,abs(vO.x));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.19,.18)*(.6+sC.g*2.),kerb);damp*=1.-kerb;
      diffuseColor.rgb*=1.-.35*damp;`,
    fRough: 'roughnessFactor=mix(roughnessFactor,.34,damp*.8);',
    fEmit: `{float _d=mod(vW.z+uS+${GAP / 2}.,${GAP}.)-${GAP / 2}.;float r2=pow(abs(vO.x)-2.6,2.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.50,.17)*(1.9/(1.+r2*.25+_d*_d*.16)+.05);
      vec3 V=normalize(cameraPosition-vW),nn=inverseTransformDirection(normal,viewMatrix);nn=normalize(mix(nn,vec3(0.,1.,0.),.55));float F=.04+.96*pow(1.-max(dot(V,nn),0.),5.);totalEmissiveRadiance+=lamps(vW,reflect(-V,nn),.05+.16*(1.-damp))*F*7.*(.25+.75*damp);
      // the car's own lamps
      vec2 c=vec2(abs(vW.x-uCar.x)-.62,vW.z-uCar.y-2.1);float back=smoothstep(-.1,.35,c.y);totalEmissiveRadiance+=vec3(1.,.05,.02)*back*(diffuseColor.rgb*2.4/(1.+dot(c,c)*1.6)+.10*damp*exp(-c.x*c.x*7.)*exp(-max(c.y,0.)*.75));
      vec2 h=vec2(abs(vW.x-uCar.x)-.5,-vW.z+uCar.y-2.2);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.8)*smoothstep(0.,2.5,h.y)*exp(-pow(h.x/(.5+h.y*.14),2.))*7./(1.+h.y*h.y*.02);}`,
  }))
  road.castShadow = false
  // lamps
  const n = 28, lg = new RoundedBoxGeometry(0.26, 0.08, 1.7, 3, 0.03), lamp = new THREE.InstancedMesh(lg, patch(glow('#ff9a3c', 7), { uniforms: U }), n * 2)
  const M = new THREE.Matrix4(), q = new THREE.Quaternion()
  lamp.frustumCulled = false
  scene.add(tube, road, lamp)
  const points = low ? [] : [0, 1].map(() => { const l = new THREE.PointLight('#ff9a45', 40, 12, 1.8); scene.add(l); return l })

  const vehicle = car({ paint: '#c9c8c3', metal: 0.35, plate: '#e8e6dc', tail: 1, head: 1, seen: `uniform float uS,uBend;${LAMPS}vec3 seen(vec3 p,vec3 r){return lamps(p,r,.02)*14.;}`, uniforms: U }), real = vehicle.g
  const lane = 1.92
  scene.add(real)
  // the bare-sensor guess: an outline of the same car
  const ghostM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uA: { value: 0.0 } },
    vertexShader: 'varying vec3 vN,vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 vN,vV;uniform float uA;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.5,.16,.08)*(.35+1.6*f*f),uA*(.05+.8*f*f*f));}',
  })
  const ghost = new THREE.Group(); ghost.add(new THREE.Mesh(vehicle.body.geometry, ghostM))
  ghost.traverse((o) => { o.castShadow = o.receiveShadow = false })
  scene.add(ghost)
  // two trails on the road
  const trail = (col: string, k: number) => {
    const N = 60, tg = new THREE.PlaneGeometry(0.16, 1, 1, N).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(col).multiplyScalar(k) } }, vertexShader: 'varying float vA;void main(){vA=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vA;uniform vec3 c;void main(){gl_FragColor=vec4(c,smoothstep(0.,.6,vA)*.9);}' })
    const o = new THREE.Mesh(tg, m); o.frustumCulled = false; scene.add(o)
    const hist: number[] = Array(N + 1).fill(lane)
    return (x: number, dist: number, z0: number) => {
      const a = tg.attributes.position, step = 0.16
      hist.push()
      for (let d = dist; d > 0; d -= step) { hist.unshift(x); hist.pop() }
      for (let i = 0; i <= N; i++) { const X = hist[i], z = z0 + i * 0.16; a.setXYZ(i * 2, X - 0.035, 0.014, z); a.setXYZ(i * 2 + 1, X + 0.035, 0.014, z) }
      a.needsUpdate = true
    }
  }
  const white = trail('#fff1d8', 0.9), redT = trail('#ff3a20', 1.1)
  const pin = mesh(new THREE.TorusGeometry(1, 0.012, 8, 120).rotateX(-Math.PI / 2), glow('#fff1d8', 1.5), lane, 0.03, 0, false); pin.scale.set(1.25, 1, 2.45)
  scene.add(pin)

  motes(w, { n: 90, at: [1, 1.8, 1], size: [7, 3.4, 12], r: 0.006, color: '#ffb066', k: 0.45, speed: 3 })

  let correct = true, age = 0, gx = 0, px = lane, was = ''
  const tell = (s: string) => { if (s !== was) say('nav-status', (was = s)) }
  on('drift', (b: HTMLElement) => { correct = !correct; age = Math.max(age, 0.8); b.setAttribute('aria-pressed', String(correct)); b.textContent = correct ? 'Turn correction off' : 'Turn correction on' })
  const bend = (z: number) => uBend.value * Math.min(z - 2, 0) ** 2
  return {
    scene, camera,
    update(f) {
      w.u.uT.value = f.calm ? 0 : f.t
      const v = f.calm ? 0 : 15, dz = v * f.dt
      uS.value = (uS.value - dz) % 1200
      const off = ((-uS.value % GAP) + GAP) % GAP
      for (let i = 0; i < n; i++) {
        const z = 12 + off - i * GAP
        for (const e of [0, 1]) { const x = (e ? 1 : -1) * 3.15; q.setFromEuler(new THREE.Euler(0, 0, (e ? 1 : -1) * 0.62)); lamp.setMatrixAt(i * 2 + e, M.compose(V(x + bend(z), 3.96, z), q, V(1, 1, 1))) }
      }
      lamp.instanceMatrix.needsUpdate = true
      points.forEach((l, i) => l.position.set(1.9, 3.5, off - 3 + (i - 0.5) * GAP))
      frameCam(camera, f.aspect, 1, 1.2, 0.14)
      dolly(camera, f, [[-1, [0.4, 1.6, 13], [1.2, 1.4, -10]], [0, [0.55, 2.15, 8.6], [1.95, 1.1, -3]], [1, [1.7, 2.5, 8.2], [1.9, 1.0, -4]], [2, [0.2, 1.7, -3], [-0.6, 1.7, -40]]], 0.3)
      camera.userData.aim = camera.position.distanceTo(real.position) - 1.6
      // drift grows with the square of time: that is what integrating a biased sensor twice does
      age += f.calm ? 0 : f.dt
      const T = 9
      if (age > T) age = 0
      const k = clamp(age / (T - 1.6), 0, 1), show = clamp(age * 1.4, 0, 1) * clamp((T - age) * 1.4, 0, 1)
      gx = f.calm ? -1.6 : -3.4 * k * k
      const sway = Math.sin(f.t * 0.5) * 0.05
      real.position.set(lane + sway, 0, 0); real.rotation.set(0, Math.cos(f.t * 0.5) * 0.006, Math.sin(f.t * 0.9) * 0.004)
      ghost.position.set(lane + sway + gx, 0.002, -0.2 - k * 1.2); ghost.rotation.y = k * 0.16
      ghostM.uniforms.uA.value = f.calm ? 0.9 : show * clamp(k * 8, 0, 1)
      px = damp(px, correct ? lane + sway : ghost.position.x, correct ? 5 : 9, f.dt)
      pin.position.set(px, 0.03, correct ? 0 : ghost.position.z)
      white(correct ? real.position.x : px, dz, 2.3)
      redT(ghost.position.x, dz, 2.3)
      uCar.value.set(real.position.x, 0, 0, 0); w.fx.move!.z = v
      vehicle.wheels.forEach((o) => { o.children[1].rotation.x += (o.rotation.y ? 1 : -1) * dz / 0.318 })
      tell(correct ? 'Corrected: in its lane. In the project’s own test on a recorded drive, 1.5 km without GPS ended 1.5% off.' : k > 0.75 ? 'Uncorrected: the map says you’ve left the tunnel.' : 'Uncorrected: small errors are adding up.')
    },
  }
}
