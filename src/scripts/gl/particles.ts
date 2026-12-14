import * as THREE from 'three';
import { NOISE } from './dissolve';

// GPU particle morph between Ayush's models.
// Each model's surface is sampled once in a Web Worker (area-weighted), and the vertex shader
// moves every point from shape to shape with its own delay and a noise-driven drift,
// so the product breaks apart and re-forms as the visitor scrolls.

const tint = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes('gold')) return new THREE.Color(0xe0b36a);
  if (n.includes('diamond') || n.includes('glass')) return new THREE.Color(0xf4efe6);
  if (n.includes('liquid') || n.includes('amber')) return new THREE.Color(0xd98a3c);
  if (n.includes('outsole') || n.includes('lattice') || n.includes('insole') || n.includes('thread')) return new THREE.Color(0xe9e2d4);
  return new THREE.Color(0x8a7f72);
};

// Gathers each model's meshes (vertices, indices, matrix into the group's scaled space) for the sampler worker.
function collect(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const scaleOnly = new THREE.Matrix4().makeScale(group.scale.x, group.scale.y, group.scale.z);
  const out: { pos: Float32Array; index: Uint32Array | Uint16Array | null; m: number[]; color: [number, number, number] }[] = [];
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.lensLayer) return;
    const attr = mesh.geometry.attributes.position;
    const pos = new Float32Array(attr.count * 3);
    for (let i = 0; i < attr.count; i++) { pos[i * 3] = attr.getX(i); pos[i * 3 + 1] = attr.getY(i); pos[i * 3 + 2] = attr.getZ(i); }
    const idx = mesh.geometry.index;
    const index = idx ? (idx.array as Uint16Array | Uint32Array).slice(0, idx.count) : null;
    const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld).premultiply(scaleOnly);
    const c = tint(mesh.userData.matName ?? '');
    out.push({ pos, index, m: m.elements.slice(), color: [c.r, c.g, c.b] });
  });
  return out;
}

// Runs the sampling in a Web Worker; resolves with one {pos, col} per model.
function sampleAll(groups: THREE.Group[], count: number) {
  const models = groups.map(collect);
  const worker = new Worker(new URL('./sampler.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<{ pos: Float32Array; col: Float32Array }[]>((resolve, reject) => {
    worker.onmessage = (e) => { resolve(e.data); worker.terminate(); };
    worker.onerror = (e) => { reject(e); worker.terminate(); };
    worker.postMessage({ models, count }, models.flat().flatMap((x) => [x.pos.buffer, ...(x.index ? [x.index.buffer] : [])]));
  });
}

export async function makeParticles(groups: THREE.Group[], count: number) {
  const geo = new THREE.BufferGeometry();
  const shapes = await sampleAll(groups, count);
  geo.setAttribute('position', new THREE.BufferAttribute(shapes[0].pos, 3));
  shapes.forEach((s, i) => {
    geo.setAttribute(`aP${i}`, new THREE.BufferAttribute(s.pos, 3));
    geo.setAttribute(`aC${i}`, new THREE.BufferAttribute(s.col, 3));
  });
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) rnd[i] = Math.random();
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);

  const uniforms = {
    uMorph: { value: 0 },
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uSize: { value: 2.2 },
    uPixel: { value: Math.min(devicePixelRatio, 2) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aP0; attribute vec3 aP1; attribute vec3 aP2;
      attribute vec3 aC0; attribute vec3 aC1; attribute vec3 aC2;
      attribute float aRand;
      uniform float uMorph; uniform float uTime; uniform float uSize; uniform float uPixel;
      varying vec3 vColor; varying float vGlow;
      ${NOISE}
      float ease(float t){ return t < 0.5 ? 4.0*t*t*t : 1.0 - pow(-2.0*t + 2.0, 3.0) / 2.0; }
      void main(){
        float d = aRand * 0.35;
        float t1 = ease(clamp((uMorph - d) / 0.65, 0.0, 1.0));
        float t2 = ease(clamp((uMorph - 1.0 - d) / 0.65, 0.0, 1.0));
        vec3 p = mix(mix(aP0, aP1, t1), aP2, t2);
        vColor = mix(mix(aC0, aC1, t1), aC2, t2);
        float drift = sin(3.14159 * t1) + sin(3.14159 * t2);
        vec3 q = p * 0.9 + vec3(uTime * 0.12);
        vec3 n = vec3(snoise(q), snoise(q + 17.3), snoise(q + 41.7));
        p += n * drift * 0.55 + vec3(0.0, 0.25, 0.0) * drift * (aRand - 0.5);
        p += n * 0.006;
        vGlow = drift;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPixel * (0.55 + aRand * 0.9) * (6.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor; varying float vGlow;
      void main(){
        float r = length(gl_PointCoord - 0.5);
        if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r);
        gl_FragColor = vec4(vColor * (0.55 + vGlow * 0.35), a * uOpacity);
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, uniforms };
}
