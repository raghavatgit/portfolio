import * as THREE from 'three'
import { NOISE } from './glsl'
import type { Pane } from '../ui/glass'

const tri = new THREE.BufferGeometry()
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

/** One full-screen shader. */
export class Pass {
  u: Record<string, THREE.IUniform>
  scene = new THREE.Scene()
  camera = flat
  constructor(frag: string, uniforms: Record<string, THREE.IUniform>) {
    this.u = uniforms
    const m = new THREE.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp float;varying vec2 vUv;\n${frag}`,
    })
    const o = new THREE.Mesh(tri, m)
    o.frustumCulled = false
    this.scene.add(o)
  }
  render(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null) {
    r.setRenderTarget(to)
    r.render(this.scene, flat)
  }
}

export const copyPass = () => new Pass('uniform sampler2D tA;void main(){gl_FragColor=texture2D(tA,vUv);}', { tA: { value: null } })

/** Only what is brighter than paper glows. */
export const brightPass = () => new Pass(`uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=vec3(0.);
  for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(tA,vUv+o*uPx).rgb,vec3(12.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(.95,2.,l)/(1.+l*.12);}
  gl_FragColor=vec4(c*.25,1.);}`, { tA: { value: null }, uPx: { value: new THREE.Vector2() } })
export const blurPass = () => new Pass(`uniform sampler2D tA;uniform vec2 uD;void main(){vec3 c=texture2D(tA,vUv).rgb*.1964;
  c+=(texture2D(tA,vUv+uD*1.411).rgb+texture2D(tA,vUv-uD*1.411).rgb)*.2969;c+=(texture2D(tA,vUv+uD*3.294).rgb+texture2D(tA,vUv-uD*3.294).rgb)*.0945;
  c+=(texture2D(tA,vUv+uD*5.176).rgb+texture2D(tA,vUv-uD*5.176).rgb)*.0104;gl_FragColor=vec4(c,1.);}`, { tA: { value: null }, uD: { value: new THREE.Vector2() } })

/** Contact shading (r), light hanging in the air (g) and distance (b), at half size.
 *  The first comes from how close surfaces crowd round each point; the second walks the line of sight and asks the shadow map which parts are lit. */
export const airPass = (n: number, m: number) => new Pass(`uniform sampler2D tD;uniform highp sampler2DShadow tS;uniform mat4 uIP,uIV,uSM;uniform vec2 uPx,uAO;uniform vec4 uHaze;uniform vec3 uL;uniform float uH;
vec3 P(vec2 uv){vec4 p=uIP*vec4(vec3(uv,texture2D(tD,uv).x)*2.-1.,1.);return p.xyz/p.w;}
void main(){
  float z=texture2D(tD,vUv).x;vec3 p=P(vUv);float far=step(.99999,z);
  float j=floor(mod(gl_FragCoord.x,4.))*.25+floor(mod(gl_FragCoord.y,4.))*.0625;
  float ao=1.,lit=0.;
  if(far<.5&&uAO.y>0.){
    vec3 r=P(vUv+vec2(uPx.x,0.))-p,l=p-P(vUv-vec2(uPx.x,0.)),u=P(vUv+vec2(0.,uPx.y))-p,d=p-P(vUv-vec2(0.,uPx.y));
    vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
    float R=uAO.x,s=min(R*uH/-p.z,.16),o=0.;
    for(int i=0;i<${n};i++){float a=(float(i)+.5+j)/${n}.5;float w=float(i)*2.399963+j*6.2831853;
      vec3 q=(P(vUv+vec2(cos(w)*uPx.x/uPx.y,sin(w))*a*a*s)-p)/R;float v=dot(q,q),f=max(1.-v,0.);o+=f*f*max((dot(q,n)-.02-.0015*-p.z)/(v+.012),0.);}
    ao=clamp(1.-o*uAO.y*2.2/${n}.,0.,1.);
  }
  if(uHaze.x>0.){
    vec3 a=uIV[3].xyz,b=(uIV*vec4(p,1.)).xyz,v=b-a;float D=min(length(v),uHaze.y);v=normalize(v);
    float c=dot(v,uL),g=.62,ph=.28+(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.36;
    for(int i=0;i<${m};i++){float t=D*(float(i)+j)/${m}.;vec3 w=a+v*t;vec4 sc=uSM*vec4(w,1.);
      vec2 e=abs(sc.xy-.5);float in_=smoothstep(.5,.42,max(e.x,e.y));float s=in_>0.?textureLod(tS,vec3(sc.xy,sc.z-.001),0.):0.;
      lit+=mix(uHaze.z,s,in_)*exp(-max(w.y,0.)*uHaze.w);}
    lit=lit/${m}.*(1.-exp(-uHaze.x*D))*ph;
  }
  gl_FragColor=vec4(ao,lit,-p.z,1.);
}`, { tD: { value: null }, tS: { value: null }, uIP: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uSM: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uAO: { value: new THREE.Vector2() }, uHaze: { value: new THREE.Vector4() }, uL: { value: new THREE.Vector3() }, uH: { value: 1 } })

/** Averages the 4 by 4 pattern of the pass above without crossing an edge. */
export const airBlur = () => new Pass(`uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=texture2D(tA,vUv).rgb;float W=0.;vec2 s=vec2(0.);
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec3 q=texture2D(tA,vUv+(vec2(float(x),float(y))-1.5)*uPx).rgb;float w=max(.0005,1.-abs(q.b-c.b)/(c.b*.03+.01));s+=q.rg*w;W+=w;}
  gl_FragColor=vec4(s/W,c.b,1.);}`, { tA: { value: null }, uPx: { value: new THREE.Vector2() } })

/** The camera. One set of samples serves both the lens (focus) and the shutter (motion), then the air and the print are laid over. */
export const lensPass = (n: number) => new Pass(`uniform sampler2D tA,tD,tO;uniform mat4 uIVP,uPVP;uniform vec2 uPx,uDof;uniform vec3 uE,uMove,uB0,uB1,uHC,uSh,uLi,uTone;uniform float uShut,uAsp;uniform vec2 uNF;
float Z(vec2 u){float d=texture2D(tD,u).x*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
float coc(float z){return clamp(uDof.x*(z-uDof.y)/z,-1.,1.)*.0105;}
void main(){
  float d=texture2D(tD,vUv).x,z=Z(vUv);vec4 w=uIVP*vec4(vec3(vUv,d)*2.-1.,1.);vec3 W=w.xyz/w.w;
  vec3 b=step(uB0,W)*step(W,uB1);float still=b.x*b.y*b.z;
  vec4 q=uPVP*vec4(W-uMove*(1.-still),1.);vec2 vel=(vUv-(q.xy/q.w*.5+.5))*uShut;float L=length(vel);if(q.w<=0.)vel=vec2(0.);else vel*=min(1.,.022/max(L,1e-6));
  float c=abs(coc(z));vec3 col=texture2D(tA,vUv).rgb;
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(c>uPx.y*.6||L>uPx.y*.8){float N=1.;vec3 s=col;float C=max(c,0.);
    for(int i=0;i<${n};i++){float f=(float(i)+.5)/${n}.;float a=float(i)*2.399963+j*6.2831853;vec2 o=vec2(cos(a)/uAsp,sin(a))*sqrt(f)*C+vel*(fract(f*7.+j)-.5);
      vec2 u=clamp(vUv+o,.001,.999);float zz=Z(u),cc=abs(coc(zz));float k=zz<z-.03*z?smoothstep(0.,1.,(cc+length(vel)*.5+uPx.y*.3)/(length(o)+1e-5)):1.;
      vec3 t=min(texture2D(tA,u).rgb,vec3(24.));k/=1.+max(t.r,max(t.g,t.b))*.12;s+=t*k;N+=k;}
    col=s/N;}
  vec3 air=texture2D(tO,vUv).rgb;
  float l=max(col.r,max(col.g,col.b));float ao=mix(air.r,1.,smoothstep(.75,2.4,l));if(d>.99999)ao=1.;
  col*=mix(vec3(ao),vec3(1.),(1.-ao)*.12*clamp(col*1.6,0.,1.));
  col=col*(1.-.35*clamp(air.g,0.,1.))+uHC*air.g;
  col*=uTone.x;l=dot(col,vec3(.2126,.7152,.0722));
  col=mix(vec3(l),col,uTone.z);col*=mix(uSh,uLi,smoothstep(.02,.65,l));
  col=.18*pow(max(col,vec3(0.))/.18,vec3(uTone.y));
  gl_FragColor=vec4(col,1.);
}`, {
  tA: { value: null }, tD: { value: null }, tO: { value: null }, uIVP: { value: new THREE.Matrix4() }, uPVP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uDof: { value: new THREE.Vector2() }, uE: { value: new THREE.Vector3() },
  uMove: { value: new THREE.Vector3() }, uB0: { value: new THREE.Vector3() }, uB1: { value: new THREE.Vector3() }, uHC: { value: new THREE.Color() }, uSh: { value: new THREE.Color() }, uLi: { value: new THREE.Color() }, uTone: { value: new THREE.Vector3(1, 1, 1) }, uShut: { value: 0 }, uAsp: { value: 1 }, uNF: { value: new THREE.Vector2() },
})

/** Last step: glow, lens fall-off, a film curve, the chosen look, sRGB, grain. */
const HEAD = `
uniform sampler2D tA,tG,tH;uniform float uLook,uAsp,uSeed;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// a short toe, a straight middle, a long shoulder
vec3 film(vec3 x){const float m=.22,a=1.04;vec3 t=m*pow(x/m,vec3(1.18)),l=m+a*(x-m);float S0=.53,S1=m+a*(S0-m),C=a/(1.-S1);vec3 s=1.-(1.-S1)*exp(-C*(x-S0));
  vec3 w0=1.-smoothstep(0.,m,x),w2=step(S0,x);return t*w0+l*(1.-w0)*(1.-w2)+s*w2;}
`
const PRINT = `
  c+=texture2D(tG,vUv).rgb*.24+texture2D(tH,vUv).rgb*.3;
  vec2 q=(vUv-.5)*vec2(uAsp/max(uAsp,1.),1.);c*=1.-.32*smoothstep(.25,1.05,dot(q,q)*2.2);
  float p=max(c.r,max(c.g,c.b))+1e-5;vec3 a=film(c),h=c/p*film(vec3(p)).x;c=mix(a,h,.45);
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  float l=dot(c,vec3(.2126,.7152,.0722));
  if(uLook>1.5)c=vec3(l)*vec3(1.012,1.,.975);
  else if(uLook>.5){vec3 g=mix(vec3(l),c,.72)+mix(vec3(-.022,.012,.03),vec3(.045,.008,-.05),smoothstep(.1,.85,l));c=g+(l-dot(g,vec3(.2126,.7152,.0722)));}
  // grain sits in the middle tones, as on film, and is a little coarser than a pixel
  vec2 gp=gl_FragCoord.xy+uSeed*vec2(37.,17.);float g=hh(gp)+hh(floor(gp*.5)+91.)-1.;l=clamp(l,0.,1.);
  c+=g*(.008+.034*sqrt(l)*(1.-l)*(1.-.35*l))+(hh(gp+7.)-.5)/255.;
`
export const outPass = () => new Pass(`${HEAD}void main(){vec3 c=texture2D(tA,vUv).rgb;${PRINT}  gl_FragColor=vec4(c,1.);
}`, { tA: { value: null }, tG: { value: null }, tH: { value: null }, uLook: { value: 0 }, uAsp: { value: 1 }, uSeed: { value: 0 } })

/** How many pieces of glass may be on screen at once. */
const PANES = 16
/** The buttons: only their own points are drawn again, with the picture bent and softened as thick glass would, then printed like the rest. */
export class GlassPass {
  lit = new THREE.Vector2()
  private met = false
  private scene = new THREE.Scene()
  private geo = new THREE.InstancedBufferGeometry()
  private a = ['aBox', 'aFit', 'aWave'].map(() => new THREE.InstancedBufferAttribute(new Float32Array(PANES * 4), 4).setUsage(THREE.DynamicDrawUsage))
  constructor(print: Pass, private size = new THREE.Vector2(1, 1)) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); this.geo.setIndex([0, 2, 1, 1, 2, 3])
    ;['aBox', 'aFit', 'aWave'].forEach((n, i) => this.geo.setAttribute(n, this.a[i]))
    const m = new THREE.ShaderMaterial({
      uniforms: { ...print.u, uSize: { value: size }, uLit: { value: this.lit } }, depthTest: false, depthWrite: false, transparent: true,
      vertexShader: `attribute vec4 aBox,aFit,aWave;uniform vec2 uSize;varying vec2 vP;varying vec4 vBox,vFit,vWave;
        void main(){vBox=aBox;vFit=aFit;vWave=aWave;vP=aBox.xy+position.xy*aBox.zw;vec2 q=vP/uSize;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}`,
      fragmentShader: `precision highp float;varying vec2 vP;varying vec4 vBox,vFit,vWave;uniform vec2 uSize,uLit;${HEAD}
        // the corner is the one style.css has: |x|^n+|y|^n, brought back to a distance by its slope
        float box(vec2 p){vec2 h=vBox.zw*.5,q=abs(p-vBox.xy-h)-h+vFit.x,o=max(q,1e-3);float N=vFit.z,l=pow(pow(o.x,N)+pow(o.y,N),1./N);
          vec2 s=pow(o/l,vec2(N-1.));return (l-vFit.x)/max(length(s),.5)+min(max(q.x,q.y),0.);}
        void main(){
          float d=box(vP);if(d>.7)discard;
          vec2 n=vec2(box(vP+vec2(1.,0.))-box(vP-vec2(1.,0.)),box(vP+vec2(0.,1.))-box(vP-vec2(0.,1.)));n/=max(length(n),1e-3);
          float deep=min(vBox.z,vBox.w)*.5,e=clamp(1.+d/(deep*.8),0.,1.),bend=e*e*e;
          // the rim is a steep slope and throws the picture inwards; the flat middle only enlarges it a little
          vec2 mid=vBox.xy+vBox.zw*.5,at=mid+(vP-mid)*vec2(1.-5./max(vBox.z,60.),.93)-n*bend*deep*1.15;
          vec2 w=vP-vWave.xy;float far=length(w),T=vWave.z,front=T*(max(vBox.z,vBox.w)*.7+70.);
          float ring=T<1.?sin((far-front)*.19)*exp(-pow((far-front)/26.,2.))*pow(1.-T,1.5):0.;at+=w/max(far,1.)*ring*17.;
          // the colours part a little on the slope, and the taps that soften the picture carry them
          vec3 c=vec3(0.),sum=vec3(0.);float R=3.+min(deep*.16,5.),j=hh(gl_FragCoord.xy)*6.283;
          for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=float(i)*2.4+j,s=f*2.-1.;vec2 o=vec2(cos(a),sin(a))*sqrt(f)*R;
            vec3 k=vec3(1.+s*.8*bend,1.,1.-s*.8*bend);vec2 q=(at+o+n*s*bend*7.)/uSize;c+=min(texture2D(tA,vec2(q.x,1.-q.y)).rgb,vec3(6.))*k;sum+=k;}
          c/=sum;float lum=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(lum),c,1.3),0.);
          // light from the pointer's side runs along the rim, and comes out again on the far side
          float edge=smoothstep(-5.,-.5,d),lit=dot(n,normalize(uLit+vec2(-.35,-1.1)));
          c+=vec3(1.,.97,.92)*(edge*(.55*pow(max(lit,0.),2.)+.28*pow(max(-lit,0.),3.))+max(ring,0.)*.3)*(.25+lum);
          vec2 vUv=vec2(vP.x,uSize.y-vP.y)/uSize;${PRINT}
          gl_FragColor=vec4(c,vFit.y*(1.-smoothstep(-.7,.7,d)));}`,
    })
    const o = new THREE.Mesh(this.geo, m); o.frustumCulled = false
    this.scene.add(o)
  }
  render(r: THREE.WebGLRenderer, panes: Pane[], w: number, h: number) {
    const n = Math.min(PANES, panes.length)
    // the first call goes through even with nothing to draw, so the rehearsal gets this ready as well
    if (!n && this.met) return
    this.met = true
    panes.slice(0, n).forEach((p, i) => { this.a[0].setXYZW(i, p.x, p.y, p.w, p.h); this.a[1].setXYZW(i, p.r, p.k, p.n, 0); this.a[2].setXYZW(i, p.wx, p.wy, p.age, 0) })
    this.a.forEach((a) => (a.needsUpdate = true))
    this.geo.instanceCount = n; this.size.set(w, h)
    const clear = r.autoClear
    r.autoClear = false; r.setRenderTarget(null); r.render(this.scene, flat); r.autoClear = clear
  }
}

/** The ways in. Each one belongs to the place it opens, and runs exactly with `p`: 0 is the old place, 1 the new. */
const WAYS: Record<string, string> = {
  // The cabin sinks into the cloud: it streams up past the glass, closes, and thins over the lake.
  descend: `vec2 q=vec2(uv.x*asp,uv.y);float s=p*1.9;vec2 r=q*1.5+vec2(0.,-s);vec2 e=vec2(fbm(r+vec2(1.7,9.2)),fbm(r*1.1+vec2(8.3,2.8)));float n=fbm(r+e*.32)*.5+.5,m=fbm(q*3.1+e*.5+vec2(4.,-s*2.3))*.5+.5;
    float w=clamp(n*.72+m*.28,0.,1.),c=smoothstep(0.,.46,p)*smoothstep(1.,.54,p);
    float lift=p<.5?(1.-uv.y)*.34*c:uv.y*.22*c;float k=smoothstep((1.-w)*.6,(1.-w)*.6+.4,c+lift*(1.-c));
    vec3 a=A(uv-vec2(0.,.30*p*p)),b=B(uv+vec2(0.,.12*(1.-p)*(1.-p)));
    float lit=smoothstep(.2,.85,w+uv.y*.3);vec3 fog=mix(mix(vec3(.50,.47,.52),vec3(1.0,.80,.66),lit),mix(vec3(.55,.58,.60),vec3(.80,.79,.77),lit),smoothstep(.2,.75,p));
    return mix(p<.5?a:b,fog,k);`,
  // Mist gathers and thins again.
  mist: `float n=fbm(uv*vec2(asp,1.)*1.6+vec2(p*.7,0.))*.5+.5;float k=smoothstep(n*.55,n*.55+.45,p);
    vec3 c=mix(A(uv+vec2(n-.5,0.)*.03*p),B(uv-vec2(n-.5,0.)*.03*(1.-p)),k);
    float f=sin(p*PI);return mix(c,vec3(.72,.74,.76),f*f*.55*smoothstep(.1,.9,n));`,
  // Slats of a blind turn over, one after another from the top.
  blinds: `const float N=13.;float y=(1.-uv.y)*N,r=floor(y),l=fract(y)-.5;
    float q=smoothstep(0.,1.,clamp(p*1.75-r/N*.75,0.,1.));float a=q*PI*.5,c=cos(a),s=sin(a);
    float e=fwidth(y);float on=1.-smoothstep(c*.5-e*.5,c*.5+e*.5,abs(l));if(q<=0.)on=1.;if(q>=1.)on=0.;
    vec3 slat=A(vec2(uv.x,1.-(r+.5+clamp(l/max(c,.02),-.5,.5))/N))*(1.-.45*s)+vec3(.05)*s*smoothstep(.1,-.5,l);
    float sh=smoothstep(.22,0.,abs(l)-c*.5)*(1.-q);
    return mix(B(uv)*(1.-.5*sh),slat,on);`,
  // Three radio waves cross the picture. The new place is behind the last one.
  rings: `vec2 o=vec2(.7,.42),d=(uv-o)*vec2(asp,1.);float r=length(d),M=length(vec2(asp*.7,.58))+.5;
    float R=p*p*(3.-2.*p)*(M+.36)-.02;float w=0.;for(int i=0;i<3;i++){float x=(r-R+float(i)*.17)/.045;w+=x*exp(-x*x)*(1.-float(i)*.25);}
    float live=smoothstep(0.,.06,p)*smoothstep(1.,.9,p);vec2 g=d/max(r,1e-4)*w*.022*live/vec2(asp,1.);
    float k=smoothstep(.004,-.004,r-R+.34);
    vec3 c=mix(A(uv-g),B(uv-g),k);float t=(r-R)/.006;
    return c*(1.+w*.35*live)+vec3(1.,.16,.1)*.5*exp(-t*t)*live;`,
  // You drive at the mouth of a tunnel until it is all there is.
  arch: `float z=exp2(p*5.2)-1.;vec2 c=vec2(.5,.36),d=(uv-c)*vec2(asp,1.);float s=z*.055+1e-4;vec2 q=d/s;
    float D=q.y>0.?length(q)-1.:max(abs(q.x)-1.,-q.y-.55);float px=1.5/(900.*s);
    vec3 a=A(c+(uv-c)*(1.-.22*p*p));vec3 b=B(c+(uv-c)*mix(1.5,1.,smoothstep(0.,1.,p)));
    float rim=smoothstep(.2+px,.2,D);vec3 stone=vec3(.055,.056,.06)*(1.+.5*smoothstep(.0,.2,D));
    float seg=q.y>0.?abs(fract(atan(q.y,q.x)*13./PI)-.5):abs(fract(q.y*3.)-.5);stone*=.75+.25*smoothstep(.47,.42,seg);
    a*=1.-.5*exp(-max(D-.2,0.)*5.)*smoothstep(0.,.1,p);
    vec3 r=mix(a,stone,rim*smoothstep(0.,.03,p));return mix(r,b*(1.-.6*exp(D*5.)*(1.-p)),smoothstep(px,-px,D)*smoothstep(0.,.02,p));`,
  // The light at the end of the tunnel opens and your eyes adjust.
  light: `vec2 d=(uv-vec2(.5,.45))*vec2(asp,1.);float r=length(d);float R=pow(p,1.6)*2.1;
    float k=smoothstep(R,R-.35-.5*p,r)*smoothstep(0.,.08,p);if(p>=1.)k=1.;
    float e=sin(PI*pow(p,.8));vec3 g=vec3(1.05,.93,.74);
    vec3 a=A(uv-(uv-.5)*.12*p*p);vec3 b=B(uv+(uv-.5)*.1*(1.-p)*(1.-p));
    return mix(a,b*(1.+e*.7),k)+g*e*e*exp(-abs(r-R*.72)*(3.4-1.6*p))*.95;`,
  // Seven blades sweep round and push the old place aside.
  fan: `vec2 d=(uv-.5)*vec2(asp,1.);float r=length(d);float e=p*p*(3.-2.*p);float a=atan(d.y,d.x)+r*1.5-e*2.6;
    float s=a*7./(2.*PI),f=fract(s);float w=max(fwidth(d.x)*7./(6.283*max(r,.02)),1e-3);
    float k=smoothstep(e*1.02+w,e*1.02-w,f+w)*step(.0001,p);if(p>=1.)k=1.;
    float sh=exp(-max(f-e,0.)*9.)*step(0.001,p)*(1.-e);float hi=smoothstep(.05,0.,abs(f-e))*(1.-e)*e;
    vec3 o=A(.5+(uv-.5)*(1.+.0*e));return mix(o*(1.-.7*sh),B(uv)*(1.-.35*smoothstep(.25,0.,e-f)*(1.-e)),k)+vec3(.06)*hi;`,
  // An equalizer fills up until it is the picture.
  bars: `float N=floor(18.*max(asp,.6)+.5),x=uv.x*N,i=floor(x),l=fract(x)-.5;float e=p*p*(3.-2.*p);
    float n=snoise(vec2(i*.37,p*2.6+3.))*.5+.5,m=snoise(vec2(i*.11+9.,p*1.1))*.5+.5;
    float h=e*1.14-.07+(n*.5+m*.5-.4)*1.5*e*(1.-e)*1.3;float rad=.5*asp/N;float y=uv.y-(h-rad);
    vec2 q=vec2(l*asp/N,max(y,0.));float D=length(q)-rad*mix(.86,1.02,smoothstep(.75,1.,p));float px=.0012;
    float k=smoothstep(px,-px,D);if(p>=1.)k=1.;if(p<=0.)k=0.;
    return mix(A(uv)*(1.-.4*exp(-max(D,0.)*26.)*sin(p*PI)),B(uv)*(1.+.25*smoothstep(-.02,0.,D)*(1.-p)),k);`,
  // The film slips in the gate: one jump, a catch, then the next frame.
  gate: `float e=p<.42?.18*smoothstep(0.,.42,p):p<.52?.18:.18+.82*smoothstep(.52,1.,p);float G=.16,y=uv.y-e*(1.+G);
    float x=(uv.x-.5)*asp,wv=sin(p*41.)*.0025*sin(p*PI);x+=wv;float on=smoothstep(0.,.08,p)*smoothstep(1.,.92,p);
    bool nw=y<-G*.5;float fy=nw?y+1.+G:y;vec2 b=vec2(asp*.5-.075*on,.5-.012*on),q=abs(vec2(x,fy-.5))-b+.04*on;
    float D=length(max(q,0.))+min(max(q.x,q.y),0.)-.04*on;vec3 pic=nw?B(vec2(x/asp+.5,fy)):A(vec2(x/asp+.5,fy));
    float hy=fract(y*(7./(1.+G)))-.5;vec2 h=abs(vec2(abs(x)-(asp*.5-.036),hy*(1.+G)/7.))-vec2(.013,.022);float H=length(max(h,0.))-.006;
    vec3 film=vec3(.012,.009,.007)+vec3(.9,.8,.62)*smoothstep(.0015,-.0015,H);
    float inside=smoothstep(.0015,-.0015,D);if(on<=0.)inside=1.;return mix(film,pic,inside);`,
  // Water runs down the glass and takes the old place with it.
  rivulets: `vec2 q=vec2(uv.x*asp,uv.y);float f=1.06-p*1.14+.02*snoise(vec2(q.x*1.1,2.)),live=smoothstep(0.,.05,p)*smoothstep(1.,.95,p);
    float D=f-q.y,C=.115,n0=floor(q.x/C);
    for(int i=-2;i<=2;i++){float n=n0+float(i),h=hash1(n+4.),g=hash1(n+31.);float R=mix(.016,.034,g),e=f-(.05+.62*h*h)*4.*p*(1.-p);
      vec2 c=vec2((n+.5+(hash1(n+17.)-.5)*.6)*C,clamp(q.y,e,f+.2));float k=R*(1.+.35*smoothstep(.08,0.,q.y-e));float d=length(q-c)-k;float m=clamp(.5+.5*(D-d)/.05,0.,1.);D=mix(D,d,m)-.05*m*(1.-m);}
    vec2 G=vec2(dFdx(D),dFdy(D));G/=max(length(G),1e-6);float rim=smoothstep(-.034,0.,D)*step(D,0.);
    float k=smoothstep(.0015,-.0015,D);if(p<=0.)k=0.;if(p>=1.)k=1.;
    vec3 i=B(uv-G*rim*rim*.05*live/vec2(asp,1.));float li=dot(G,normalize(vec2(-.5,.85)));
    i=i*(1.-.35*rim*live*smoothstep(.2,-1.,li))+vec3(.5)*pow(max(li,0.),6.)*rim*rim*live;
    return mix(A(uv)*(1.-.28*exp(-max(D,0.)*42.)*live),i,k);`,
  // The page lifts at the corner and turns over.
  page: `float tilt=.22*(1.-p);float e=p*p*(3.-2.*p);float X=uv.x+(uv.y-.5)*tilt/asp;float c=mix(1.+tilt/asp+.02,-.03-tilt,e);
    float m=2.*c-X;float R=.07;float back=step(X,c)*step(m,1.+(uv.y-.5)*tilt/asp+.0)*step(1e-4,p);
    if(X>c){float d=(X-c);return B(uv)*(1.-.55*exp(-d*9.)*(1.-e));}
    if(back>.5){float d=(c-X);vec3 pg=vec3(.80,.765,.69);vec3 g=A(vec2(clamp(m,0.,1.),uv.y));float l=dot(g,vec3(.3,.6,.1));pg*=.93+.07*clamp(l,0.,1.);
      float s=clamp(d/R,0.,1.);pg*=mix(.45,1.,sqrt(s*(2.-s)));pg*=1.+.12*exp(-pow((d-R*1.1)/.03,2.));return pg;}
    float ed=(2.*c-1.)-X;return A(uv)*(1.-.5*exp(-max(ed,0.)*16.)*smoothstep(0.,.1,p));`,
  // Every key on a board is pressed once, and comes up as the new place.
  keys: `float N=floor(11.*max(asp,.7)/1.6+.5);vec2 cell=vec2(N,floor(N/asp+.5));float row=floor(uv.y*cell.y);vec2 u=vec2(uv.x*cell.x+(row-floor(row*.5)*2.)*.0,uv.y*cell.y);
    vec2 i=floor(u),l=fract(u)-.5;float dl=(length((i+.5)/cell-vec2(.1,0.))/1.4)*.8+hash2(i)*.2;
    float q=clamp((p*1.5-dl*.5)/1.,0.,1.);q=clamp((q-.0)*1.,0.,1.);float d=sin(q*PI);d=d*d*(3.-2.*d);
    float s=1.-.17*d;vec2 sz=vec2(asp/cell.x,1./cell.y);vec2 P=l*sz/s;vec2 h=sz*.5;float r=.16*min(sz.x,sz.y)*d;vec2 g=abs(P)-h+r;
    float D=length(max(g,0.))+min(max(g.x,g.y),0.)-r;vec2 su=(i+.5+l/s)/cell;vec3 c=q<.5?A(su):B(su);
    c*=1.-.3*d;c+=vec3(.08)*d*smoothstep(-.012,0.,D)*smoothstep(-.2,.5,l.y);float k=d<.002?1.:smoothstep(.0015,-.0015,D);
    return mix(vec3(.012,.013,.016),c,k);`,
  // The waterline comes up past your eyes.
  waterline: `float x=uv.x*asp;float live=smoothstep(0.,.08,p)*smoothstep(1.,.92,p);
    float y=p*1.12-.06+(sin(x*3.1+p*9.)*.008+sin(x*7.3-p*13.)*.004)*live;float D=uv.y-y;
    vec3 a=A(uv);float dep=max(-D,0.);vec2 rf=vec2(sin(uv.y*46.+p*22.+x*3.)*.006*exp(-dep*5.),.02*exp(-dep*14.))*live;
    vec3 b=B(uv+rf);b=mix(b,b*vec3(.55,.8,.9),.5*exp(-dep*5.)*live);
    float k=smoothstep(.0012,-.0012,D);if(p<=0.)k=0.;if(p>=1.)k=1.;
    vec3 m=mix(A(vec2(uv.x,2.*y-uv.y)),vec3(1.),.12);b=mix(b,m,exp(-dep*70.)*.8*live);
    return mix(a*(1.-.2*exp(-max(D,0.)*30.)*live),b,k)+vec3(.5,.55,.58)*exp(-pow(D/.0022,2.))*live;`,
  // The list opens as a circle around the button that asked for it; its edge bends the picture like the rim of a lens.
  circle: `vec2 v=(uv-uO)*vec2(asp,1.);float r=length(v),R=p*1.04*length(max(uO,1.-uO)*vec2(asp,1.)),d=r-R,e=exp(-pow(d*9.,2.))*sin(PI*p);
    vec2 n=v/max(r,1e-4)/vec2(asp,1.);vec3 b=B(uv-n*.05*e);return mix(A(uv+n*.02*e),b,smoothstep(.0015,-.0015,d));`,
  // Reduced motion: a plain cross-fade.
  fade: `return mix(A(uv),B(uv),p);`,
}
export type Way = keyof typeof WAYS

const made = new Map<string, Pass>()
export function way(id: string) {
  let w = made.get(id)
  if (!w) {
    w = new Pass(`uniform sampler2D tA,tB;uniform float uP,uAsp;uniform vec2 uO;const float PI=3.14159265;${NOISE}
vec3 A(vec2 u){return texture2D(tA,clamp(u,0.,1.)).rgb;}vec3 B(vec2 u){return texture2D(tB,clamp(u,0.,1.)).rgb;}
vec3 go(vec2 uv,float p,float asp){${WAYS[id]}}
void main(){gl_FragColor=vec4(go(vUv,uP,uAsp),1.);}`, { tA: { value: null }, tB: { value: null }, uP: { value: 0 }, uAsp: { value: 1 }, uO: { value: new THREE.Vector2(0.5, 0.5) } })
    made.set(id, w)
  }
  return w
}
