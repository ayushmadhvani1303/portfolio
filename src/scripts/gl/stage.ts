import * as THREE from 'three';
import { addDissolve, type DissolveUniforms } from './dissolve';
import { disposeScene, isLowPower, loadProduct, loader, makeRenderer, studioEnvironment } from './core';
import { makeComposer } from './post';

// The homepage stage: one fixed canvas behind the hero and the scroll story.
// The visitor's cursor is the key light; scrolling orbits the camera and dissolves
// the AYMAVÈ bottle into the Obsidian 01 sneaker, then into the Dune ring.

type Product = { group: THREE.Group; u: DissolveUniforms };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function initStage(canvas: HTMLCanvasElement, onProgress: (p: number) => void) {
  const low = isLowPower();
  const renderer = makeRenderer(canvas, low);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // A warm glow behind the product, so the glass has something to bend.
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 18),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(0x3a2814) }, uLight: { value: new THREE.Vector2(0.5, 0.6) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uColor; uniform vec2 uLight; varying vec2 vUv; void main(){ float d=distance(vUv,uLight); gl_FragColor=vec4(uColor*smoothstep(0.42,0.0,d),1.); }',
    })
  );
  back.position.z = -6;
  scene.add(back);

  // Lights: the key follows the cursor, two strip rims draw the edges like the Cycles set.
  const key = new THREE.SpotLight(0xfff1dc, 22, 20, 0.4, 0.9, 1.6);
  key.position.set(2, 3, 4);
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight(0xffd7a0, 2.2); rimL.position.set(-4, 2, -3);
  const rimR = new THREE.DirectionalLight(0xc9d6ff, 1.2); rimR.position.set(4, 1, -3);
  scene.add(rimL, rimR, new THREE.AmbientLight(0xffffff, 0.08));

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, loaded, total) => onProgress(loaded / total);
  const l = loader(manager);
  const [bottle, sneaker, ring] = await Promise.all([
    loadProduct(l, '/models/bottle.glb', 2.1, { drop: ['Stone', 'Cove', 'Material'] }),
    loadProduct(l, '/models/sneaker.glb', 2.2, { rotate: new THREE.Euler(0, -0.5, 0) }),
    loadProduct(l, '/models/ring.glb', 1.6, { rotate: new THREE.Euler(0.15, 0.6, 0) }),
  ]);
  onProgress(1);

  [bottle, sneaker, ring].forEach((g) => (g.userData.base = g.scale.x));
  const products: Product[] = [bottle, sneaker, ring].map((group, i) => {
    const u: DissolveUniforms = { uProgress: { value: i === 0 ? 0 : 1 }, uEdge: { value: new THREE.Color(0xf2c77a) }, uScale: { value: 2.4 } };
    group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) addDissolve(m.material as THREE.Material, u); });
    group.visible = i === 0;
    scene.add(group);
    return { group, u };
  });

  const { composer, grain } = makeComposer(renderer, scene, camera, low);

  // State driven from outside: pointer (-1..1), hero (0..1) and story (0..1) scroll progress.
  const state = { px: 0, py: 0, tx: 0, ty: 0, hero: 0, story: 0, running: true };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 42 : 30;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Timer();
  let raf = 0;
  const frame = () => {
    raf = 0;
    if (!state.running) return;
    clock.update(); const t = clock.getElapsed();
    state.px += (state.tx - state.px) * 0.06;
    state.py += (state.ty - state.py) * 0.06;
    const s = state.story;

    products[0].u.uProgress.value = smooth(0.18, 0.36, s);
    products[1].u.uProgress.value = 1 - smooth(0.3, 0.46, s) + smooth(0.56, 0.72, s);
    products[2].u.uProgress.value = 1 - smooth(0.64, 0.82, s);
    const side = camera.aspect > 1 ? 0.85 * (1 - 2 * (1 - products[1].u.uProgress.value)) : 0;
    products.forEach((p, i) => {
      p.group.visible = p.u.uProgress.value < 0.999;
      p.group.position.x = side;
      p.group.scale.setScalar(p.group.userData.base * (camera.aspect < 1 ? Math.max(0.55, camera.aspect * 1.2) : 1));
      p.group.rotation.y = t * 0.12 + i * 0.7 + s * Math.PI * 1.2;
      p.group.position.y = Math.sin(t * 0.8 + i) * 0.04;
    });

    // Camera: dolls in from the hero, orbits through the story.
    const angle = state.px * 0.25 + s * 0.8;
    const radius = 7.2 - state.hero * 1.2;
    camera.position.set(Math.sin(angle) * radius, 0.35 + state.py * 0.3 - state.hero * 0.2, Math.cos(angle) * radius);
    camera.lookAt(0, -0.05 - state.hero * 0.1, 0);

    key.position.set(state.px * 4, 1.4 + state.py * -2.5, 4.5);
    (back.material as THREE.ShaderMaterial).uniforms.uLight.value.set(0.5 + state.px * 0.15, 0.6 - state.py * 0.1);
    grain.uniforms.uTime.value = t;
    composer.render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    pointer(x: number, y: number) { state.tx = x; state.ty = y; },
    setHero(p: number) { state.hero = p; },
    setStory(p: number) { state.story = p; },
    pause() { state.running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (state.running) return; state.running = true; raf = requestAnimationFrame(frame); },
    dispose() {
      this.pause();
      window.removeEventListener('resize', resize);
      disposeScene(scene);
      scene.environment?.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof initStage>>;
