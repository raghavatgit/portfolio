import * as THREE from 'three'
import { NOISE } from './glsl'
import { low, quality } from './kit'
import { image, later, own } from './media'
import { Pass } from './passes'

/** One 64 cubed block of cloud noise, unrolled in a picture as an 8 by 8 sheet. */
let block: THREE.Data3DTexture | undefined
function noise3() {
  if (block) return block
  const t = (block = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1)), pic = image('cloud', { srgb: false, flip: false, mips: false })
  later(pic.ready.then(() => {
    const c = new OffscreenCanvas(512, 512).getContext('2d', { willReadFrequently: true })!
    c.drawImage(pic.image as unknown as ImageBitmap, 0, 0)
    const d = c.getImageData(0, 0, 512, 512).data, o = new Uint8Array(64 ** 3 * 2)
    for (let z = 0, n = 0; z < 64; z++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const i = ((((z >> 3) * 64 + y) * 512 + (z & 7) * 64 + x) << 2); o[n++] = d[i]; o[n++] = d[i + 1] }
    t.dispose()
    t.image = { data: o, width: 64, height: 64, depth: 64 }; t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
    t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true
  }))
  return t
}

/** A sea of cloud with real depth. Every pixel walks into it, and at each step looks toward the sun to see how much light got that far. */
export class Clouds {
  private march: Pass; private soft: Pass
  private a = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); private b = this.a.clone()
  private d = new THREE.WebGLRenderTarget(4, 4)
  private plain = new THREE.MeshBasicMaterial(); private size = new THREE.Vector2()
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, o: { sun: THREE.Vector3; time: THREE.IUniform; top: number; base: number; sunColor: string; shade: string; sky: string; haze: string; hazeAt: number }) {
    const c = (s: string) => ({ value: new THREE.Color(s) })
    for (const t of [this.a, this.b, this.d]) own(t)
    own({ dispose() { block?.dispose() } })
    this.d.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
    this.march = new Pass(`precision highp sampler3D;uniform sampler3D tN;uniform sampler2D tD;uniform mat4 uIVP;uniform vec3 uE,uSun,uSC,uSh,uSk,uHz;uniform float uT;${NOISE}
const float TOP=${o.top.toFixed(2)},BASE=${o.base.toFixed(2)};
float dens(vec3 p,bool fine){float h=(p.y-BASE)/(TOP-BASE);if(h>1.||h<0.)return 0.;
  vec3 q=p+vec3(uT*.09,0.,uT*.035);float big=.5+.5*snoise(q.xz*.021+4.),mid=snoise(q.xz*.062+11.);
  float n=textureLod(tN,q*.058,0.).r;float s=.40+.30*big+.10*mid+(n-.55)*1.25-h;
  if(fine&&s>-.12&&s<.5){float e=textureLod(tN,q*.21+vec3(0.,uT*.006,0.),0.).g,f=textureLod(tN,q*.55,0.).g;s-=(e*.34+f*.13-.12)*(1.-clamp(s*1.6,0.,1.));}
  return clamp(s*3.4,0.,1.);}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
void main(){
  vec4 w=uIVP*vec4(vUv*2.-1.,1.,1.);vec3 d=normalize(w.xyz/w.w-uE);
  float z=texture2D(tD,vUv).x;float stop=240.;if(z<1.){vec4 s=uIVP*vec4(vec3(vUv,z)*2.-1.,1.);stop=length(s.xyz/s.w-uE);}
  float t0=0.,t1=stop;
  if(uE.y>TOP){if(d.y>=-.0005){gl_FragColor=vec4(0.,0.,0.,1.);return;}t0=(TOP-uE.y)/d.y;}
  if(d.y<0.)t1=min(t1,(BASE-uE.y)/d.y);else if(d.y>0.)t1=min(t1,(TOP-uE.y)/d.y);
  float j=fract(52.9829189*fract(dot(floor(mod(gl_FragCoord.xy,4.)),vec2(.7548,.5698))));j=(floor(mod(gl_FragCoord.x,4.))*4.+floor(mod(gl_FragCoord.y,4.))*7.);j=fract(j*.0625+.03125);
  float t=t0+j*(.2+t0*.016),T=1.,far=0.,fw=0.;vec3 C=vec3(0.),L=normalize(uSun+vec3(0.,.17,0.));float c=dot(d,uSun);
  float p0=mix(hg(c,.74),hg(c,-.12),.55),p1=mix(hg(c,.42),1.,.5);
  for(int i=0;i<${low ? 34 : 50};i++){if(t>t1||T<.015)break;vec3 p=uE+d*t;float s=dens(p,t<70.),dt=${low ? '.16+t*.019' : '.22+t*.027'};
    if(s>.002){float od=0.,l=.32;vec3 q=p;for(int k=0;k<${low ? 3 : 5};k++){q+=L*l;od+=dens(q,false)*l;l*=1.75;}
      float h=clamp((p.y-BASE)/(TOP-BASE),0.,1.);
      float sun=exp(-od*1.35)*p0+exp(-od*.42)*p1*.42+exp(-od*.13)*.16;
      vec3 lit=uSC*sun*(1.-.55*exp(-s*3.5))+mix(uSh,uSk,smoothstep(.12,.75,h))*(.45+.55*h);
      float hz=1.-exp(-pow(t/${o.hazeAt.toFixed(1)},1.7));lit=mix(lit,uHz*(1.+.5*pow(max(c,0.),24.)),hz);
      float a=1.-exp(-s*dt*2.6);C+=T*a*lit;far+=T*a*t;fw+=T*a;T*=1.-a;t+=dt;}
    else t+=dt*1.5;}
  // what is left at the end of a long look is the far edge of the sea
  if(stop>200.&&d.y<0.){float e=smoothstep(140.,230.,t);C+=T*e*uHz;T*=1.-e;}
  gl_FragColor=vec4(C,T);
}`, { tN: { value: noise3() }, tD: { value: this.d.depthTexture }, uIVP: { value: new THREE.Matrix4() }, uE: { value: new THREE.Vector3() }, uSun: { value: o.sun }, uSC: c(o.sunColor), uSh: c(o.shade), uSk: c(o.sky), uHz: c(o.haze), uT: o.time })
    this.soft = new Pass('uniform sampler2D tA;uniform vec2 uPx;void main(){vec4 s=vec4(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++)s+=texture2D(tA,vUv+(vec2(float(x),float(y))-1.5)*uPx);gl_FragColor=s/16.;}', { tA: { value: null }, uPx: { value: new THREE.Vector2() } })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { tA: { value: this.b.texture } }, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'varying vec2 vQ;void main(){vQ=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vQ;uniform sampler2D tA;void main(){gl_FragColor=texture2D(tA,vQ);}',
    }))
    m.frustumCulled = false; m.renderOrder = -50
    scene.add(m)
  }
  /** Things that stand in the cloud. They are drawn before it, and it closes round them. */
  sink(o: THREE.Object3D) { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.layers.enable(1); c.renderOrder = -60 } }) }
  pre(r: THREE.WebGLRenderer) {
    r.getDrawingBufferSize(this.size)
    const k = low ? 0.25 : quality.fine ? 0.4 : 0.25, w = Math.round(this.size.x * k), h = Math.round(this.size.y * k), c = this.camera
    if (this.a.width !== w || this.a.height !== h) { this.a.setSize(w, h); this.b.setSize(w, h); this.d.setSize(w, h) }
    c.updateMatrixWorld()
    const bg = this.scene.background, shadows = r.shadowMap.autoUpdate
    this.scene.background = null; this.scene.overrideMaterial = this.plain; r.shadowMap.autoUpdate = false
    c.layers.set(1); r.setRenderTarget(this.d); r.clear(); r.render(this.scene, c); c.layers.set(0)
    this.scene.background = bg; this.scene.overrideMaterial = null; r.shadowMap.autoUpdate = shadows
    const u = this.march.u
    u.uIVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); u.uE.value.setFromMatrixPosition(c.matrixWorld)
    this.march.render(r, this.a)
    this.soft.u.tA.value = this.a.texture; this.soft.u.uPx.value.set(1 / w, 1 / h)
    this.soft.render(r, this.b)
  }
}
