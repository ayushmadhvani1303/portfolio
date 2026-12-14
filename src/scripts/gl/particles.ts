import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import { NOISE } from './dissolve';

// GPU particle morph between Ayush's models.
// Each model's surface is sampled once (area-weighted, per mesh), and the vertex shader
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

function triangleArea(geo: THREE.BufferGeometry, m: THREE.Matrix4) {
  const pos = geo.attributes.position, idx = geo.index;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const count = idx ? idx.count : pos.count;
  let area = 0;
  for (let i = 0; i < count; i += 3) {
    const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(m);
    b.fromBufferAttribute(pos, i1).applyMatrix4(m);
    c.fromBufferAttribute(pos, i2).applyMatrix4(m);
    area += b.sub(a).cross(c.sub(a)).length() * 0.5;
  }
  return area;
}

// Samples `count` points over a model group, in the group's own space (its scale baked in).
function sample(group: THREE.Group, count: number) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const scaleOnly = new THREE.Matrix4().makeScale(group.scale.x, group.scale.y, group.scale.z);
  const meshes: { mesh: THREE.Mesh; m: THREE.Matrix4; area: number; color: THREE.Color }[] = [];
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.lensLayer) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld).premultiply(scaleOnly);
    meshes.push({ mesh, m, area: triangleArea(mesh.geometry, m), color: tint(mesh.userData.matName ?? '') });
  });
  const total = meshes.reduce((s, x) => s + x.area, 0) || 1;
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  let k = 0;
  meshes.forEach((x, i) => {
    const n = i === meshes.length - 1 ? count - k : Math.round((x.area / total) * count);
    if (n <= 0) return;
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(x.mesh.geometry)).build();
    for (let j = 0; j < n && k < count; j++, k++) {
      sampler.sample(p);
      p.applyMatrix4(x.m);
      pos.set([p.x, p.y, p.z], k * 3);
      col.set([x.color.r, x.color.g, x.color.b], k * 3);
    }
  });
  return { pos, col };
}

export function makeParticles(groups: THREE.Group[], count: number) {
  const geo = new THREE.BufferGeometry();
  const shapes = groups.map((g) => sample(g, count));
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
