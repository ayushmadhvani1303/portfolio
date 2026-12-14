import * as THREE from 'three';

// Adds a noise-driven dissolve with a glowing gold edge to any built-in material.
// uniforms.uProgress: 0 = fully visible, 1 = fully dissolved.
export type DissolveUniforms = { uProgress: { value: number }; uEdge: { value: THREE.Color }; uScale: { value: number } };

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

export { NOISE };

// The X-ray lens: a screen-space circle (uLens = x, y, radius in drawing-buffer pixels).
// layer 0 = finished render, hidden inside the lens; 1 = clay, shown in the outer ring; 2 = wireframe, shown in the core.
export type LensUniforms = { uLens: { value: THREE.Vector3 } };
const LENS_TEST = [
  'if (ld < uLens.z) discard;',
  'if (ld > uLens.z || ld < uLens.z * 0.52) discard;',
  'if (ld > uLens.z * 0.52) discard;',
];

export function addDissolve(material: THREE.Material, uniforms: DissolveUniforms, lens?: { u: LensUniforms; layer: 0 | 1 | 2 }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (lens) {
      Object.assign(shader.uniforms, lens.u);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform vec3 uLens;\nvoid main() {\n  float ld = distance(gl_FragCoord.xy, uLens.xy);\n  ${LENS_TEST[lens.layer]}`);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDissolvePos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDissolvePos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uProgress; uniform vec3 uEdge; uniform float uScale; varying vec3 vDissolvePos;\n${NOISE}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float dn = snoise(vDissolvePos * uScale) * 0.5 + 0.5;
        float cut = uProgress * 1.15 - 0.075;
        if (dn < cut) discard;
        float edge = 1.0 - smoothstep(0.0, 0.06, dn - cut);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uEdge * 4.0, edge * step(0.001, uProgress));`);
  };
  material.customProgramCacheKey = () => 'dissolve' + (lens ? `-lens${lens.layer}` : '');
  material.needsUpdate = true;
}
