import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { emit, on, say } from '../bus'
import { base, calm, damp, frameCam, low, mat, mesh, patch, rng, smooth, type Set3 } from '../gl/kit'

const W = 5.4, D = 2.7, H = 2.3

export function agro(): Set3 {
  const b = base({ fov: 27, floor: 0, shadow: 0.34, area: 5.5, key: 3, from: [-4.5, 8, 5] })
  const u = { uWet: { value: 0.55 }, uT: { value: 0 }, uDry: { value: 0 }, uWind: { value: new THREE.Vector2(9, 0) } }

  // a block cut out of the field
  const soil = patch(mat('#6d4630', 0.95), {
    uniforms: u,
    vMain: `vec3 np=position*2.3;transformed+=vec3(snoise(np.yz+3.),snoise(np.xz*.8)*.55,snoise(np.xy+np.z))*.034+vec3(snoise(np.zy*2.7),0.,snoise(np.xy*2.9))*.02;`,
    fHead: 'uniform float uWet,uT;float wetK;float stoneK;',
    fColor: `
      float dp=clamp((${H.toFixed(2)}-vW.y)/${H.toFixed(2)},0.,1.);
      vec2 sf=abs(vO.z)>${(D / 2 - 0.03).toFixed(3)}?vO.xy:(abs(vO.x)>${(W / 2 - 0.03).toFixed(3)}?vO.zy+9.:vO.xz+3.);
      float wv=snoise(vec2(sf.x*.5,1.))*.06+snoise(vec2(sf.x*1.7,4.))*.025;
      vec3 topc=vec3(.105,.052,.026),mid=vec3(.26,.125,.052),deep=vec3(.42,.235,.105),clay=vec3(.34,.2,.13);
      vec3 col=mix(topc,mid,smoothstep(.2,.3,dp+wv));col=mix(col,deep,smoothstep(.5,.62,dp+wv*1.4));col=mix(col,clay,smoothstep(.82,.88,dp-wv));
      col*=.78+.34*fbm(sf*3.1)+.22*snoise(sf*13.)+.16*snoise(sf*31.);
      vec2 cid=floor(sf*3.4);vec2 off=vec2(hash1(cid.x+cid.y*17.),hash1(cid.x*3.+cid.y*41.));
      float rad=(.1+.2*hash1(cid.x*7.+cid.y*5.))*step(.62,hash1(cid.x*13.+cid.y*29.))*smoothstep(.25,.6,dp);
      stoneK=1.-smoothstep(rad-.03,rad,length((fract(sf*3.4)-.25-.5*off)*vec2(1.,1.5)));stoneK*=step(.02,rad);
      col=mix(col,vec3(.5,.43,.36)*(.7+.4*hash1(cid.x+cid.y*3.)+.15*snoise(sf*22.)),stoneK);
      float front=uWet*1.08+.05*snoise(vec2(sf.x*1.6,uT*.08))+.028*snoise(vec2(sf.x*5.,uT*.12+3.));
      wetK=1.-smoothstep(front-.05,front+.02,dp);
      float rim=smoothstep(front-.09,front-.01,dp)*wetK;
      col=mix(col,col*vec3(.3,.34,.42),wetK*.9);col=mix(col,col*.45,rim);
      diffuseColor.rgb=max(col,0.);`,
    fRough: 'roughnessFactor=mix(roughnessFactor,.2,wetK*.85);roughnessFactor=mix(roughnessFactor,.45,stoneK*.6);',
  })
  const block = mesh(new THREE.BoxGeometry(W, H, D, 90, 40, 45), soil, 0, H / 2, 0)
  b.scene.add(block)
  const wet = mat('#0a0c0f', 0.03, { clearcoat: 1, transparent: true, opacity: 0.9 })
  const pool = mesh(new THREE.BoxGeometry(W * 0.985, 0.05, D * 0.97), wet, 0, H - 0.06, 0, false)
  b.scene.add(pool)

  // one wheat plant, bent in the shader
  const parts: THREE.BufferGeometry[] = []
  const paint = (g: THREE.BufferGeometry, ear: number) => {
    const n = g.index ? g.toNonIndexed() : g
    n.setAttribute('aEar', new THREE.BufferAttribute(new Float32Array(n.getAttribute('position').count).fill(ear), 1))
    parts.push(n)
  }
  paint(new THREE.CylinderGeometry(0.009, 0.014, 1.2, 5, 9).translate(0, 0.6, 0), 0)
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) paint(new THREE.SphereGeometry(0.034, 7, 6).scale(0.75, 1.75, 0.75).rotateZ(-s * 0.42).translate(s * 0.026, 1.17 + i * 0.04, (i % 2 ? 1 : -1) * 0.012), 1)
  for (let i = 0; i < 9; i++) paint(new THREE.ConeGeometry(0.0035, 0.34, 3).translate(0, 0.17, 0).rotateZ((i - 4) * 0.075).translate((i - 4) * 0.007, 1.3 + (i % 3) * 0.07, 0), 1)
  for (const [y, s] of [[0.34, 1], [0.62, -1]]) {
    const leaf = new THREE.PlaneGeometry(0.045, 0.62, 1, 8).translate(0, 0.31, 0), p = leaf.getAttribute('position')
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.62; p.setXYZ(i, p.getX(i) * (1 - t * t) + s * Math.sin(t * 1.5) * 0.24, y + Math.sin(t * 2.2) * 0.27, 0.03 * t) }
    leaf.computeVertexNormals(); paint(leaf, 0)
  }
  const wheatG = mergeGeometries(parts)!
  const wheatM = patch(mat('#fff', 0.55, { side: THREE.DoubleSide }), {
    uniforms: u,
    vHead: 'attribute float aEar;varying float vEar;uniform float uDry,uT;uniform vec2 uWind;varying float vH;',
    vMain: `vEar=aEar;float hy=position.y;vH=hy;
      vec3 ip=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float rn=hash1(ip.x*3.1+ip.z*7.7);
      float gust=snoise(ip.xz*.55+vec2(-uT*.42,uT*.1));vec2 away=vec2(ip.x-uWind.x,ip.z-uWind.y);
      float push=exp(-dot(away,away)*2.2)*.75;
      float ang=(.12+gust*.13+uDry*(1.05+rn*.55))*pow(hy/1.5,1.5);
      vec2 dir=normalize(vec2(1.,.25+rn*.8*uDry-.3)+normalize(away+.001)*push*4.);ang+=push*pow(hy/1.5,1.4);
      mat3 iR=mat3(instanceMatrix);vec3 ld=normalize(vec3(dir.x,0.,dir.y)*iR);
      transformed.xz+=ld.xz*sin(ang)*hy*.8;transformed.y-=(1.-cos(ang))*hy*.8;`,
    fHead: 'varying float vEar,vH;uniform float uDry;',
    fColor: `vec3 live=mix(mix(vec3(.09,.21,.035),vec3(.3,.42,.07),vH*.7),vec3(.82,.5,.085),vEar);
      vec3 dead=mix(vec3(.3,.18,.06),vec3(.46,.29,.12),vEar);diffuseColor.rgb=mix(live,dead,uDry)*(.75+.35*vH*.7);`,
  })
  const count = low ? 330 : 720, rows = 9, r = rng(7)
  const wheat = new THREE.InstancedMesh(wheatG, wheatM, count), o = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    const row = i % rows
    o.position.set((r() - 0.5) * (W - 0.3), H - 0.03, ((row + 0.5) / rows - 0.5) * (D - 0.25) + (r() - 0.5) * 0.09)
    if (Math.abs(o.position.x - 1.35) < 0.3 && o.position.z > 0.35) o.position.x += 0.62
    o.rotation.y = r() * 6.28; o.scale.setScalar(0.74 + r() * 0.34); o.updateMatrix(); wheat.setMatrixAt(i, o.matrix)
  }
  wheat.castShadow = wheat.receiveShadow = true; wheat.frustumCulled = false
  b.scene.add(wheat)

  // the probe
  const shell = mat('#f6f6f3', 0.22, { clearcoat: 1 }), led = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#4dff9a', emissiveIntensity: 4 })
  const probe = new THREE.Group()
  probe.add(
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.7, 32), shell, 0, 1.35, 0), mesh(new THREE.ConeGeometry(0.075, 0.24, 32).rotateX(Math.PI), mat('#c9ced2', 0.2, { metalness: 1 }), 0, -0.12, 0),
    mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.34, 48), shell, 0, 2.8, 0), mesh(new THREE.TorusGeometry(0.226, 0.022, 14, 64).rotateX(Math.PI / 2), led, 0, 2.8, 0, false),
    mesh(new THREE.BoxGeometry(0.62, 0.03, 0.44), mat('#16263f', 0.12, { clearcoat: 1 }), 0, 3.02, 0),
  )
  for (let i = 0; i < 4; i++) probe.add(mesh(new THREE.TorusGeometry(0.076, 0.014, 10, 40).rotateX(Math.PI / 2), led, 0, 0.35 + i * 0.4, 0, false))
  // it stands against the cut face, so the part underground can be seen
  probe.position.set(1.35, 0.62, D / 2 + 0.05)
  b.scene.add(probe)

  let goal = 0.55, wetness = 0.55, dry = 0
  on('water', (v: number) => {
    goal = v
    say('agro-status', v < 0.28 ? 'The roots are dry. The farmer gets a warning.' : v > 0.82 ? 'Too much water. The probe says to stop.' : 'The roots have what they need.')
  })
  emit('water', +(document.querySelector('#water') as HTMLInputElement).value / 100)
  const col = new THREE.Color(), hit = new THREE.Vector3(), top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -H - 0.7)
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.c, 0.62) },
    update(f) {
      const cam = b.camera
      cam.position.set(-3 + f.mx * 0.9, 4.6 + f.my * 0.35 + (1 - f.enter) * 1.2, 11.4 + (1 - f.enter) * 2)
      cam.lookAt(f.aspect > 1 ? 0.35 : 0, 1.8, 0)
      frameCam(cam, f.aspect, -1, 1.42)
      wetness = damp(wetness, goal, 1.6, f.dt)
      dry = damp(dry, 1 - smooth((goal - 0.08) / 0.26), 1.3, f.dt)
      u.uWet.value = wetness; u.uDry.value = dry; u.uT.value = calm ? 0 : f.t
      if (f.active && f.ray.ray.intersectPlane(top, hit) && !f.calm) u.uWind.value.lerp(new THREE.Vector2(hit.x, hit.z), 0.12)
      else u.uWind.value.set(9, 0)
      const flood = smooth((wetness - 0.8) / 0.2)
      pool.position.y = H - 0.08 + flood * 0.09; pool.visible = flood > 0.01
      led.emissive.copy(col.set(goal < 0.28 ? '#ff4a1c' : goal > 0.82 ? '#38a8ff' : '#4dff9a'))
      led.emissiveIntensity = goal < 0.28 && !f.calm ? 3 + 2 * Math.sin(f.t * 3) : 4
      const rise = 1 - f.enter
      block.rotation.y = 0; b.scene.rotation.y = f.mx * 0.05 + rise * 0.35
    },
  }
}
