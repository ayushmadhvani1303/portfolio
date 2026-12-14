import * as THREE from 'three';

// WebGL layer for the work grid: each cover image is redrawn on a GPU plane that sits exactly
// over its DOM box. Planes bend with scroll speed and ripple and zoom under the cursor.
const vert = /* glsl */ `
uniform float uVelocity; uniform float uHover; uniform vec2 uMouse; uniform float uTime;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec3 p = position;
  float bend = sin(uv.x * 3.14159) * uVelocity;
  p.y += bend;
  float d = distance(uv, uMouse);
  p.z += uHover * sin(d * 18.0 - uTime * 4.0) * 6.0 * (1.0 - smoothstep(0.0, 0.6, d));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const frag = /* glsl */ `
uniform sampler2D uTex; uniform vec2 uPlane; uniform vec2 uImage; uniform float uHover; uniform vec2 uMouse; uniform float uVelocity;
varying vec2 vUv;
vec2 cover(vec2 uv){
  vec2 r = vec2(min((uPlane.x/uPlane.y)/(uImage.x/uImage.y),1.0), min((uPlane.y/uPlane.x)/(uImage.y/uImage.x),1.0));
  return vec2(uv.x*r.x+(1.0-r.x)*0.5, uv.y*r.y+(1.0-r.y)*0.5);
}
void main(){
  vec2 uv = cover(vUv);
  uv = (uv - 0.5) * (1.0 - uHover * 0.06) + 0.5;
  float shift = (uHover * 0.006 + abs(uVelocity) * 0.0004) * distance(vUv, uMouse);
  vec4 c = texture2D(uTex, uv);
  c.r = texture2D(uTex, uv + vec2(shift, 0.0)).r;
  c.b = texture2D(uTex, uv - vec2(shift, 0.0)).b;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;

type Item = { el: HTMLImageElement; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; hover: number; target: number };

export function initGallery(canvas: HTMLCanvasElement, imgs: HTMLImageElement[], getVelocity: () => number) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, 1, -1000, 1000);
  const items: Item[] = [];
  const clock = new THREE.Timer();
  let vel = 0, visible = false, raf = 0;

  const add = (el: HTMLImageElement) => {
    const tex = new THREE.TextureLoader().load(el.currentSrc || el.src, (t) => {
      const img = t.image as HTMLImageElement;
      mat.uniforms.uImage.value.set(img.width, img.height);
      el.classList.add('is-gl');
      mesh.visible = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, side: THREE.DoubleSide,
      uniforms: { uTex: { value: tex }, uPlane: { value: new THREE.Vector2(1, 1) }, uImage: { value: new THREE.Vector2(1, 1) },
        uHover: { value: 0 }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uVelocity: { value: 0 }, uTime: { value: 0 } },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 32, 32), mat);
    mesh.visible = false;
    scene.add(mesh);
    const item: Item = { el, mesh, hover: 0, target: 0 };
    const host = el.closest('a') ?? el;
    host.addEventListener('pointerenter', () => (item.target = 1));
    host.addEventListener('pointerleave', () => (item.target = 0));
    host.addEventListener('pointermove', (e: Event) => {
      const pe = e as PointerEvent;
      const r = el.getBoundingClientRect();
      mat.uniforms.uMouse.value.set((pe.clientX - r.left) / r.width, 1 - (pe.clientY - r.top) / r.height);
    });
    items.push(item);
  };
  imgs.forEach((el) => (el.complete && el.naturalWidth ? add(el) : el.addEventListener('load', () => add(el), { once: true })));

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.right = innerWidth; camera.bottom = innerHeight; camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const frame = () => {
    raf = 0;
    if (!visible) return;
    clock.update(); const t = clock.getElapsed();
    vel += (Math.max(-40, Math.min(40, getVelocity())) - vel) * 0.1;
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      it.hover += (it.target - it.hover) * 0.08;
      const u = it.mesh.material.uniforms;
      it.mesh.scale.set(r.width, -r.height, 1);
      it.mesh.position.set(r.left + r.width / 2, r.top + r.height / 2, 0);
      u.uPlane.value.set(r.width, r.height);
      u.uHover.value = it.hover;
      u.uVelocity.value = vel * 0.0025;
      u.uTime.value = t;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  return {
    setVisible(v: boolean) { visible = v; canvas.classList.toggle('is-on', v); if (v && !raf) raf = requestAnimationFrame(frame); },
    dispose() {
      visible = false; if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      items.forEach((i) => { i.mesh.geometry.dispose(); i.mesh.material.uniforms.uTex.value.dispose(); i.mesh.material.dispose(); i.el.classList.remove('is-gl'); });
      renderer.dispose();
    },
  };
}
