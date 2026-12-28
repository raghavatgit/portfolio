import * as THREE from 'three'
import { low } from './kit'

/** Shadows as a real lamp or sky casts them: crisp where a thing touches the ground, wide and pale the further it stands off.
 *  Nine looks at three depths tell roughly how far away the blocker is; that sets how wide the shadow is averaged. */
const C = THREE.ShaderChunk as Record<string, string>
const soft = `
#if NUM_DIR_LIGHT_SHADOWS > 0
float softShadow(sampler2DShadow map,vec2 size,float strength,float bias,float perUnit,vec4 c){
  c.xyz/=c.w;c.z+=bias;
  if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;
  vec2 px=1./size;float phi=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
  const float U=1./59.5;float wide=min(perUnit*2.2,size.x*.03);vec3 o=vec3(0.);
  for(int i=0;i<6;i++){vec2 u=c.xy+vogelDiskSample(i,6,phi)*px*wide;o+=vec3(textureLod(map,vec3(u,c.z),0.),textureLod(map,vec3(u,c.z-.35*U),0.),textureLod(map,vec3(u,c.z-1.6*U),0.));}
  o=1.-o/6.;if(o.x<=0.)return 1.;
  float d=(.12*(o.x-o.y)+.9*max(o.y-o.z,0.)+3.4*o.z)/max(o.x,.001);
  float r=clamp(perUnit*d,1.1,size.x*.03),s=0.;
  for(int i=0;i<TAPS;i++)s+=textureLod(map,vec3(c.xy+vogelDiskSample(i,TAPS,phi)*px*r,c.z-.00004*r),0.);
  return mix(1.,s/float(TAPS),strength);
}
#endif
`.replaceAll('TAPS', '14')
if (!low) {
  const at = C.shadowmap_pars_fragment.lastIndexOf('#if NUM_SUN_LIGHT_SHADOWS > 0')
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, at) + soft + C.shadowmap_pars_fragment.slice(at)
  C.lights_fragment_begin = C.lights_fragment_begin.replaceAll('getShadow( directionalShadowMap[ i ]', 'softShadow( directionalShadowMap[ i ]')
}
