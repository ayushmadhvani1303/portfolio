import * as THREE from 'three';
import { addDissolve, type DissolveUniforms, type LensUniforms } from './dissolve';
import { clayMaterial, wireMaterial } from './materials';
import { makeParticles } from './particles';
import { disposeScene, isLowPower, loadProduct, loader, makeRenderer, studioEnvironment } from './core';
import { makeComposer } from './post';

// The homepage stage: one fixed canvas behind the hero and the scroll story.
// Hero: the Obsidian 01 sneaker, with an X-ray lens under the cursor that shows the clay
// model and the wireframe beneath the finished render.
// Story: the model dissolves into GPU particles that re-form as the Dune ring, then the
// AYMAVÈ bottle; each one settles back into a solid model while its chapter is on screen.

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
    new THREE.PlaneGeometry(64, 40),
    new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(0x3a2814) }, uLight: { value: new THREE.Vector2(0.5, 0.6) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uColor; uniform vec2 uLight; varying vec2 vUv; void main(){ float d=distance(vUv,uLight); gl_FragColor=vec4(uColor*smoothstep(0.42,0.0,d),1.); }',
    })
  );
  // Parented to the camera so the orbit never reaches its edge.
  back.position.z = -14;
  camera.add(back);
  scene.add(camera);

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
  const [sneaker, ring, bottle] = await Promise.all([
    loadProduct(l, '/models/sneaker.glb', 2.9, { rotate: new THREE.Euler(0, -0.35, 0) }),
    loadProduct(l, '/models/ring.glb', 1.7, { rotate: new THREE.Euler(0.15, 0.6, 0) }),
    loadProduct(l, '/models/bottle.glb', 2.1, { drop: ['Stone', 'Cove', 'Material'] }),
  ]);
  onProgress(1);

  // The lens: each mesh gets a clay twin and a wireframe twin, each drawn only inside its band of the circle.
  const lensU: LensUniforms = { uLens: { value: new THREE.Vector3(-999, -999, 0) } };
  const groups = [sneaker, ring, bottle];
  const products: Product[] = groups.map((group, i) => {
    const u: DissolveUniforms = { uProgress: { value: i === 0 ? 0 : 1 }, uEdge: { value: new THREE.Color(0xf2c77a) }, uScale: { value: 2.4 } };
    const meshes: THREE.Mesh[] = [];
    group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) meshes.push(m); });
    meshes.forEach((m) => {
      if (i !== 0) { addDissolve(m.material as THREE.Material, u); return; }
      addDissolve(m.material as THREE.Material, u, { u: lensU, layer: 0 });
      const clay = new THREE.Mesh(m.geometry, clayMaterial());
      const wire = new THREE.Mesh(m.geometry, wireMaterial(0.07));
      addDissolve(clay.material, u, { u: lensU, layer: 1 });
      addDissolve(wire.material, u, { u: lensU, layer: 2 });
      clay.userData.lensLayer = 1; wire.userData.lensLayer = 2;
      m.add(clay, wire);
    });
    group.visible = i === 0;
    scene.add(group);
    return { group, u };
  });

  // Particles are only needed once the visitor scrolls: build them in the background.
  let particles: Awaited<ReturnType<typeof makeParticles>> | null = null;
  const whenIdle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 400));
  whenIdle(() => { makeParticles(groups, low ? 14000 : 36000).then((p) => { particles = p; scene.add(p.points); }).catch((err) => console.warn('particles unavailable', err)); });

  const lensEl = document.querySelector<HTMLElement>('[data-lens]');

  const { composer, grain } = makeComposer(renderer, scene, camera, low);

  // State driven from outside: pointer (-1..1), hero (0..1) and story (0..1) scroll progress.
  const state = { px: 0, py: 0, tx: 0, ty: 0, hero: 0, story: 0, running: true,
    lx: innerWidth * 0.6, ly: innerHeight * 0.45, ltx: innerWidth * 0.6, lty: innerHeight * 0.45, lr: 0, lastMove: -10, touched: false };
  const lensRadius = () => Math.min(170, Math.max(76, Math.min(innerWidth, innerHeight) * 0.17));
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

  const centre = new THREE.Vector3();
  const clock = new THREE.Timer();
  let raf = 0;
  const frame = () => {
    raf = 0;
    if (!state.running) return;
    clock.update(); const t = clock.getElapsed();
    state.px += (state.tx - state.px) * 0.06;
    state.py += (state.ty - state.py) * 0.06;
    const s = state.story;

    // Story position: 0 = sneaker, 1 = ring, 2 = bottle, with a hold on each.
    const morph = smooth(0.1, 0.4, s) + smooth(0.56, 0.86, s);
    let solidMax = 0;
    products.forEach((p, i) => {
      const solid = 1 - smooth(0.0, 0.1, Math.abs(morph - i));
      solidMax = Math.max(solidMax, solid);
      p.u.uProgress.value = 1 - solid;
      p.group.visible = solid > 0.001;
    });
    if (particles) {
      particles.uniforms.uMorph.value = morph;
      particles.uniforms.uOpacity.value = 1 - solidMax * solidMax;
      particles.uniforms.uTime.value = t;
      particles.points.visible = particles.uniforms.uOpacity.value > 0.01;
    } else {
      // Not ready yet: keep the nearest solid model on screen instead of an empty stage.
      const near = Math.round(morph);
      products.forEach((p, i) => { if (i === near) { p.u.uProgress.value = 0; p.group.visible = true; } });
    }

    const portrait = camera.aspect < 1;
    const scale = portrait ? Math.max(0.6, camera.aspect * 1.25) : 1;
    const side = portrait ? 0 : 0.6 * Math.cos(Math.PI * morph);
    const turn = Math.sin(t * 0.25) * 0.22 + s * Math.PI * 1.1;
    [...groups, ...(particles ? [particles.points] : [])].forEach((o, i) => {
      o.position.set(side, Math.sin(t * 0.8) * 0.035 + (portrait ? 0.35 : 0.1 + 0.25 * (1 - morph / 2) * Math.max(0, 1 - camera.aspect / 1.9)), 0);
      o.rotation.y = turn;
      if (i === groups.length) o.scale.setScalar(scale);
      else o.scale.setScalar((o.userData.base ??= o.scale.x) * scale);
    });

    // Lens: follows the pointer; without one (touch, idle) it drifts over the product on its own.
    const idle = t - state.lastMove > 2.5;
    if (idle) {
      // Drift around wherever the sneaker actually sits on screen.
      groups[0].updateMatrixWorld(); camera.updateMatrixWorld();
      centre.setFromMatrixPosition(groups[0].matrixWorld).project(camera);
      const cx = (centre.x * 0.5 + 0.5) * canvas.clientWidth, cy = (0.5 - centre.y * 0.5) * canvas.clientHeight;
      const reach = Math.min(canvas.clientWidth * 0.22, 260);
      if (Number.isFinite(cx) && Number.isFinite(cy)) {
        state.ltx = cx + Math.sin(t * 0.35) * reach;
        state.lty = cy + Math.sin(t * 0.53) * reach * 0.18;
      }
    }
    state.lx += (state.ltx - state.lx) * 0.12;
    state.ly += (state.lty - state.ly) * 0.12;
    const lensOn = (1 - smooth(0.0, 0.08, s)) * (products[0].u.uProgress.value < 0.5 ? 1 : 0);
    state.lr += (lensRadius() * lensOn - state.lr) * 0.1;
    const dpr = renderer.getPixelRatio();
    lensU.uLens.value.set(state.lx * dpr, (canvas.clientHeight - state.ly) * dpr, state.lr * dpr);
    if (lensEl) {
      lensEl.style.transform = `translate3d(${state.lx}px, ${state.ly}px, 0) scale(${(state.lr / 100).toFixed(3)})`;
      lensEl.style.opacity = state.lr > 4 ? '1' : '0';
    }
    document.documentElement.classList.toggle('lens-on', state.lr > 20 && !idle);

    // Camera: dolls in from the hero, orbits through the story.
    const angle = state.px * 0.25 + s * 0.8;
    const radius = 7.2 - state.hero * 0.8;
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
    lens(cx: number, cy: number) { state.ltx = cx; state.lty = cy; state.lastMove = clock.getElapsed(); },
    setHero(p: number) { state.hero = p; },
    setStory(p: number) { state.story = p; },
    pause() { state.running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    resume() { if (state.running) return; state.running = true; raf = requestAnimationFrame(frame); },
    dispose() {
      this.pause();
      window.removeEventListener('resize', resize);
      disposeScene(scene);
      document.documentElement.classList.remove('lens-on');
      scene.environment?.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof initStage>>;
