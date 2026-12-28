import * as THREE from 'three'
import { low } from './kit'
import { own } from './media'
import { NOISE } from './glsl'

/** Still water at y = 0 that mirrors its scene. Drops leave rings that spread and fade. */
export class Water {
  mesh: THREE.Mesh
  u: Record<string, THREE.IUniform>
  private cam = new THREE.PerspectiveCamera()
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 2 })
  private next = 0
  private size = new THREE.Vector2()
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, o: { deep: string; fog: THREE.FogExp2; wind?: number }) {
    own(this.rt)
    this.u = {
      tR: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uWind: { value: o.wind ?? 1 },
      uDeep: { value: new THREE.Color(o.deep) }, uFog: { value: o.fog.color }, uDen: { value: o.fog.density },
      uDrops: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)) },
    }
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vP;uniform sampler2D tR;uniform vec2 uRes;uniform float uT,uDen,uWind;uniform vec3 uDeep,uFog;uniform vec4 uDrops[12];${NOISE}
void main(){
  vec3 E=cameraPosition-vP;float D=length(E);vec3 V=E/D;float far=1./(1.+D*.055);
  vec2 p=vP.xz;
  // five sizes of ripple, each finer one gone before it would flicker
  vec2 g=vec2(0.);float fr=.55,am=.0105;vec2 q=p*vec2(.8,1.7);
  for(int i=0;i<5;i++){float z=smoothstep(1.4,.35,D*fr*.018);if(z>0.){vec2 k=q*fr+vec2(uT*(.045+.03*float(i)),uT*(.09-.05*mod(float(i),2.)));float e=.05,a=snoise(k);
    g+=vec2(snoise(k+vec2(e,0.))-a,snoise(k+vec2(0.,e))-a)/e*am*z;}q=mat2(.86,.5,-.5,.86)*q;fr*=2.1;am*=.62;}
  g*=uWind*far*(.35+.75*smoothstep(-.5,.7,snoise(p*vec2(.07,.16)+uT*.02)));
  for(int i=0;i<12;i++){vec4 d=uDrops[i];float t=uT-d.z;if(t<0.||t>7.)continue;
    vec2 v=p-d.xy;float r=length(v)+1e-4,f=r-t*.62;float env=exp(-f*f*9.)*exp(-t*.62)*smoothstep(0.,.12,r)*d.w;
    g+=v/r*cos(f*24.)*env*.2;}
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec2 uv=gl_FragCoord.xy/uRes;uv.x=1.-uv.x;
  vec2 off=vec2(-n.x,n.z)*(.35+1.1*far);
  // ripples too small to see still smear the mirror, more so the longer the glance
  vec3 R=vec3(0.);float sm=.0035+.010*uWind*far;for(int i=0;i<5;i++){float k=(float(i)-2.)*.5;R+=min(texture2D(tR,clamp(uv+off*vec2(.6,1.)+vec2(0.,k*sm*2.),.001,.999)).rgb,vec3(14.));}R*=.2;
  float c=max(dot(n,V),0.);float F=.02+.98*pow(1.-c,4.6);
  vec3 col=mix(uDeep,R,clamp(F*1.04,0.,1.));
  float fg=1.-exp(-uDen*uDen*D*D);
  gl_FragColor=vec4(mix(col,uFog,fg),1.);
}`,
    })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), m)
    scene.add(this.mesh)
  }
  drop(x: number, z: number, k = 1) { (this.u.uDrops.value[this.next++ % 12] as THREE.Vector4).set(x, z, this.u.uT.value, k) }
  /** Where a ray meets the water, or nothing. */
  hit(ray: THREE.Ray, to: THREE.Vector3) {
    if (ray.direction.y > -0.004) return null
    const t = -ray.origin.y / ray.direction.y
    return t > 60 ? null : ray.at(t, to)
  }
  pre(r: THREE.WebGLRenderer) {
    r.getDrawingBufferSize(this.size)
    const w = Math.round(this.size.x * (low ? 0.4 : 0.5)), h = Math.round(this.size.y * (low ? 0.4 : 0.5))
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h)
    this.u.uRes.value.copy(this.size)
    const c = this.camera, v = this.cam
    c.updateMatrixWorld()
    const m = c.matrixWorld.elements
    // the camera's mirror image below the surface
    v.position.set(m[12], -m[13], m[14])
    v.up.set(m[4], -m[5], m[6])
    v.lookAt(m[12] - m[8], -(m[13] - m[9]), m[14] - m[10])
    v.updateMatrixWorld()
    v.projectionMatrix.copy(c.projectionMatrix)
    v.projectionMatrix.elements[8] *= -1
    v.projectionMatrixInverse.copy(v.projectionMatrix).invert()
    this.mesh.visible = false
    r.setRenderTarget(this.rt)
    r.clear()
    r.render(this.scene, v)
    this.mesh.visible = true
  }
}
