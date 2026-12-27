/** Shared shader pieces. */
export const NOISE = /* glsl */ `
vec3 _m(vec3 x){return x-floor(x*(1./289.))*289.;}
vec2 _m(vec2 x){return x-floor(x*(1./289.))*289.;}
vec3 _p(vec3 x){return _m(((x*34.)+1.)*x);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy)),x0=v-i+dot(i,C.xx),i1=(x0.x>x0.y)?vec2(1,0):vec2(0,1);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=_m(i);
  vec3 p=_p(_p(i.y+vec3(0,i1.y,1))+i.x+vec3(0,i1.x,1));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m*=m;m*=m;
  vec3 x=2.*fract(p*C.www)-1.,h=abs(x)-.5,a0=x-floor(x+.5);
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.*dot(m,g);
}
float fbm(vec2 p){return snoise(p)*.6+snoise(p*2.03+7.1)*.28+snoise(p*4.1+3.7)*.12;}
float hash1(float n){return fract(sin(n*127.1)*43758.5453);}
`

/** The photo studio every object is lit by: softboxes over a tinted room.
 *  Used for the environment maps and, directly, for reflections in the liquid. */
export const STUDIO = /* glsl */ `
float sbox(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return 1.-smoothstep(-s,s,max(d.x,d.y));}
vec3 studio(vec3 d,vec3 tint){
  vec3 c=mix(tint*.28,tint*.95,smoothstep(-.35,.55,d.y));
  if(d.y>.02){vec2 q=d.xz/d.y;c+=vec3(1.,.98,.95)*5.*sbox(q-vec2(.25,-.35),vec2(1.05,.5),.08);
    c+=vec3(1.)*2.2*sbox(q-vec2(-.4,1.5),vec2(1.5,.14),.06);}
  if(d.x<-.05){vec2 q=d.zy/-d.x;c+=vec3(.95,.98,1.)*3.6*sbox(q-vec2(.1,.55),vec2(.28,.75),.06);}
  if(d.x>.05){vec2 q=d.zy/d.x;c+=vec3(1.,.97,.92)*2.6*sbox(q-vec2(-.35,.6),vec2(.12,.8),.05);}
  return c;
}
`

export const FULL_VERT = /* glsl */ `
varying vec2 vUv;
void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
