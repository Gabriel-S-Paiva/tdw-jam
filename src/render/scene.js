import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { materials } from './materials.js';

// Renderer, câmara ortográfica isométrica e luz base.
export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Ambiente gerado em código, só para os reflexos dos espelhos (não ilumina o resto da cena).
  const pmrem = new THREE.PMREMGenerator(renderer);
  materials.mirrorGlass.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.Fog(0x05070c, 18, 34);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  // Vista isométrica: 45° em torno de y, ~35.26° de elevação.
  const ISO = new THREE.Vector3(1, 1, 1).normalize();
  const target = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let azimuth = 0;
  let drift = 0;
  let driftGoal = 0;
  let shake = 0;
  const placeCamera = () => {
    camera.position.copy(ISO).applyAxisAngle(Y, azimuth).multiplyScalar(20).add(target);
    camera.lookAt(target);
    if (shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }
  };
  placeCamera();

  scene.add(new THREE.HemisphereLight(0x8090b0, 0x141822, 1.8));
  const moon = new THREE.DirectionalLight(0xc4d0e8, 2.4);
  moon.position.set(3, 12, 8);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  moon.shadow.bias = -0.0005;
  scene.add(moon);

  let fitBox = new THREE.Box3(new THREE.Vector3(-3, 0, -3), new THREE.Vector3(3, 1, 3));

  let baseZoom = 1;
  let boost = 1;

  // Ajusta o zoom para a caixa caber no ecrã com margem.
  function fit() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    const aspect = w / h;
    camera.left = -aspect;
    camera.right = aspect;
    camera.top = 1;
    camera.bottom = -1;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    let mx = 0;
    let my = 0;
    const v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      v.set(
        i & 1 ? fitBox.max.x : fitBox.min.x,
        i & 2 ? fitBox.max.y : fitBox.min.y,
        i & 4 ? fitBox.max.z : fitBox.min.z,
      ).project(camera);
      mx = Math.max(mx, Math.abs(v.x));
      my = Math.max(my, Math.abs(v.y));
    }
    baseZoom = 0.82 / Math.max(mx, my);
    camera.zoom = baseZoom * boost;
    camera.updateProjectionMatrix();
  }

  function frame(box) {
    fitBox = box.clone();
    box.getCenter(target);
    target.y = 0;
    placeCamera();
    fit();
  }

  // Deriva lenta da câmara no ecrã inicial; volta sempre à vista base.
  function setDrift(on) {
    driftGoal = on && !reduceMotion.matches ? 1 : 0;
  }

  function shakeCamera(amount = 0.12) {
    if (!reduceMotion.matches) shake = Math.max(shake, amount);
  }

  function update(dt, t) {
    drift += (driftGoal - drift) * (1 - Math.exp(-dt * 1.5));
    azimuth = drift * Math.sin(t * 0.12) * 0.4;
    shake *= Math.exp(-dt * 9);
    placeCamera();
  }

  // Bloom: só o que está aceso passa o limiar (feixe, torres, reflexos, portais).
  // A imagem intermédia usa MSAA, para as arestas ficarem suaves como sem bloom.
  const bloomTarget = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, bloomTarget);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.18, 0.3, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let useBloom = true;

  // Qualidade reduzida automática: se a média de fps cair abaixo de 45, desliga o bloom e baixa a resolução.
  let frames = 0;
  let since = performance.now();
  let checked = false;
  function watchFps() {
    if (checked) return;
    frames++;
    const now = performance.now();
    if (now - since < 3000) return;
    const fps = (frames * 1000) / (now - since);
    if (fps < 45) {
      useBloom = false;
      renderer.setPixelRatio(1);
      fit();
    }
    checked = true;
  }

  function render() {
    watchFps();
    if (useBloom) composer.render();
    else renderer.render(scene, camera);
  }

  window.addEventListener('resize', fit);
  fit();

  // Aproximação extra sobre o enquadramento normal (1 = caixa inteira no ecrã), para a cena final.
  function setBoost(b) {
    boost = b;
    camera.zoom = baseZoom * boost;
    camera.updateProjectionMatrix();
  }

  // Cor de fundo e do nevoeiro de cada zona.
  function setTheme(color) {
    scene.background.setHex(color);
    scene.fog.color.setHex(color);
  }

  return { renderer, scene, camera, render, frame, setBoost, setDrift, shakeCamera, setTheme, update, reduceMotion };
}
