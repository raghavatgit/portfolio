import * as THREE from 'three'
import { FULL_VERT, NOISE, STUDIO } from './glsl'

const tri = new THREE.BufferGeometry()
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
const cam = new THREE.Camera()

export class Pass {
  mat: THREE.ShaderMaterial
  private scene = new THREE.Scene()
  constructor(frag: string, uniforms: Record<string, THREE.IUniform>) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: FULL_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending })
    const m = new THREE.Mesh(tri, this.mat)
    m.frustumCulled = false
    this.scene.add(m)
  }
  get u() { return this.mat.uniforms }
  render(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null) { r.setRenderTarget(to); r.render(this.scene, cam) }
}

/** The signature transition. A wave of black liquid crosses the screen and the
 *  next world is behind it. mode 0 rises with the scroll, mode 1 spreads from a point. */
export const liquidPass = () => new Pass(/* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tA,tB;uniform float uP,uT,uAsp,uMode;uniform vec2 uO;uniform vec3 uTintB;
${NOISE}${STUDIO}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
float field(vec2 uv){
  vec2 p=vec2(uv.x*uAsp,uv.y);
  float s=sin(3.14159*uP);
  if(uMode<.5){
    float A=.17;
    float e=mix(-A,1.+A,uP);
    float f=e-uv.y+s*A*(.75*snoise(vec2(p.x*.85+uT*.1,uP*1.3))+.32*snoise(vec2(p.x*2.1-uT*.14,uP*2.+4.)));
    for(int i=0;i<7;i++){
      float k=float(i),h=hash1(k+1.),g=hash1(k+9.);
      vec2 c=vec2((k+.5+(h-.5)*.7)/7.*uAsp,e+s*(.07+.24*g)+.02*sin(uT*.9+k*2.));
      f=smax(f,s*(.028+.05*h)-distance(p,c),.12);
    }
    return f;
  }
  vec2 o=vec2(uO.x*uAsp,uO.y);vec2 q=p-o;float d=length(q),a=atan(q.y,q.x);
  float R=length(vec2(max(o.x,uAsp-o.x),max(o.y,1.-o.y)))+.25;
  float f=uP*R-d+s*(.09*snoise(vec2(cos(a),sin(a))*1.4+uP*1.4)+.045*snoise(vec2(cos(a),sin(a))*3.4-uP*2.));
  for(int i=0;i<6;i++){float k=float(i),h=hash1(k+3.);float an=k*1.047+h;
    f=smax(f,s*(.02+.045*h)-distance(p,o+vec2(cos(an),sin(an))*(uP*R+s*(.06+.14*h))),.1);}
  return f;
}
void main(){
  float f=field(vUv);
  float s=sin(3.14159*uP);
  float w=.012+.1*s*(.65+.5*snoise(vec2(vUv.x*1.7,uP*1.1+uT*.05)));
  w=max(w,.012);
  if(f<-.12){gl_FragColor=texture2D(tA,vUv);return;}
  if(f>w+.14){gl_FragColor=texture2D(tB,vUv);return;}
  float e=.0025;
  vec2 g=vec2(field(vUv+vec2(e/uAsp,0.))-f,field(vUv+vec2(0.,e))-f)/e;
  g/=max(length(g),1e-3);
  float aa=.0016;
  // the old world, shaded by the wave about to cover it
  vec3 A=texture2D(tA,vUv).rgb*(1.-.34*smoothstep(-.09,0.,f));
  // the new world, bent as if seen through the liquid's thin tail
  float tail=1.-smoothstep(w,w+.13,f);
  vec3 B=texture2D(tB,vUv-g*vec2(1./uAsp,1.)*tail*tail*.075).rgb*(1.-.22*tail);
  // the liquid itself: a rounded bead, black, reflecting the studio and both worlds
  float u=clamp(f/w,0.,1.);
  float tilt=(1.-2.*u);
  vec2 nx=-g*tilt*.97+.12*vec2(snoise(vUv*vec2(uAsp,1.)*5.+uT*.2),snoise(vUv*vec2(uAsp,1.)*5.+9.));
  vec3 n=normalize(vec3(nx,sqrt(max(.03,1.-dot(nx,nx)))));
  vec3 R=reflect(vec3((vUv-.5)*vec2(uAsp,1.)*.7,-1.),n);
  float fr=.05+.95*pow(1.-max(n.z,0.),4.);
  vec3 L=vec3(.0035,.004,.005)+studio(normalize(R.xyz*vec3(1.,1.,1.)),uTintB)*(.07+.5*fr);
  L+=texture2D(tB,clamp(vUv+n.xy*.2,0.,1.)).rgb*.16*fr;
  vec3 c=mix(A,L,smoothstep(-aa,aa,f));
  c=mix(c,B,smoothstep(w-aa*2.,w+aa*2.,f));
  gl_FragColor=vec4(c,1.);
}`, {
  tA: { value: null }, tB: { value: null }, uP: { value: 0 }, uT: { value: 0 }, uAsp: { value: 1 }, uMode: { value: 0 },
  uO: { value: new THREE.Vector2(0.5, 0.5) }, uTintB: { value: new THREE.Color('#ffffff') },
})

/** Ripples: the pointer drags across the surface of the whole picture. */
export const wavePass = () => new Pass(/* glsl */ `
precision highp float;
varying vec2 vUv;uniform sampler2D tW;uniform vec2 uPx,uFrom,uTo;uniform float uAsp,uForce;
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.));}
void main(){
  vec2 c=texture2D(tW,vUv).xy;
  float s=texture2D(tW,vUv+vec2(uPx.x,0.)).x+texture2D(tW,vUv-vec2(uPx.x,0.)).x+texture2D(tW,vUv+vec2(0.,uPx.y)).x+texture2D(tW,vUv-vec2(0.,uPx.y)).x;
  float h=(s*.5-c.y)*.972;
  vec2 k=vec2(uAsp,1.);
  h+=uForce*exp(-pow(seg(vUv*k,uFrom*k,uTo*k)/.03,2.));
  gl_FragColor=vec4(clamp(h,-1.,1.),c.x,0.,1.);
}`, { tW: { value: null }, uPx: { value: new THREE.Vector2() }, uFrom: { value: new THREE.Vector2() }, uTo: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uForce: { value: 0 } })

export const copyPass = () => new Pass('varying vec2 vUv;uniform sampler2D tA;void main(){gl_FragColor=texture2D(tA,vUv);}', { tA: { value: null } })

/** Last step: ripple refraction, highlight roll-off that leaves flat colours exact, sRGB. */
export const outPass = () => new Pass(/* glsl */ `
precision highp float;
varying vec2 vUv;uniform sampler2D tA,tW;uniform vec2 uPx;uniform float uT;
void main(){
  vec2 g=vec2(texture2D(tW,vUv+vec2(uPx.x,0.)).x-texture2D(tW,vUv-vec2(uPx.x,0.)).x,texture2D(tW,vUv+vec2(0.,uPx.y)).x-texture2D(tW,vUv-vec2(0.,uPx.y)).x);
  vec3 c=texture2D(tA,vUv-g*.035).rgb;
  c+=c*clamp(dot(g,vec2(-.6,.8))*1.4,-.25,.5);
  float p=max(c.r,max(c.g,c.b));
  const float s=.8;
  if(p>s){float d=1.-s;float q=1.-d*d/(p+d-s);c*=q/p;c=mix(vec3(q),c,1./(.15*(p-q)+1.));}
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`, { tA: { value: null }, tW: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 } })
