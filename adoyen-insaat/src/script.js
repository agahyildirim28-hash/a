import * as THREE from 'three';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { vertexShader, fragmentShader } from './shaders.js';

const CONFIG = {
  floors: 14,
  unitsPerFloor: 6,
  floorHeight: 0.62,
  unitWidth: 0.9,
  unitDepth: 0.9,
  unitGap: 0.06,
  buildingRadius: 3.2,
  cameraZ: 11,
  cameraSmoothing: 0.07,
  baseRotationSpeed: 0.0008,
  scrollRotationMultiplier: 0.003,
  rotationDecay: 0.9,
  scrollMultiplier: 1.15,
  cameraYMultiplier: 0.22,
  parallaxStrength: 0.08,
  buildingOffsetY: -2.2,
  activeWindowRatio: 0.42,
  pulseSpeed: 0.6,
};

const heroEl = document.querySelector('.hero');

const state = {
  isMobile: window.innerWidth < 768,
  width: heroEl ? heroEl.clientWidth : window.innerWidth,
  height: heroEl ? heroEl.clientHeight : window.innerHeight,
  scrollProgress: 0,
  scrollVelocity: 0,
  spinVelocity: 0,
  targetCameraY: 0,
  currentCameraY: 0,
  mouseX: 0,
  mouseY: 0,
  targetTiltX: 0,
  targetTiltZ: 0,
  currentTiltX: 0,
  currentTiltZ: 0,
  elapsedTime: 0,
};

/* ── Lenis — the sole scroll source ─────────────────────────────────── */

const lenis = new Lenis({
  duration: 1.15,
  smoothWheel: true,
  smoothTouch: false,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
});

lenis.on('scroll', ({ scroll, limit, velocity }) => {
  state.scrollProgress = Math.min(scroll / Math.max(limit, 1), 1);
  state.scrollVelocity = velocity;
  state.spinVelocity += velocity * CONFIG.scrollRotationMultiplier * CONFIG.scrollMultiplier;
});

lenis.on('scroll', ScrollTrigger.update);

function lenisRaf(time) {
  lenis.raf(time);
  requestAnimationFrame(lenisRaf);
}
requestAnimationFrame(lenisRaf);

/* ── GSAP scroll reveals — text below the hero only ─────────────────── */

gsap.registerPlugin(ScrollTrigger);

const ctx = gsap.context(() => {
  gsap.utils.toArray('.reveal-text').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 46 },
      {
        opacity: 1,
        y: 0,
        duration: 1.3,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 82%',
          toggleActions: 'play none none none',
          once: true,
        },
      }
    );
  });
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => ctx.revert());
}

window.addEventListener('load', () => ScrollTrigger.refresh());

/* ── Three.js smart-building hero ───────────────────────────────────── */

// The front face (+z) keeps its 0→1 UVs — the shader carves the window
// band out of that region. Every other face is collapsed to uv (0, 0),
// which always falls outside the band and reads as facade/concrete.
function createUnitGeometry(width, height, depth) {
  const geometry = new THREE.BoxGeometry(width, height, depth, 1, 1, 1);
  const uv = geometry.attributes.uv;

  // BoxGeometry face order: +x, -x, +y, -y, +z, -z — 4 vertices each.
  const FRONT_FACE_START = 16;
  for (let i = 0; i < uv.count; i++) {
    if (i < FRONT_FACE_START || i >= FRONT_FACE_START + 4) {
      uv.setXY(i, 0, 0);
    }
  }
  uv.needsUpdate = true;

  geometry.computeVertexNormals();
  return geometry;
}

function initHero() {
  if (!heroEl) return;

  state.isMobile = window.innerWidth < 768;
  state.width = heroEl.clientWidth;
  state.height = heroEl.clientHeight;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, state.width / state.height, 0.1, 100);
  camera.position.set(0, 0, CONFIG.cameraZ + (state.isMobile ? 2.5 : 0));

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(state.width, state.height);
  renderer.setClearColor(0, 0);
  renderer.domElement.classList.add('hero__canvas');
  heroEl.appendChild(renderer.domElement);

  /* build the tower from discrete unit meshes */

  const angleStep = (Math.PI * 2) / CONFIG.unitsPerFloor;
  const baseY = (CONFIG.floors - 1) * CONFIG.floorHeight;

  const geometry = createUnitGeometry(
    CONFIG.unitWidth,
    CONFIG.floorHeight - CONFIG.unitGap,
    CONFIG.unitDepth
  );

  const building = new THREE.Group();
  const units = [];

  for (let floorIndex = 0; floorIndex < CONFIG.floors; floorIndex++) {
    // floorIndex 0 is the top floor — taper the radius toward it so the
    // silhouette narrows as the tower rises (down to buildingRadius * 0.94).
    const taper = 0.94 + 0.06 * (floorIndex / (CONFIG.floors - 1));
    const floorRadius = CONFIG.buildingRadius * taper;

    for (let unitIndex = 0; unitIndex < CONFIG.unitsPerFloor; unitIndex++) {
      const angle = unitIndex * angleStep;

      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uWindowLit: { value: Math.random() > 1 - CONFIG.activeWindowRatio ? 1.0 : 0.0 },
          uPulsePhase: { value: Math.random() * Math.PI * 2 },
          uTime: { value: 0 },
          uCameraPosition: { value: camera.position },
        },
        side: THREE.DoubleSide,
        transparent: true,
      });

      const unit = new THREE.Mesh(geometry, material);
      unit.position.y = baseY - floorIndex * CONFIG.floorHeight;
      unit.rotation.y = angle;
      unit.position.x = Math.sin(angle) * floorRadius;
      unit.position.z = Math.cos(angle) * floorRadius;

      building.add(unit);
      units.push(unit);
    }
  }

  building.position.y = CONFIG.buildingOffsetY;
  scene.add(building);

  /* interaction */

  window.addEventListener('mousemove', (e) => {
    if (state.isMobile) return;
    state.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    state.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    state.targetTiltX = state.mouseY * CONFIG.parallaxStrength;
    state.targetTiltZ = state.mouseX * CONFIG.parallaxStrength * -0.5;
  });

  window.addEventListener('resize', () => {
    state.isMobile = window.innerWidth < 768;
    state.width = heroEl.clientWidth;
    state.height = heroEl.clientHeight;

    camera.aspect = state.width / state.height;
    camera.updateProjectionMatrix();
    camera.position.z = CONFIG.cameraZ + (state.isMobile ? 2.5 : 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(state.width, state.height);

    if (state.isMobile) {
      state.targetTiltX = 0;
      state.targetTiltZ = 0;
    }
  });

  /* render loop */

  const clock = new THREE.Clock();
  let revealed = false;

  function tick() {
    const delta = clock.getDelta();
    state.elapsedTime += delta;

    building.rotation.y += CONFIG.baseRotationSpeed + state.spinVelocity;
    state.spinVelocity *= CONFIG.rotationDecay;

    units.forEach((u) => {
      u.material.uniforms.uTime.value = state.elapsedTime;
    });

    if (!state.isMobile) {
      state.currentTiltX += (state.targetTiltX - state.currentTiltX) * CONFIG.cameraSmoothing;
      state.currentTiltZ += (state.targetTiltZ - state.currentTiltZ) * CONFIG.cameraSmoothing;
      building.rotation.x = state.currentTiltX;
      building.rotation.z = state.currentTiltZ;
    }

    state.targetCameraY = -state.scrollProgress * CONFIG.cameraYMultiplier * 10;
    state.currentCameraY += (state.targetCameraY - state.currentCameraY) * CONFIG.cameraSmoothing;
    camera.position.y = state.currentCameraY;
    camera.lookAt(0, state.currentCameraY * 0.4, 0);

    renderer.render(scene, camera);

    if (!revealed) {
      revealed = true;
      renderer.domElement.classList.add('is-on');
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

// Defer all WebGL work so the hero headline can paint (LCP) first.
if ('requestIdleCallback' in window) {
  window.requestIdleCallback(initHero, { timeout: 1500 });
} else {
  requestAnimationFrame(() => requestAnimationFrame(initHero));
}
