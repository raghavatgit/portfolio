import * as THREE from 'three'
import { base, damp, frameCam, mat, mesh, patch, type Set3 } from '../gl/kit'
import { Pool } from '../gl/pool'

const R = 7.2, ARC = 0.92, H = (R * ARC * 568) / 1280

/** The finished site on a curved screen, standing in the liquid. */
export function sidereal(): Set3 {
  const b = base({ fov: 28, floor: false, area: 7, key: 1.7, from: [-5, 8, 6] })
  const pool = new Pool(b.scene, b.camera, { spread: 0.6, cell: 0.28, size: 5 })
  const tex = new THREE.TextureLoader().load('/assets/sidereal.webp')
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16
  const u = { uT: { value: 0 }, uM: { value: new THREE.Vector2() }, uOn: { value: 0 } }
  const screen = new THREE.Group(); b.scene.add(screen)
  const arc = (h: number, a: number, r: number, inner: boolean) => {
    const g = new THREE.CylinderGeometry(r, r, h, 96, 1, true, Math.PI - a / 2, a)
    if (inner) { const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)) }
    return g
  }
  const led = patch(mat('#050607', 0.25, { side: THREE.BackSide, emissive: '#ffffff', emissiveMap: tex, specularIntensity: 0.3, envMapIntensity: 0.4 }), {
    uniforms: u,
    fHead: 'uniform float uT,uOn;uniform vec2 uM;',
    // the road keeps coming: bands of light run toward the viewer along the floor
    fEmit: `vec2 e=vEmissiveMapUv;float y=clamp((.62-e.y)/.62,0.,1.);
      float road=smoothstep(.0,.25,y)*smoothstep(.72,.35,abs(e.x-.5)/(.12+y*.5));
      float rush=pow(.5+.5*sin(9./(y+.12)+uT*7.),6.);
      totalEmissiveRadiance*=1.05+road*rush*.9;
      float wipe=smoothstep(uOn*1.3-.3,uOn*1.3-.02,abs(e.x-.5)*2.);totalEmissiveRadiance*=1.-wipe;
      totalEmissiveRadiance+=vec3(1.,.8,.5)*(1.-smoothstep(0.,.03,abs(abs(e.x-.5)*2.-uOn*1.3+.16)))*step(uOn,.98)*2.;`,
  })
  const s = mesh(arc(H, ARC, R, true), led, 0, H / 2 + 0.32, R - 1.6); s.castShadow = false
  const shell = mat('#0d1013', 0.35, { clearcoat: 1, side: THREE.DoubleSide })
  const back = mesh(arc(H + 0.16, ARC + 0.022, R + 0.05, false), shell, 0, H / 2 + 0.32, R - 1.6)
  screen.add(s, back)
  for (const y of [0.25, H + 0.39]) {
    const c = new THREE.EllipseCurve(0, 0, R, R, -Math.PI / 2 - ARC / 2 - 0.01, -Math.PI / 2 + ARC / 2 + 0.01), pts = c.getPoints(80).map((p) => new THREE.Vector3(p.x, y, p.y + R - 1.6))
    screen.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, 0.055, 12), shell))
  }
  for (const a of [-0.34, 0.34]) screen.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 20), shell, Math.sin(a) * R, 0, R - 1.6 - Math.cos(a) * (R + 0.06)))
  const glow = new THREE.PointLight('#ffe2b0', 16, 9, 1.8); glow.position.set(0, 0.7, 2.6); b.scene.add(glow)
  const to = new THREE.Vector2(0, 2)
  let live = 0
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.b, 0.6); pool.tint(t.b, 'auto') },
    pre(r) { pool.mirror(r) },
    click() { pool.magnet.z = 1.5 },
    update(f) {
      const cam = b.camera
      cam.position.set(-1.7 + f.mx * 1.2, 1.9 + f.my * 0.3, 11.4 - f.hold * 0.8)
      cam.lookAt(0, 1.55, 0)
      frameCam(cam, f.aspect, 1, 1.28)
      cam.updateMatrixWorld()
      live = f.calm ? 1 : damp(live, f.active || f.enter > 0.5 ? 1.02 : 0, 1.5, f.dt)
      u.uOn.value = Math.min(1, live); u.uT.value = f.calm ? 0 : f.t
      glow.intensity = live * 7
      screen.position.y = (1 - f.enter) * -1.6
      if (f.active && (f.mx || f.my)) pool.hit(f.ray.ray, { x: 3.6, near: 3.6, far: 0.4 }, to)
      else to.set(Math.sin(f.t * 0.4) * 2, 1.8)
      pool.magnet.x = damp(pool.magnet.x, to.x, 4, f.dt); pool.magnet.y = damp(pool.magnet.y, to.y, 4, f.dt)
      pool.magnet.z = damp(pool.magnet.z, 0.55, 2.5, f.dt)
      pool.update(f.calm ? 0 : f.t)
    },
  }
}
