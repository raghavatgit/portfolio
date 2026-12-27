import * as THREE from 'three'
import { NOISE, STUDIO } from './glsl'
import { clamp, low } from './kit'
import { INK, inkOn, lum } from '../ui/themes'

/** The height of the ferrofluid: a mound under the magnet, covered in a hexagonal
 *  field of spikes that are tallest where the field is strongest. */
const FIELD = /* glsl */ `
uniform vec3 uMag;uniform float uS,uCell,uT;
vec2 cellOf(vec2 p){const vec2 r=vec2(1.,1.7320508);vec2 h=r*.5;vec2 a=mod(p,r)-h,b=mod(p-h,r)-h;return p-(dot(a,a)<dot(b,b)?a:b);}
vec3 field(vec2 p){
  vec2 m=uMag.xy;float S=uMag.z;
  vec2 q=p-m;float s2=uS*uS*2.;
  float M=.34*S*exp(-dot(q,q)/(s2*.8));
  vec2 g=-2.*q/(s2*.8)*M;
  vec2 c=cellOf((p-m*.35)/uCell)*uCell+m*.35;vec2 d=p-c;float r=sqrt(dot(d,d)+1e-5),R=uCell*.5;
  vec2 cq=c-m;
  float A=S*exp(-dot(cq,cq)/s2)*(.86+.14*sin(c.x*7.+c.y*11.+uT*2.));
  float u=min(r/R,1.),k=(1.-u);
  float K=k*k*(1.+.35*u);
  float dK=(-2.*k*(1.+.35*u)+.35*k*k)/R;
  M+=A*K*.8;g+=A*dK*.8*d/r;
  return vec3(M,g);
}
`

export class Pool {
  group = new THREE.Group()
  /** x, z and strength of the magnet. */
  magnet = new THREE.Vector3(0, 0, 0)
  private u
  private patch: THREE.Mesh
  private rt: THREE.WebGLRenderTarget
  private vcam = new THREE.PerspectiveCamera()
  private tm = new THREE.Matrix4()
  private clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.01)]
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, o: { spread?: number; cell?: number; size?: number } = {}) {
    const size = o.size ?? 6
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: low ? 0 : 2 })
    this.u = {
      uMag: { value: this.magnet }, uS: { value: o.spread ?? 0.85 }, uCell: { value: o.cell ?? 0.36 }, uT: { value: 0 },
      uTint: { value: new THREE.Color() }, tR: { value: this.rt.texture }, uTM: { value: this.tm }, uPatch: { value: new THREE.Vector4(0, 0, size / 2, 0) },
      uRip: { value: 1 }, uTone: { value: new THREE.Vector2(1, 0) },
    }
    const frag = (outer: boolean) => /* glsl */ `
      precision highp float;
      varying vec3 vP;varying vec4 vR;varying vec2 vQ;
      uniform vec3 uTint;uniform sampler2D tR;uniform vec4 uPatch;uniform float uRip;uniform vec2 uTone;
      ${NOISE}${STUDIO}${FIELD}
      void main(){
        ${outer ? 'if(max(abs(vQ.x-uPatch.x),abs(vQ.y-uPatch.y))<uPatch.z*.985)discard;' : ''}
        vec2 g=vec2(0.);
        ${outer ? '' : 'float edge=1.-smoothstep(uPatch.z*.7,uPatch.z*.97,max(abs(vQ.x-uPatch.x),abs(vQ.y-uPatch.y)));g=field(vQ).yz*edge;'}
        float far=length(cameraPosition-vP);
        float amp=uRip*.03/(1.+far*.05);
        vec2 w=vQ*.55;float e=.02;
        float n0=snoise(w+uT*.05)+.35*snoise(w*2.7-uT*.09);
        g+=amp*vec2(snoise(w+vec2(e,0.)+uT*.05)+.35*snoise((w+vec2(e,0.))*2.7-uT*.09)-n0,snoise(w+vec2(0.,e)+uT*.05)+.35*snoise((w+vec2(0.,e))*2.7-uT*.09)-n0)/e*.55;
        float md=length(vQ-uMag.xy);
        g+=normalize(vQ-uMag.xy+1e-4)*cos(md*9.-uT*5.)*.05*uMag.z*exp(-md*.75)*smoothstep(.8,1.8,md);
        vec3 n=normalize(vec3(-g.x,1.,-g.y));
        vec3 V=normalize(cameraPosition-vP);
        vec3 R=reflect(-V,n);
        float F=.04+.8*pow(1.-max(dot(n,V),0.),4.8);
        vec2 uv=vR.xy/vR.w;
        vec3 mir=texture2D(tR,uv+n.xz*vec2(.09,.16)).rgb;
        float flatness=smoothstep(.55,.97,n.y);
        vec3 st=studio(vec3(R.x,abs(R.y),R.z),uTint);
        vec3 refl=mix(st*.8,mir,flatness);
        vec3 c=vec3(.0025,.003,.0038)+refl*F*mix(1.,uTone.x,flatness)+st*.028*(1.-flatness);
        c=mix(c,uTint,uTone.y*flatness*(1.-smoothstep(.0,.12,abs(dot(mir-uTint,vec3(.33))))));
        gl_FragColor=vec4(c,1.);
      }`
    const vert = (outer: boolean) => /* glsl */ `
      varying vec3 vP;varying vec4 vR;varying vec2 vQ;uniform mat4 uTM;uniform vec4 uPatch;
      ${FIELD}
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);vQ=w.xz;
        vR=uTM*vec4(w.x,0.,w.z,1.);
        ${outer ? '' : 'float edge=1.-smoothstep(uPatch.z*.7,uPatch.z*.97,max(abs(vQ.x-uPatch.x),abs(vQ.y-uPatch.y)));w.y+=field(vQ).x*edge;'}
        vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
      }`
    const mk = (outer: boolean) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert(outer), fragmentShader: frag(outer) })
    const big = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), mk(true))
    const seg = low ? 190 : 360
    this.patch = new THREE.Mesh(new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2), mk(false))
    big.frustumCulled = this.patch.frustumCulled = false
    this.group.add(big, this.patch)
    scene.add(this.group)
  }
  /** Text sits on the liquid, so its tone follows the text: deeper under white, paler under ink. */
  tint(c: string, text: 'paper' | 'auto' = 'paper') {
    this.u.uTint.value.set(c)
    const dark = text === 'auto' && inkOn(c) === INK
    this.u.uTone.value.set(dark ? 1 : Math.min(1, 0.27 / lum(c)), dark ? 0.62 : 0)
  }
  update(t: number) {
    this.u.uT.value = t
    const { x, y } = this.magnet
    this.patch.position.set(x, 0, y)
    this.u.uPatch.value.x = x
    this.u.uPatch.value.y = y
  }
  /** Draws the scene from below the surface so the liquid can mirror it. */
  mirror(r: THREE.WebGLRenderer) {
    const size = r.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(low ? 0.4 : 0.6).round()
    if (this.rt.width !== size.x || this.rt.height !== size.y) this.rt.setSize(size.x, size.y)
    const c = this.camera
    c.updateMatrixWorld()
    const p = c.getWorldPosition(new THREE.Vector3())
    const tgt = c.getWorldDirection(new THREE.Vector3()).add(p)
    this.vcam.position.set(p.x, -p.y, p.z)
    this.vcam.up.set(0, -1, 0)
    this.vcam.lookAt(tgt.x, -tgt.y, tgt.z)
    this.vcam.near = c.near; this.vcam.far = c.far
    this.vcam.projectionMatrix.copy(c.projectionMatrix)
    this.vcam.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    this.vcam.updateMatrixWorld()
    this.tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(this.vcam.projectionMatrix).multiply(this.vcam.matrixWorldInverse)
    this.group.visible = false
    const target = r.getRenderTarget()
    const clip = r.clippingPlanes
    r.clippingPlanes = this.clip
    r.setRenderTarget(this.rt)
    r.clear()
    r.render(this.scene, this.vcam)
    r.clippingPlanes = clip
    r.setRenderTarget(target)
    this.group.visible = true
  }
  /** Where a pointer ray meets the surface, kept inside reach. */
  hit(ray: THREE.Ray, reach: { x: number; near: number; far: number }, to: THREE.Vector2) {
    const k = -ray.origin.y / Math.min(ray.direction.y, -0.02)
    to.set(clamp(ray.origin.x + ray.direction.x * k, -reach.x, reach.x), clamp(ray.origin.z + ray.direction.z * k, reach.far, reach.near))
    return to
  }
}

/** A ball of the same liquid, held in the air. Spikes face the pointer. */
export class Ball {
  mesh: THREE.Mesh
  u = { uPull: { value: new THREE.Vector4(0, 0, 1, 0.5) }, uT: { value: 0 }, uTint: { value: new THREE.Color() }, uAll: { value: 0.12 } }
  constructor(detail = low ? 36 : 64, count = 260) {
    const src = new THREE.IcosahedronGeometry(1, detail)
    const pos = src.getAttribute('position')
    // weld, then remember the nearest spike for every vertex
    const map = new Map<string, number>(), verts: number[] = [], idx: number[] = []
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
      let j = map.get(k)
      if (j === undefined) { j = verts.length / 3; map.set(k, j); verts.push(pos.getX(i), pos.getY(i), pos.getZ(i)) }
      idx.push(j)
    }
    const pts: number[] = []
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count, r = Math.sqrt(1 - y * y), a = i * 2.399963
      pts.push(Math.cos(a) * r, y, Math.sin(a) * r)
    }
    const near = new Float32Array(verts.length)
    for (let i = 0; i < verts.length; i += 3) {
      let best = -2, b = 0
      for (let j = 0; j < pts.length; j += 3) {
        const d = verts[i] * pts[j] + verts[i + 1] * pts[j + 1] + verts[i + 2] * pts[j + 2]
        if (d > best) { best = d; b = j }
      }
      near[i] = pts[b]; near[i + 1] = pts[b + 1]; near[i + 2] = pts[b + 2]
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3))
    g.setAttribute('aC', new THREE.BufferAttribute(near, 3))
    g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec3 aC;varying vec3 vN,vP;uniform vec4 uPull;uniform float uT,uAll;${NOISE}
        void main(){
          vec3 d=normalize(position);
          float a=max(dot(aC,uPull.xyz),0.);
          float A=uAll*(.7+.3*sin(uT*1.7+aC.x*9.+aC.y*6.))+uPull.w*pow(a,4.5);
          float R=${(1.78 / Math.sqrt(count)).toFixed(4)};
          vec3 dv=d-aC;float r=sqrt(dot(dv,dv)+1e-6),u=min(r/R,1.),k=1.-u;
          float K=k*k*(1.+.35*u),dK=(-2.*k*(1.+.35*u)+.35*k*k)/R;
          float wob=.05*snoise(d.xy*1.3+uT*.25)+.04*snoise(d.zy*1.6-uT*.2);
          float bulge=.16*uPull.w*pow(max(dot(d,uPull.xyz),0.),3.);
          float rad=1.+wob+bulge+A*K;
          vec3 grad=A*dK*dv/r;grad-=d*dot(grad,d);
          vN=normalize(mat3(modelMatrix)*(d*rad-grad));
          vec4 w=modelMatrix*vec4(d*rad,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: /* glsl */ `
        precision highp float;varying vec3 vN,vP;uniform vec3 uTint;${STUDIO}
        void main(){
          vec3 n=normalize(vN),V=normalize(cameraPosition-vP);
          float F=.05+.95*pow(1.-max(dot(n,V),0.),4.);
          gl_FragColor=vec4(vec3(.0025,.003,.0038)+studio(reflect(-V,n),uTint)*(.035+F*.85),1.);
        }`,
    }))
    this.mesh.castShadow = false
  }
}
