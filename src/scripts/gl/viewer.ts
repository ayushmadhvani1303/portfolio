import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { disposeScene, isLowPower, loadProduct, loader, makeRenderer, studioEnvironment } from './core';
import { clayMaterial, wireMaterial } from './materials';

// Case-study viewer: turn the real model and switch between final, clay and wireframe.
export async function initViewer(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const url = root.dataset.model!;
  const low = isLowPower();
  const renderer = makeRenderer(canvas, low);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.6, 6.5);
  const key = new THREE.DirectionalLight(0xfff1dc, 3); key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffd7a0, 2); rim.position.set(-4, 2, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.1));
  const model = await loadProduct(loader(), url, 2.6, { drop: ['Stone', 'Cove', 'Material'] });
  scene.add(model);
  const finals = new Map<THREE.Mesh, THREE.Material>();
  model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) finals.set(m, m.material as THREE.Material); });
  const clay = clayMaterial(), wire = wireMaterial();
  const setMode = (mode: string) => {
    finals.forEach((mat, mesh) => { mesh.material = mode === 'clay' ? clay : mode === 'wire' ? wire : mat; });
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  };
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode!)));

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 3; controls.maxDistance = 10;
  controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches; controls.autoRotateSpeed = 0.8;

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  let visible = false, raf = 0;
  const frame = () => { raf = 0; if (!visible) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(frame); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(frame); });
  io.observe(root);
  root.classList.add('is-ready');
  return () => { visible = false; io.disconnect(); ro.disconnect(); controls.dispose(); disposeScene(scene); clay.dispose(); wire.dispose(); renderer.dispose(); };
}
