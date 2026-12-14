import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Film finish: soft bloom on highlights, a little grain, a vignette. The same look as the Cycles renders.
const Grain = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.018 }, uVignette: { value: 0.9 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uGrain; uniform float uVignette; varying vec2 vUv;
    float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float n = rand(vUv * 1000.0 + uTime) - 0.5; c.rgb += n * uGrain;
      float v = smoothstep(uVignette, 0.25, length(vUv - 0.5)); c.rgb *= mix(0.55, 1.0, v);
      gl_FragColor = c; }`,
};

export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, low: boolean) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (!low) composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.16, 0.4, 0.97));
  const grain = new ShaderPass(Grain);
  if (low) grain.uniforms.uGrain.value = 0;
  composer.addPass(grain);
  composer.addPass(new OutputPass());
  return { composer, grain };
}
