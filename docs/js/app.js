import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildRoofAssembly, createAxesOverlay } from './roofGeometry.js';
import { PHASES, PIECE_STEPS } from './constructionSteps.js';

const LAYER_DEFS = [
  { id: 'base', label: 'Base (Columnas C1 y Vigas)', color: '#c2c5c8' },
  { id: 'cerchas', label: 'Cerchas Metálicas (Celosía)', color: '#4b5868' },
  { id: 'cumbreras', label: 'Cumbreras y Arriostres', color: '#354354' },
  { id: 'limatesas', label: 'Limatesas (Esquinas 45°)', color: '#2f5f7a' },
  { id: 'limahoyas', label: 'Limahoyas (Valles 45°)', color: '#b85d19' },
  { id: 'correas', label: 'Correas Tipo C (@ 0.70 m)', color: '#738294' },
  { id: 'hastiales', label: 'Hastiales, Celosías y Cenefas', color: '#ede2c6' },
  { id: 'cubierta', label: 'Cubierta Teja Roja (12 Paños)', color: '#9b3243' },
  { id: 'remates', label: 'Caballetes y Remates Finales', color: '#7b202e' },
];

const CAMERA_PRESETS = {
  back: {
    pos: new THREE.Vector3(12.2, 8.8, -13.2),
    target: new THREE.Vector3(5.15, 3.3, 6.2),
    hud: 'Vista desde ATRÁS (Eje 1) → hacia FRENTE (Eje 5)',
  },
  iso: {
    pos: new THREE.Vector3(-12.5, 11.2, 20.5),
    target: new THREE.Vector3(5.15, 3.2, 7.0),
    hud: 'Vista Isométrica Frontal (Referencia E-04 / E-05)',
  },
  top: {
    pos: new THREE.Vector3(5.15, 24.5, 7.21),
    target: new THREE.Vector3(5.15, 3.0, 7.2),
    hud: 'Vista en Planta Superior (Referencia techo-arriba.png)',
  },
  front: {
    pos: new THREE.Vector3(4.8, 5.2, 25.0),
    target: new THREE.Vector3(4.8, 3.4, 7.5),
    hud: 'Vista Frontal · Porche y Hastial con Celosías',
  },
  side: {
    pos: new THREE.Vector3(-16.5, 5.8, 7.2),
    target: new THREE.Vector3(5.15, 3.4, 7.2),
    hud: 'Vista Lateral Oeste (Alero A1–A5)',
  },
};

const state = {
  currentStepIndex: PIECE_STEPS.length - 1, // Inicia mostrando estructura o paso; luego ajustaremos a paso 0 o completo
  granularity: 'piece', // 'piece' | 'phase'
  isPlaying: false,
  playSpeedMs: 1400,
  playTimer: null,
  explodeTarget: 0,
  explodeCurrent: 0,
  roofOpacity: 1.0,
  selectedPieceId: null,
  visibleLayers: new Set(LAYER_DEFS.map((l) => l.id)),
  axesVisible: true,
  catalogImages: [],
  imageMap: new Map(),
};

// Iniciar en paso 1 (o mostrar todo ensamblado? El usuario pide poder separar y mostrar paso a paso desde atrás -> iniciamos en Paso 0 o en todo? Vamos a iniciar en la Fase 1 primer paso o paso 0? Mejor iniciar en el techo completo separado un 0% o en el paso 0? Wait: si inicia en step 0 sólo vería columnas! Mejor iniciar en paso completo (último paso) con botón claro "Iniciar paso a paso desde atrás", O iniciar en Fase 1? No: iniciar en paso completo? Wait: si el usuario abre el visor esperando ver el techo completo Y poder separarlo, o empezar paso a paso desde atrás: iniciar con el techo completo visible (step = 46) PERO en cuanto pulse "Inicio" o "Reproducir" o "Siguiente" o el slider avanza desde atrás; aún mejor: iniciar en la vista completa desde atrás con un aviso, o iniciar en paso 0? Let's check: si iniciamos en step = 46 (techo completo visible desde atrás) y tenemos el botón "▶ Reproducir desde Atrás (Paso 1)" o si iniciamos en step 10? Wait: si alguien abre una app de techo y solo ve columnas de concreto al cargar, puede pensar que no cargó el techo! Iniciar con TODO el techo armado (step = PIECE_STEPS.length - 1) desde la vista ATRÁS (Eje 1) y permitir pulsar "⏮ Reiniciar al Paso 1" o "▶ Reproducir desde Atrás" — o mejor aún, que al pulsar "▶ Reproducir" cuando está en el último paso, automáticamente reinicie al Paso 0 y vaya armando pieza por pieza! Eso es súper intuitivo!)
state.currentStepIndex = PIECE_STEPS.length - 1;

// DOM Refs
const viewport = document.getElementById('viewport');
const explodeSlider = document.getElementById('explode-slider');
const explodeVal = document.getElementById('explode-val');
const btnExplodeToggle = document.getElementById('btn-explode-toggle');
const btnAxesToggle = document.getElementById('btn-axes-toggle');
const opacitySlider = document.getElementById('opacity-slider');
const opacityVal = document.getElementById('opacity-val');
const layersList = document.getElementById('layers-list');
const btnAllLayers = document.getElementById('btn-all-layers');

const phaseBadge = document.getElementById('phase-badge');
const stepCounter = document.getElementById('step-counter');
const stepTitle = document.getElementById('step-title');
const stepAxes = document.getElementById('step-axes');
const stepMaterial = document.getElementById('step-material');
const stepWhat = document.getElementById('step-what');
const stepWhy = document.getElementById('step-why');
const stepCheck = document.getElementById('step-check');
const stepThumbs = document.getElementById('step-thumbs');
const phasesNav = document.getElementById('phases-nav');

const scrubber = document.getElementById('step-scrubber');
const phaseTicks = document.getElementById('phase-ticks');
const btnReset = document.getElementById('btn-reset');
const btnPrev = document.getElementById('btn-prev');
const btnPlay = document.getElementById('btn-play');
const btnNext = document.getElementById('btn-next');
const btnFinish = document.getElementById('btn-finish');
const speedSelect = document.getElementById('speed-select');
const hudDirection = document.getElementById('hud-direction');

const galleryModal = document.getElementById('gallery-modal');
const galleryGrid = document.getElementById('gallery-grid');
const galleryFolderPath = document.getElementById('gallery-folder-path');
const imgCountBadge = document.getElementById('img-count-badge');
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxDesc = document.getElementById('lightbox-desc');

// =========================================================================
// THREE.JS SCENE SETUP
// =========================================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1220);
scene.fog = new THREE.Fog(0x0b1220, 38, 85);

const camera = new THREE.PerspectiveCamera(
  45,
  viewport.clientWidth / viewport.clientHeight,
  0.1,
  180
);
camera.position.copy(CAMERA_PRESETS.back.pos);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.copy(CAMERA_PRESETS.back.target);
controls.minDistance = 4;
controls.maxDistance = 55;
controls.maxPolarAngle = Math.PI * 0.49;

// Iluminación arquitectónica
const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.95);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
dirLight.position.set(16, 22, -12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 65;
dirLight.shadow.camera.left = -16;
dirLight.shadow.camera.right = 16;
dirLight.shadow.camera.top = 18;
dirLight.shadow.camera.bottom = -16;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
fillLight.position.set(-14, 10, 18);
scene.add(fillLight);

// Suelo y grilla métrica
const gridHelper = new THREE.GridHelper(32, 32, 0x334155, 0x1e293b);
gridHelper.position.set(5.15, -0.15, 7.2);
scene.add(gridHelper);

const axesOverlay = createAxesOverlay();
scene.add(axesOverlay);

// Construir las 47 piezas del techo
const { pieces, mats } = buildRoofAssembly();
const pieceMap = new Map();
const pieceAnim = new Map(); // id -> { dropProgress: 0..1, pulse: 0..1 }

for (const p of pieces) {
  scene.add(p.group);
  pieceMap.set(p.id, p);
  pieceAnim.set(p.id, { drop: 1, pulse: 0 });
}

// =========================================================================
// CAMERA ANIMATION
// =========================================================================
let camTransition = null;
function moveCameraTo(presetKey) {
  const preset = CAMERA_PRESETS[presetKey];
  if (!preset) return;
  camTransition = {
    startPos: camera.position.clone(),
    endPos: preset.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: preset.target.clone(),
    t: 0,
  };
  hudDirection.textContent = preset.hud;
  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === presetKey);
  });
}

// =========================================================================
// MATERIAL HIGHLIGHTING & OPACITY
// =========================================================================
function setGroupHighlight(group, amount, colorHex = 0xf59e0b) {
  group.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    if (!child.userData.clonedMat) {
      child.material = child.material.clone();
      child.userData.clonedMat = true;
      child.userData.origEmissive = child.material.emissive
        ? child.material.emissive.clone()
        : new THREE.Color(0x000000);
    }
    if (child.material.emissive) {
      if (amount > 0.01) {
        child.material.emissive.setHex(colorHex);
        child.material.emissiveIntensity = amount * 0.55;
      } else {
        child.material.emissive.copy(child.userData.origEmissive);
        child.material.emissiveIntensity = 0;
      }
    }
  });
}

function applyRoofOpacity(val) {
  state.roofOpacity = val;
  opacitySlider.value = Math.round(val * 100);
  opacityVal.textContent = `${Math.round(val * 100)}%`;

  const applyToMat = (mat) => {
    mat.transparent = val < 0.99;
    mat.opacity = val;
    mat.depthWrite = val > 0.85;
    mat.needsUpdate = true;
  };
  applyToMat(mats.tileMat);
  applyToMat(mats.ridgeCapMat);

  for (const p of pieces) {
    if (p.layer === 'cubierta' || p.layer === 'remates') {
      p.group.traverse((child) => {
        if (child.isMesh && child.userData.clonedMat) {
          applyToMat(child.material);
        }
      });
    }
  }
}

// =========================================================================
// STEP & VISIBILITY LOGIC
// =========================================================================
function getActivePieceIdsUpToStep(stepIdx) {
  const active = new Set();
  for (let i = 0; i <= stepIdx; i++) {
    active.add(PIECE_STEPS[i].pieceId);
  }
  return active;
}

function setStep(newIdx, { animateEntry = true } = {}) {
  const clamped = Math.max(0, Math.min(PIECE_STEPS.length - 1, newIdx));
  const prevIdx = state.currentStepIndex;
  state.currentStepIndex = clamped;

  const activeIds = getActivePieceIdsUpToStep(clamped);
  const currentPieceId = PIECE_STEPS[clamped].pieceId;
  state.selectedPieceId = currentPieceId;

  for (let i = 0; i < PIECE_STEPS.length; i++) {
    const id = PIECE_STEPS[i].pieceId;
    const piece = pieceMap.get(id);
    if (!piece) continue;

    const inStep = activeIds.has(id);
    const layerOn = state.visibleLayers.has(piece.layer);
    const wasVisible = piece.group.visible;
    piece.group.visible = inStep && layerOn;

    const anim = pieceAnim.get(id);
    if (animateEntry && inStep && !wasVisible && i > prevIdx) {
      anim.drop = 0;
      anim.pulse = 1;
    } else if (id === currentPieceId && animateEntry) {
      anim.pulse = 1;
    }
  }

  scrubber.value = clamped;
  renderInspector(clamped);
}

function renderInspector(stepIdx) {
  const step = PIECE_STEPS[stepIdx];
  const phase = PHASES.find((p) => p.id === step.phaseId) || PHASES[0];

  phaseBadge.textContent = `${phase.code} · ${phase.title.split(':')[0]}`;
  stepCounter.textContent = `Pieza ${stepIdx + 1} / ${PIECE_STEPS.length}`;
  stepTitle.textContent = step.title;
  stepAxes.textContent = `Ejes y cota: ${step.axes}`;
  stepMaterial.textContent = `Material: ${step.material}`;
  stepWhat.textContent = step.what;
  stepWhy.textContent = step.whyFromBack;
  stepCheck.textContent = step.check;

  // Miniaturas de referencia para este paso
  stepThumbs.innerHTML = '';
  for (const fname of step.images) {
    const meta = state.imageMap.get(fname) || {
      filename: fname,
      url: `/imagenes/${encodeURIComponent(fname)}`,
      label: fname,
      description: '',
    };
    const btn = document.createElement('button');
    btn.className = 'thumb-btn';
    btn.title = meta.label;
    btn.innerHTML = `
      <img src="${meta.url}" alt="${meta.label}" loading="lazy" />
      <span>${meta.label}</span>
    `;
    btn.addEventListener('click', () => openLightbox(meta));
    stepThumbs.appendChild(btn);
  }

  // Navegación de fases
  phasesNav.querySelectorAll('.phase-nav-btn').forEach((btn) => {
    const pid = Number(btn.dataset.phaseId);
    btn.classList.toggle('active', pid === step.phaseId);
    btn.classList.toggle('done', pid < step.phaseId);
  });
}

function jumpToPhase(phaseId) {
  const firstIdx = PIECE_STEPS.findIndex((s) => s.phaseId === phaseId);
  if (firstIdx >= 0) {
    stopPlayback();
    if (state.granularity === 'phase') {
      const lastIdx = findLastIndexOfPhase(phaseId);
      setStep(lastIdx);
    } else {
      setStep(firstIdx);
    }
  }
}

function findLastIndexOfPhase(phaseId) {
  let idx = 0;
  for (let i = 0; i < PIECE_STEPS.length; i++) {
    if (PIECE_STEPS[i].phaseId === phaseId) idx = i;
  }
  return idx;
}

function stepForward() {
  if (state.granularity === 'piece') {
    if (state.currentStepIndex < PIECE_STEPS.length - 1) {
      setStep(state.currentStepIndex + 1);
      return true;
    }
    return false;
  } else {
    const currPhase = PIECE_STEPS[state.currentStepIndex].phaseId;
    if (currPhase < PHASES.length - 1) {
      setStep(findLastIndexOfPhase(currPhase + 1));
      return true;
    }
    return false;
  }
}

function stepBackward() {
  if (state.granularity === 'piece') {
    if (state.currentStepIndex > 0) {
      setStep(state.currentStepIndex - 1, { animateEntry: false });
    }
  } else {
    const currPhase = PIECE_STEPS[state.currentStepIndex].phaseId;
    if (currPhase > 0) {
      setStep(findLastIndexOfPhase(currPhase - 1), { animateEntry: false });
    }
  }
}

function startPlayback() {
  if (state.isPlaying) {
    stopPlayback();
    return;
  }
  // Si está al final, reiniciar automáticamente al Paso 0 para construir desde atrás
  if (state.currentStepIndex >= PIECE_STEPS.length - 1) {
    setStep(0, { animateEntry: true });
  }
  state.isPlaying = true;
  btnPlay.textContent = '⏸ Pausar';
  scheduleNextTick();
}

function scheduleNextTick() {
  clearTimeout(state.playTimer);
  if (!state.isPlaying) return;
  state.playTimer = setTimeout(() => {
    const moved = stepForward();
    if (moved) {
      scheduleNextTick();
    } else {
      stopPlayback();
    }
  }, state.playSpeedMs);
}

function stopPlayback() {
  state.isPlaying = false;
  clearTimeout(state.playTimer);
  btnPlay.textContent = '▶ Reproducir';
}

// =========================================================================
// BUILD UI LISTS & EVENTS
// =========================================================================
function initUI() {
  // Capas
  layersList.innerHTML = '';
  for (const l of LAYER_DEFS) {
    const item = document.createElement('label');
    item.className = 'layer-item';
    item.innerHTML = `
      <span class="layer-left">
        <input type="checkbox" data-layer="${l.id}" checked />
        <span class="swatch" style="background:${l.color}"></span>
        <span>${l.label}</span>
      </span>
    `;
    const cb = item.querySelector('input');
    cb.addEventListener('change', () => {
      if (cb.checked) state.visibleLayers.add(l.id);
      else state.visibleLayers.delete(l.id);
      setStep(state.currentStepIndex, { animateEntry: false });
    });
    layersList.appendChild(item);
  }

  btnAllLayers.addEventListener('click', () => {
    state.visibleLayers = new Set(LAYER_DEFS.map((l) => l.id));
    layersList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.checked = true;
    });
    setStep(state.currentStepIndex, { animateEntry: false });
  });

  // Índice de fases
  phasesNav.innerHTML = '';
  for (const p of PHASES) {
    const btn = document.createElement('button');
    btn.className = 'phase-nav-btn';
    btn.dataset.phaseId = p.id;
    btn.innerHTML = `<strong>${p.code}</strong> <span>${p.title}</span>`;
    btn.addEventListener('click', () => jumpToPhase(p.id));
    phasesNav.appendChild(btn);
  }

  // Ticks debajo del scrubber
  phaseTicks.innerHTML = `
    <span>F0 Base</span>
    <span>F1–F3 Atrás</span>
    <span>F4–F7 Frontales</span>
    <span>F8–F9 Correas</span>
    <span>F10–F11 Teja</span>
  `;

  scrubber.max = PIECE_STEPS.length - 1;
  scrubber.addEventListener('input', () => {
    stopPlayback();
    setStep(Number(scrubber.value), { animateEntry: false });
  });

  // Exploded view
  explodeSlider.addEventListener('input', () => {
    const pct = Number(explodeSlider.value);
    state.explodeTarget = pct / 100;
    explodeVal.textContent = `${pct}%`;
    btnExplodeToggle.classList.toggle('active', pct > 0);
    btnExplodeToggle.textContent = pct > 0 ? 'Ensamblar Techo' : 'Separar Techo';
  });

  btnExplodeToggle.addEventListener('click', () => {
    const nextPct = state.explodeTarget > 0.1 ? 0 : 75;
    explodeSlider.value = nextPct;
    explodeSlider.dispatchEvent(new Event('input'));
  });

  btnAxesToggle.addEventListener('click', () => {
    state.axesVisible = !state.axesVisible;
    axesOverlay.visible = state.axesVisible;
    btnAxesToggle.classList.toggle('active', state.axesVisible);
  });

  opacitySlider.addEventListener('input', () => {
    applyRoofOpacity(Number(opacitySlider.value) / 100);
  });

  // View Modes (E-05 / E-04 / Completa)
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-view-mode]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.viewMode;
      if (mode === 'structure') {
        state.visibleLayers = new Set(['base', 'cerchas', 'cumbreras', 'limatesas', 'limahoyas', 'correas']);
        applyRoofOpacity(1.0);
      } else if (mode === 'translucent') {
        state.visibleLayers = new Set(LAYER_DEFS.map((l) => l.id));
        applyRoofOpacity(0.42);
      } else {
        state.visibleLayers = new Set(LAYER_DEFS.map((l) => l.id));
        applyRoofOpacity(1.0);
      }
      layersList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = state.visibleLayers.has(cb.dataset.layer);
      });
      setStep(state.currentStepIndex, { animateEntry: false });
    });
  });

  // Camera buttons
  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.addEventListener('click', () => moveCameraTo(btn.dataset.cam));
  });

  // Playback buttons
  btnReset.addEventListener('click', () => {
    stopPlayback();
    setStep(0, { animateEntry: true });
  });
  btnPrev.addEventListener('click', () => {
    stopPlayback();
    stepBackward();
  });
  btnPlay.addEventListener('click', startPlayback);
  btnNext.addEventListener('click', () => {
    stopPlayback();
    stepForward();
  });
  btnFinish.addEventListener('click', () => {
    stopPlayback();
    setStep(PIECE_STEPS.length - 1, { animateEntry: false });
  });

  speedSelect.addEventListener('change', () => {
    state.playSpeedMs = Number(speedSelect.value);
  });

  // Granularity toggle
  const btnPiece = document.getElementById('granularity-piece');
  const btnPhase = document.getElementById('granularity-phase');
  btnPiece.addEventListener('click', () => {
    state.granularity = 'piece';
    btnPiece.classList.add('active');
    btnPhase.classList.remove('active');
  });
  btnPhase.addEventListener('click', () => {
    state.granularity = 'phase';
    btnPhase.classList.add('active');
    btnPiece.classList.remove('active');
  });

  // Gallery modal
  document.getElementById('btn-open-gallery').addEventListener('click', () => {
    galleryModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-gallery').addEventListener('click', () => {
    galleryModal.classList.add('hidden');
  });
  galleryModal.querySelector('.modal-backdrop').addEventListener('click', () => {
    galleryModal.classList.add('hidden');
  });

  document.getElementById('btn-close-lightbox').addEventListener('click', () => {
    lightboxModal.classList.add('hidden');
  });
  lightboxModal.querySelector('.modal-backdrop').addEventListener('click', () => {
    lightboxModal.classList.add('hidden');
  });
}

function openLightbox(meta) {
  lightboxImg.src = meta.url;
  lightboxTitle.textContent = meta.label || meta.filename;
  lightboxDesc.textContent = meta.description || meta.filename;
  lightboxModal.classList.remove('hidden');
}

async function loadImagesCatalog() {
  try {
    const res = await fetch('/api/imagenes');
    const data = await res.json();
    state.catalogImages = data.images || [];
    imgCountBadge.textContent = String(state.catalogImages.length);
    galleryFolderPath.textContent = `Carpeta origen: ${data.folder} (${data.count} archivos)`;

    galleryGrid.innerHTML = '';
    for (const img of state.catalogImages) {
      state.imageMap.set(img.filename, img);
      const card = document.createElement('div');
      card.className = 'gallery-card';
      card.innerHTML = `
        <img src="${img.url}" alt="${img.label}" loading="lazy" />
        <div class="gallery-card-body">
          <div class="gallery-cat">${img.category}</div>
          <div class="gallery-title">${img.label}</div>
          <div class="gallery-desc">${img.description}</div>
        </div>
      `;
      card.addEventListener('click', () => openLightbox(img));
      galleryGrid.appendChild(card);
    }
  } catch (err) {
    console.error('Error cargando catálogo de imágenes:', err);
  }
}

// =========================================================================
// 3D RAYCASTING (CLICK EN CUALQUIER PIEZA PARA INSPECCIONARLA)
// =========================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 5) return; // Fue órbita, no clic

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(
    pieces.filter((p) => p.group.visible).map((p) => p.group),
    true
  );

  if (hits.length > 0) {
    const pieceId = hits[0].object.userData.pieceId;
    if (pieceId) {
      state.selectedPieceId = pieceId;
      const anim = pieceAnim.get(pieceId);
      if (anim) anim.pulse = 1;
      const stepIdx = PIECE_STEPS.findIndex((s) => s.pieceId === pieceId);
      if (stepIdx >= 0) {
        renderInspector(stepIdx);
      }
    }
  }
});

// =========================================================================
// RENDER LOOP
// =========================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Interpolar vista explosionada
  state.explodeCurrent += (state.explodeTarget - state.explodeCurrent) * Math.min(1, dt * 8);

  for (const p of pieces) {
    const anim = pieceAnim.get(p.id);
    if (anim.drop < 1) {
      anim.drop = Math.min(1, anim.drop + dt * 2.8);
    }
    if (anim.pulse > 0) {
      anim.pulse = Math.max(0, anim.pulse - dt * 1.15);
    }

    const easeDrop = 1 - Math.pow(1 - anim.drop, 3);
    const dropY = (1 - easeDrop) * 2.2;

    p.group.position.set(
      p.basePos.x + p.explodeOffset.x * state.explodeCurrent,
      p.basePos.y + p.explodeOffset.y * state.explodeCurrent + dropY,
      p.basePos.z + p.explodeOffset.z * state.explodeCurrent
    );

    const isSelected = p.id === state.selectedPieceId;
    const glow = Math.max(anim.pulse, isSelected ? 0.35 : 0);
    setGroupHighlight(p.group, glow, 0xf59e0b);
  }

  // Transición suave de cámara
  if (camTransition) {
    camTransition.t = Math.min(1, camTransition.t + dt * 2.4);
    const k = 1 - Math.pow(1 - camTransition.t, 3);
    camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, k);
    controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, k);
    if (camTransition.t >= 1) camTransition = null;
  }

  controls.update();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  const w = viewport.clientWidth;
  const h = viewport.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// Boot
initUI();
await loadImagesCatalog();
setStep(PIECE_STEPS.length - 1, { animateEntry: false });
animate();
