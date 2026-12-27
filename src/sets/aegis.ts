import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { on, say } from '../bus'
import { base, damp, frameCam, low, mat, mesh, patch, smooth, type Set3 } from '../gl/kit'
import { flood, NODES } from '../lib/mesh'
import { drop } from '../ui/sound'

const S = 1 / 42, HOP = 0.5
const X = (x: number) => (x - 210) * S, Z = (y: number) => (y - 145) * S * 1.25
/** Hills, high under the relay radios and low around the phone and the gateway. */
function hill(x: number, z: number) {
  let h = 0.5 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8 - 0.4) + 0.28 * Math.sin(x * 1.9 - z * 1.3 + 0.7) + 0.13 * Math.sin(x * 3.7 + z * 2.9)
  h += 0.07 * Math.sin(x * 7.1 - z * 5.3) * Math.sin(z * 6.7 + 1)
  for (const n of NODES) {
    const d = Math.hypot(x - X(n.x), z - Z(n.y))
    h += (n.kind === 'radio' ? 0.75 : -0.1) * Math.exp((-d * d) / 0.55)
  }
  return h * 0.72
}

export function aegis(): Set3 {
  const b = base({ fov: 30, floor: false, area: 6, key: 1.1, from: [-5, 6, -3] })
  const seg = low ? 170 : 300
  const geo = new THREE.PlaneGeometry(15, 11, seg, Math.round(seg * 0.73)).rotateX(-Math.PI / 2)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setY(i, hill(pos.getX(i), pos.getZ(i)))
  geo.computeVertexNormals()
  const u = {
    uN: { value: NODES.map((n) => new THREE.Vector4(X(n.x), Z(n.y), -1, 1)) },
    uBg: { value: new THREE.Color() }, uSig: { value: new THREE.Color('#ff5a2b') }, uLine: { value: new THREE.Color('#dfe6ea') }, uEdge: { value: 5.4 },
  }
  const land = patch(mat('#0b0e12', 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.4 }), {
    uniforms: u,
    fHead: `uniform vec4 uN[9];uniform vec3 uBg,uSig,uLine;uniform float uEdge;`,
    fEmit: `
      float hh=vW.y*8.5;float aa=fwidth(hh)*1.1;float ln=abs(fract(hh-.5)-.5);
      float major=step(abs(fract(floor(hh+.5)/4.)),.01);
      float line=1.-smoothstep(aa*(.45+major*.5),aa*(1.1+major*.7),ln);
      float sig=0.,near=0.;
      for(int i=0;i<9;i++){float d=length(vW.xz-uN[i].xy);
        if(uN[i].z>=0.){float r=uN[i].z*5.4;float fade=1.-smoothstep(1.6,2.95,d);
          sig+=(exp(-pow((d-r)*3.4,2.))*1.5+smoothstep(r,r-1.4,d)*.32*exp(-uN[i].z*.35))*fade;}
        near+=uN[i].w*exp(-d*d*3.)*.35;}
      float ez=smoothstep(7.2,4.2,-vW.x)*smoothstep(uEdge,uEdge-1.4,vW.x+max(vW.z,0.)*.45)*smoothstep(5.2,3.,abs(vW.z));
      totalEmissiveRadiance+=line*(uLine*(.26+major*.16+near)+uSig*sig*3.2)*ez+uSig*sig*.1*ez;`,
  })
  // melt the edges of the land into the room
  const inner = land.onBeforeCompile.bind(land)
  land.onBeforeCompile = (s, r) => {
    inner(s, r)
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight=mix(uBg,outgoingLight,smoothstep(7.4,4.6,-vW.x)*smoothstep(uEdge,uEdge-1.4,vW.x+max(vW.z,0.)*.45)*smoothstep(5.4,3.2,abs(vW.z)));\n#include <opaque_fragment>`)
  }
  const ground = mesh(geo, land)
  b.scene.add(ground)

  const shell = mat('#eef0ef', 0.3, { clearcoat: 1 }), dark = mat('#14181d', 0.4), metal = mat('#c9ced2', 0.25, { metalness: 1 })
  const radio = mergeGeometries([new THREE.CylinderGeometry(0.13, 0.17, 0.3, 28).translate(0, 0.15, 0).toNonIndexed(), new THREE.SphereGeometry(0.13, 24, 12, 0, 7, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 0.3, 0).toNonIndexed()])
  const rod = new THREE.CylinderGeometry(0.012, 0.018, 0.55, 10).translate(0, 0.62, 0)
  const items = NODES.map((n, i) => {
    const g = new THREE.Group()
    const led = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#7dffb0', emissiveIntensity: 2 })
    if (n.kind === 'radio') {
      g.add(mesh(radio, shell.clone()), mesh(rod, metal), mesh(new THREE.SphereGeometry(0.03, 14, 10), led, 0, 0.91, 0), mesh(new THREE.TorusGeometry(0.148, 0.016, 10, 40).rotateX(Math.PI / 2), led, 0, 0.13, 0, false))
    } else if (n.kind === 'phone') {
      const p = mesh(new THREE.BoxGeometry(0.32, 0.6, 0.045), dark, 0, 0.36, 0)
      const s = mesh(new THREE.PlaneGeometry(0.285, 0.56), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff5a2b', emissiveIntensity: 1.6 }), 0, 0.36, 0.024, false)
      const a = new THREE.Group(); a.add(p, s); a.rotation.x = -0.25; a.rotation.y = 0.35; g.add(a)
      g.userData.screen = s.material
    } else {
      g.add(mesh(new THREE.CylinderGeometry(0.035, 0.09, 1.5, 6), metal, 0, 0.75, 0), mesh(new THREE.BoxGeometry(0.42, 0.26, 0.3), shell, 0, 0.13, 0))
      for (const [y, r] of [[1.05, 0.9], [1.3, -0.7]]) {
        const dish = mesh(new THREE.SphereGeometry(0.2, 28, 14, 0, 7, 0, 0.95), shell, 0, y, 0)
        dish.rotation.set(Math.PI / 2 + 0.2, 0, r); dish.position.x = -0.05; (dish.material as THREE.Material).side = THREE.DoubleSide; g.add(dish)
      }
      g.add(mesh(new THREE.SphereGeometry(0.045, 14, 10), led, 0, 1.54, 0))
    }
    const reach = mesh(new THREE.SphereGeometry(0.48, 8, 6), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.4, 0, false)
    reach.userData.i = i; g.add(reach)
    g.position.set(X(n.x), hill(X(n.x), Z(n.y)) - 0.02, Z(n.y))
    b.scene.add(g)
    return { g, led, reach, n, off: false, glow: 0 }
  })
  let sent = -1, now = 0, result = flood(new Set()), told = true, first = true
  const send = () => {
    result = flood(new Set(items.filter((i) => i.off).map((i) => i.n.id)))
    sent = now; told = false
    say('aegis-status', 'Calling for help')
  }
  on('sos', send)
  return {
    scene: b.scene, camera: b.camera,
    theme(t) { b.ground(t.d, 0.42); u.uBg.value.set(t.d); u.uSig.value.set(t.pop); (items[0].g.userData.screen as THREE.MeshStandardMaterial).emissive.set(t.pop) },
    click(f) {
      const h = f.ray.intersectObjects(items.map((i) => i.reach))[0]
      const it = h && items[h.object.userData.i]
      if (!it) return
      if (it.n.kind === 'radio') { it.off = !it.off; drop(it.off ? 0.6 : 1.2); say('aegis-status', it.off ? 'Radio off' : 'Radio back on') }
      else if (it.n.kind === 'phone') send()
    },
    update(f) {
      now = f.t
      if (first && f.active && f.hold > 0.02) { first = false; send() }
      const cam = b.camera
      cam.position.set(f.mx * 1.1 - 0.4, 6.1 - (1 - f.enter) * 2.4 + f.my * 0.4, 10.2 + (1 - f.enter) * 3)
      cam.lookAt(f.aspect > 1 ? 0.45 : 0, 0.1, 0.35)
      frameCam(cam, f.aspect, -1, 1.66)
      u.uEdge.value = f.aspect > 1 ? 5 : 7.4
      const since = sent < 0 ? -1 : f.t - sent
      let last = 0
      items.forEach((it, i) => {
        const hop = result.heard[it.n.id]
        const at = hop === undefined || since < 0 ? -1 : since - hop * HOP
        if (hop !== undefined) last = Math.max(last, hop)
        const v = u.uN.value[i]
        v.z = at >= 0 && at < 6 && it.n.kind !== 'gateway' ? at : -1
        v.w = damp(v.w, it.off ? 0 : 1, 6, f.dt)
        it.glow = at >= 0 && at < 0.12 ? 1 : damp(it.glow, 0, 1.6, f.dt)
        it.led.emissive.set(it.glow > 0.05 || (it.n.kind === 'gateway' && at > 0 && at < 5) ? u.uSig.value : '#7dffb0')
        it.led.emissiveIntensity = it.off ? 0 : 1.6 + it.glow * 9
        it.g.rotation.z = damp(it.g.rotation.z, it.off ? 0.5 : 0, 7, f.dt)
        it.g.scale.setScalar(1 + smooth(it.glow) * 0.16)
      })
      if (!told && since > (result.delivered ? result.heard.gateway : last + 1) * HOP + 0.2) {
        told = true
        const h = result.heard.gateway
        say('aegis-status', result.delivered ? `Help is on the way. The message got through in ${h} hops.` : 'It didn’t get through. Switch a radio back on and try again.')
      }
    },
  }
}
