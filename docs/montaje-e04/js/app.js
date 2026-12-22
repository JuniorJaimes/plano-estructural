import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  buildE04RoofAssembly,
  createE04AxesAndDimensions,
  createHoistGuides,
  LAYER_COLORS,
} from './e04Geometry.js?v=e05-3';
import { E04_STAGES, HOLD_POINTS, getE04Steps } from './e04Steps.js?v=e05-3';
import { computeMaterialReport, generateCutListCsv } from './e04MaterialEngine.js?v=e05-3';
import { CONSTRUCTIVE_DETAILS, computeDynamicEngineering } from './e04Engineering.js?v=e05-3';
import { downloadE04Pdf, dataUrlToUint8Array } from './e04PdfExporter.js?v=e05-3';
import { recordE04AssemblyVideo } from './e04VideoExporter.js?v=e05-3';
import {
  createIndividualTubeGhosts,
  create3DTubeRack,
  attachIndividualTubeDragController,
} from './e04DragBuilder.js?v=e05-4';
import {
  STOCK_BAR_LENGTH,
  SAW_KERF,
  WORKSHOP_PROFILES,
  createWorkshopEngine,
} from './e04WorkshopEngine.js?v=e05-5';
import {
  describeBarForField,
  describeFinishForField,
  STAGE_PLAIN_TITLES,
} from './e04FieldGuide.js?v=e05-5';

const LAYER_DEFS = [
  { id: 'base', label: 'Base (19 Columnas C1 + Col. 19)', color: '#94a3b8' },
  { id: 'azul', label: 'Azul · 100×100 (Perímetro, Cumbrera, Limahoyas)', color: LAYER_COLORS.azul },
  { id: 'naranja', label: 'Naranja · 80×40 (Cerchas s/ Cols, Canes 0.60 m y X)', color: LAYER_COLORS.naranja },
  { id: 'verde', label: 'Verde · 80×40 (Correas Horizontales y Rieles Canal)', color: LAYER_COLORS.verde },
  { id: 'cubierta', label: 'Canales Cal. 24–26, Hastiales y Lámina Directa', color: '#993443' },
];

const CAMERA_PRESETS = {
  iso: {
    pos: new THREE.Vector3(16.5, 13.0, 22.8),
    target: new THREE.Vector3(5.15, 2.5, 7.2),
    hud: 'ISOMÉTRICA 3D (ESTRUCTURA OPTIMIZADA)',
  },
  isoE04: {
    pos: new THREE.Vector3(16.5, 13.0, 22.8),
    target: new THREE.Vector3(5.15, 2.5, 7.2),
    hud: 'ISOMÉTRICA 3D (ESTRUCTURA OPTIMIZADA)',
  },
  front: {
    pos: new THREE.Vector3(4.6, 5.2, 25.5),
    target: new THREE.Vector3(4.6, 3.3, 8.2),
    hud: 'ALZADO FRONTAL (PORCHE 5.85 m Y HASTIALES)',
  },
  top: {
    pos: new THREE.Vector3(5.15, 25.5, 7.21),
    target: new THREE.Vector3(5.15, 3.0, 7.2),
    hud: 'PLANTA DE TECHOS (EJES A–D × 1–5)',
  },
  side: {
    pos: new THREE.Vector3(23.5, 6.5, 7.2),
    target: new THREE.Vector3(5.15, 3.4, 7.2),
    hud: 'ALZADO LATERAL ESTE (EJE D · 3.88 / 2.75 m)',
  },
};

const state = {
  deltaH: 1.5,
  rafterSpacing: 0.85,
  tileType: 'metalica',
  currentStepIndex: 21,
  granularity: 'piece',
  isPlaying: false,
  playSpeedMs: 1350,
  playTimer: null,
  explodeTarget: 0,
  explodeCurrent: 0,
  roofOpacity: 0.45,
  finalRoofMode: 'off', // 'off' | 'ghost' | 'solid'
  selectedPieceId: null,
  activeMountingPieceId: null,
  visibleLayers: new Set(LAYER_DEFS.map((l) => l.id)),
  axesVisible: true,
  isDarkTheme: false,
  isExporting: false,
  videoAbortController: null,
  lastVideoUrl: null,
  lastPdfOptions: null,
  appMode: 'cad', // 'cad' | 'builder' | 'viewer'
  clickBuildMode: true,
  presentationMode: false,
  mobileDrawerOpen: false,
  lastInstalledBarId: null,
};

// Modelo dinámico activo
let currentSteps = getE04Steps(state.tileType, state.deltaH, state.rafterSpacing);
let assembly = null;
let pieceMap = new Map();
let pieceAnim = new Map();
let materialReport = null;
let engineering = null;
let ghostSlots = null;
const workshopEngine = createWorkshopEngine({ barras3D: [], finishPieces: [] });
let barAnim = new Map(); // barId -> { drop, pulse }
let measuredBarId = null;
let dragController = null;

// DOM Refs (Plano CAD E-05 + Taller 1 a 1)
const viewport = document.getElementById('viewport-wrap');
const canvasEl = document.getElementById('three-canvas');
const cadTitle = document.getElementById('cad-title');
const cadRafterCallout = document.getElementById('cad-rafter-callout');
const tbViewName = document.getElementById('tb-view-name');
const hudWorkshopBar = document.getElementById('hud-workshop-bar');
const hudStagePill = document.getElementById('hud-stage-pill');
const hudInstructionPill = document.getElementById('hud-instruction-pill');
const valleyAlertBanner = document.getElementById('valley-slope-alert');

const btnToggleFinalRoof = document.getElementById('btn-toggle-final-roof');
const btnTopClickBuild = document.getElementById('btn-top-click-build');
const cadToolbarOverlay = document.querySelector('.cad-toolbar-overlay');
const btnPresentationMode = document.getElementById('btn-presentation-mode');
const btnMobilePanel = document.getElementById('btn-mobile-panel');
const btnCloseMobileDrawer = document.getElementById('btn-close-mobile-drawer');
const mobileDrawerBackdrop = document.getElementById('mobile-drawer-backdrop');
const btnTopPdf = document.getElementById('btn-top-pdf');
const btnTopVideo = document.getElementById('btn-top-video');
const currentTubeCard = document.getElementById('current-tube-card');
const ctcStepBadge = document.getElementById('ctc-step-badge');
const ctcStageLabel = document.getElementById('ctc-stage-label');
const btnCtcCollapse = document.getElementById('btn-ctc-collapse');
const ctcLength = document.getElementById('ctc-length');
const ctcColorDot = document.getElementById('ctc-color-dot');
const ctcProfile = document.getElementById('ctc-profile');
const ctcWhere = document.getElementById('ctc-where');
const ctcPile = document.getElementById('ctc-pile');
const ctcAction = document.getElementById('ctc-action');
const btnHudNextTube = document.getElementById('btn-hud-next-tube');
const btnHudUndo = document.getElementById('btn-hud-undo');
const btnHudStage = document.getElementById('btn-hud-stage');
const btnHudReset = document.getElementById('btn-hud-reset');
const btnToolsMenu = document.getElementById('btn-tools-menu');
const toolsPopover = document.getElementById('tools-popover');
const cadDetailBox = document.getElementById('cad-detail-box');
const btnToggleDetail = document.getElementById('btn-toggle-detail');

const tabBom = document.getElementById('tab-bom');
const tabWorkshop = document.getElementById('tab-workshop');
const panelBom = document.getElementById('panel-bom');
const panelWorkshop = document.getElementById('panel-workshop');
const bomTotalPiecesBadge = document.getElementById('bom-total-pieces-badge');
const bomTotalBarsBadge = document.getElementById('bom-total-bars-badge');
const bomAuditBadge = document.getElementById('bom-audit-badge');
const bomColorTable = document.getElementById('bom-color-table');
const bomProfileTable = document.getElementById('bom-profile-table');
const bomAuditBox = document.getElementById('bom-audit-box');
const btnBomCuts = document.getElementById('btn-bom-cuts');
const btnBomCsv = document.getElementById('btn-bom-csv');
const btnBomPdf = document.getElementById('btn-bom-pdf');
const btnBomVideo = document.getElementById('btn-bom-video');

const deltaHSlider = document.getElementById('delta-h-slider');
const deltaHVal = document.getElementById('delta-h-val');
const rafterSpacingSlider = document.getElementById('rafter-spacing-slider');
const rafterSpacingVal = document.getElementById('rafter-spacing-val');
const slopeBadge = document.getElementById('slope-badge');

const progressPct = document.getElementById('progress-pct');
const progressBarFill = document.getElementById('progress-bar-fill');
const progressCount = document.getElementById('progress-count');

const btnAxesToggle = document.getElementById('btn-axes-toggle');
const btnOpenEngineering = document.getElementById('btn-open-engineering');
const btnOpenCutsCsv = document.getElementById('btn-open-cuts-csv');
const btnDownloadPdf = document.getElementById('btn-download-pdf');
const btnOpenVideo = document.getElementById('btn-open-video');

// Workshop & Saw Refs
const builderTray = document.getElementById('builder-tray');
const builderProgressText = document.getElementById('workshop-progress-text');
const btnBuilderGuided = document.getElementById('builder-mode-guided');
const btnBuilderFree = document.getElementById('btn-builder-free');
const btnClickModeOn = document.getElementById('btn-click-mode-on');
const btnClickModeOff = document.getElementById('btn-click-mode-off');
const btnClickNextTube = document.getElementById('btn-click-next-tube');
const sawBarSelect = document.getElementById('saw-bar-select');
const btnNewStockBar = document.getElementById('btn-saw-new-bar');
const sawRulerBar = document.getElementById('saw-ruler-bar');
const sawRulerInfo = document.getElementById('saw-ruler-info');
const sawLengthInput = document.getElementById('saw-length-input');
const sawLengthSlider = document.getElementById('saw-length-slider');
const btnCutOne = document.getElementById('btn-cut-one');
const btnCutFive = document.getElementById('btn-cut-five');
const sawPendingChips = document.getElementById('saw-pending-chips');
const workshopCutsCount = document.getElementById('workshop-cuts-count');
const workshopCutTray = document.getElementById('workshop-cut-tray');
const btnBuilderUndo = document.getElementById('btn-builder-undo');
const btnBuilderReset = document.getElementById('btn-builder-reset');
const btnAutoMountCuts = document.getElementById('btn-auto-mount-cuts');
const btnBuilderStage = document.getElementById('btn-builder-stage');
const workshopRemnantsInfo = document.getElementById('workshop-remnants-info');
const workshopRemnantsList = document.getElementById('workshop-remnants-list');
const workshopFinishToggles = document.getElementById('workshop-finish-toggles');
const dragCursorPill = document.getElementById('drag-cursor-pill');
const builderToastEl = document.getElementById('builder-toast');

const engineeringModal = document.getElementById('engineering-modal');
const btnCloseEngineering = document.getElementById('btn-close-engineering');
const btnEngDownloadCsv = document.getElementById('btn-eng-download-csv');
const btnEngDownloadPdf = document.getElementById('btn-eng-download-pdf');
const engTabFfd = document.getElementById('eng-tab-ffd');
const engTabCuts = document.getElementById('eng-tab-cuts');
const engTabCapacity = document.getElementById('eng-tab-capacity');
const engTabDetails = document.getElementById('eng-tab-details');

const exportModal = document.getElementById('export-modal');
const exportModalTitle = document.getElementById('export-modal-title');
const exportModalSubtitle = document.getElementById('export-modal-subtitle');
const btnCloseExport = document.getElementById('btn-close-export');
const exportPdfPanel = document.getElementById('export-pdf-panel');
const pdfStatusText = document.getElementById('pdf-status-text');
const pdfProgressFill = document.getElementById('pdf-progress-fill');
const pdfFileMeta = document.getElementById('pdf-file-meta');
const btnPdfRedownload = document.getElementById('btn-pdf-redownload');

const exportVideoPanel = document.getElementById('export-video-panel');
const videoSpeedSelect = document.getElementById('video-speed-select');
const btnVideoStart = document.getElementById('btn-video-start');
const btnVideoCancel = document.getElementById('btn-video-cancel');
const videoStatusText = document.getElementById('video-status-text');
const videoProgressFill = document.getElementById('video-progress-fill');
const videoPreviewWrap = document.getElementById('video-preview-wrap');
const videoPreview = document.getElementById('video-preview');
const btnVideoSave = document.getElementById('btn-video-save');

// =========================================================================
// THREE.JS SCENE SETUP (ESTILO PLANO CAD E-05)
// =========================================================================
function getSafeViewportSize() {
  const w = Math.max(200, viewport?.clientWidth || window.innerWidth || 800);
  const h = Math.max(200, viewport?.clientHeight || window.innerHeight || 600);
  return { w, h };
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.fog = null;

const initSize = getSafeViewportSize();
const camera = new THREE.PerspectiveCamera(44, initSize.w / initSize.h, 0.1, 180);
camera.position.copy(CAMERA_PRESETS.iso.pos);

const renderer = new THREE.WebGLRenderer({
  canvas: canvasEl,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setSize(initSize.w, initSize.h, false);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

function syncToolbarHeightVar() {
  if (!viewport || !cadToolbarOverlay) return;
  const h = Math.ceil(cadToolbarOverlay.getBoundingClientRect().height);
  if (h > 0) viewport.style.setProperty('--toolbar-h', `${h}px`);
}

function setMobileDrawerOpen(open) {
  state.mobileDrawerOpen = Boolean(open);
  document.body.classList.toggle('mobile-drawer-open', state.mobileDrawerOpen);
  mobileDrawerBackdrop?.classList.toggle('hidden', !state.mobileDrawerOpen);
  btnMobilePanel?.classList.toggle('active', state.mobileDrawerOpen);
}

function syncViewportSize() {
  const { w, h } = getSafeViewportSize();
  const aspect = w / h;
  if (!state.isExporting) {
    camera.fov = aspect < 1 ? Math.min(68, Math.max(44, 44 / Math.pow(aspect, 0.42))) : 44;
  }
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  syncToolbarHeightVar();
  syncClickBuildModeUI();
  if (window.innerWidth > 900 && state.mobileDrawerOpen) {
    setMobileDrawerOpen(false);
  }
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.copy(CAMERA_PRESETS.iso.target);
controls.minDistance = 4;
controls.maxDistance = 58;
controls.maxPolarAngle = Math.PI * 0.49;

const hemiLight = new THREE.HemisphereLight(0xffffff, 0xdbe2ea, 1.28);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffdf8, 1.25);
dirLight.position.set(16, 24, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 70;
dirLight.shadow.camera.left = -18;
dirLight.shadow.camera.right = 18;
dirLight.shadow.camera.top = 18;
dirLight.shadow.camera.bottom = -18;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.48);
fillLight.position.set(-14, 12, -16);
scene.add(fillLight);

let gridHelper = new THREE.GridHelper(34, 34, 0xe2e8f0, 0xf1f5f9);
gridHelper.position.set(5.15, -0.02, 7.2);
gridHelper.material.transparent = true;
gridHelper.material.opacity = 0.45;
scene.add(gridHelper);

let axesOverlay = createE04AxesAndDimensions({ deltaH: state.deltaH });
scene.add(axesOverlay);

const hoistGuides = createHoistGuides();
scene.add(hoistGuides.group);

const assemblyRoot = new THREE.Group();
assemblyRoot.name = 'assembly-root';
scene.add(assemblyRoot);

const rackGroup = create3DTubeRack();
scene.add(rackGroup);

const lastTubeHaloMesh = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  })
);
lastTubeHaloMesh.name = 'last-tube-halo';
lastTubeHaloMesh.renderOrder = 8;
lastTubeHaloMesh.visible = false;
scene.add(lastTubeHaloMesh);

const haloWorldPos = new THREE.Vector3();
const haloWorldQuat = new THREE.Quaternion();
const HIGHLIGHT_GOLD_COLOR = new THREE.Color(0xfacc15);

// =========================================================================
// RECONSTRUCCIÓN PARAMÉTRICA EN TIEMPO REAL (ΔH + SEPARACIÓN CABIOS)
// =========================================================================
function rebuildParametricStructure({ preserveStep = true } = {}) {
  if (ghostSlots) {
    scene.remove(ghostSlots.ghostGroup);
    ghostSlots.dispose();
    ghostSlots = null;
  }

  if (assembly) {
    for (const p of assembly.pieces) {
      assemblyRoot.remove(p.group);
    }
    assembly.dispose();
  }

  // Reconstruir cotas y altura roja de cumbrera
  if (axesOverlay) {
    scene.remove(axesOverlay);
    axesOverlay.traverse((ch) => {
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map) ch.material.map.dispose();
        ch.material.dispose();
      }
    });
  }
  axesOverlay = createE04AxesAndDimensions({ deltaH: state.deltaH });
  axesOverlay.visible = state.axesVisible;
  scene.add(axesOverlay);

  assembly = buildE04RoofAssembly({
    deltaH: state.deltaH,
    rafterSpacing: state.rafterSpacing,
  });

  pieceMap = new Map();
  pieceAnim = new Map();
  for (const p of assembly.pieces) {
    assemblyRoot.add(p.group);
    pieceMap.set(p.id, p);
    pieceAnim.set(p.id, { drop: 1, pulse: 0 });
  }

  barAnim = new Map();
  for (const b of assembly.barras3D) {
    barAnim.set(b.id, { drop: 1, pulse: 0 });
  }

  ghostSlots = createIndividualTubeGhosts(assembly.barras3D);
  ghostSlots.ghostGroup.visible = state.appMode === 'builder' && state.finalRoofMode !== 'solid';
  scene.add(ghostSlots.ghostGroup);

  currentSteps = getE04Steps(state.tileType, state.deltaH, state.rafterSpacing);
  const finishPieces = assembly.pieces.filter((p) => p.stageId === 5);
  workshopEngine.syncWithBars(assembly.barras3D, finishPieces);

  materialReport = computeMaterialReport(assembly.barras3D, {
    slope: assembly.metrics.slope,
    projectedAreaM2: assembly.metrics.projectedAreaM2,
    exactInclinedAreaM2: assembly.metrics.inclinedAreaM2,
  });
  engineering = computeDynamicEngineering({
    deltaH: state.deltaH,
    rafterSpacing: state.rafterSpacing,
    tileType: state.tileType,
    materialReport,
  });

  applyRoofOpacity(state.finalRoofMode === 'solid' ? 1.0 : 0.45);

  if (state.appMode === 'builder') {
    applyBuilderStateUI();
  } else if (state.appMode === 'cad') {
    applyCadSceneVisibility();
  } else {
    const stepToUse = preserveStep
      ? Math.min(state.currentStepIndex, currentSteps.length - 1)
      : currentSteps.length - 1;
    setStep(stepToUse, { animateEntry: false });
  }
  updateLiveSummaryUI();
  renderCadBomPanel();
  renderAllEngineeringTabs();
}

function updateLiveSummaryUI() {
  const g = engineering.geometry;

  deltaHVal.textContent = `${g.deltaH.toFixed(2)} m (+${g.ridgeHeightM.toFixed(2)} m)`;
  rafterSpacingVal.textContent = `${g.rafterSpacing.toFixed(2)} m`;
  slopeBadge.textContent = `${g.slopePct}% (${g.slopeDeg}°)`;
  if (cadTitle) {
    cadTitle.textContent = `ESTRUCTURA PARA LÁMINA DIRECTA - CUMBRERA ${g.deltaH.toFixed(2)} m`;
  }
  if (cadRafterCallout) {
    cadRafterCallout.textContent = `SOBRE CERCHAS (@ ${g.purlinSpacing.toFixed(2)} m · CAL. 2.0 mm)`;
  }

  if (engineering.valleySlopeAlert) {
    valleyAlertBanner.textContent = engineering.valleySlopeAlertMsg;
    valleyAlertBanner.classList.remove('hidden');
  } else {
    valleyAlertBanner.classList.add('hidden');
  }
}

function renderCadBomPanel() {
  if (!materialReport || !engineering) return;
  const tot = materialReport.totals;
  const aud = materialReport.audit;
  const g = engineering.geometry;

  if (bomTotalPiecesBadge) bomTotalPiecesBadge.textContent = `${tot.totalPieces} tubos`;
  if (bomTotalBarsBadge) bomTotalBarsBadge.textContent = `${tot.totalBars} barras 6m`;
  if (bomAuditBadge) {
    bomAuditBadge.className = `bom-badge ${aud.passed ? 'bom-badge-ok' : 'bom-badge-err'}`;
    bomAuditBadge.textContent = aud.passed ? '✓ Checksum exacto' : '⚠ Revisar suma';
  }

  if (bomColorTable) {
    bomColorTable.innerHTML = materialReport.byColor
      .map(
        (c) => `
        <details class="bom-color-row">
          <summary>
            <div class="bom-color-main">
              <span class="cad-swatch" style="background:${c.colorHex};margin-top:0;"></span>
              <div class="bom-color-title">
                <strong>${c.capa.toUpperCase()} · ${c.profileName}</strong>
                <small>${c.pieceCount} tubos (${c.netWeightKg} kg netos)</small>
              </div>
            </div>
            <div class="bom-color-nums">
              <strong>${c.netMeters.toFixed(2)} m</strong>
              <small>${c.exactBarsDecimal} b. teór. · ${c.separateFfdBars} FFD</small>
            </div>
          </summary>
          <div class="bom-zone-list">
            ${c.zones
              .map(
                (z) =>
                  `<div class="bom-zone-item"><span>${z.zone}</span><span><strong>${z.pieces}</strong> uds · ${z.meters.toFixed(2)} m</span></div>`
              )
              .join('')}
          </div>
        </details>
      `
      )
      .join('');
  }

  if (bomProfileTable) {
    bomProfileTable.innerHTML = materialReport.profiles
      .map((p) => {
        const swatches = `<span class="cad-swatch" style="background:${p.profile.colorHex};margin-top:0;"></span>${
          p.profile.secondaryColorHex
            ? `<span class="cad-swatch" style="background:${p.profile.secondaryColorHex};margin-top:0;"></span>`
            : ''
        }`;
        const savingsHtml =
          p.combinedSavingsBars > 0
            ? `<div class="bom-savings-note">✓ Consolidar Naranja + Verde en 80×40 ahorra ${p.combinedSavingsBars} barra(s) de 6.00 m</div>`
            : '';
        return `
        <div class="bom-profile-row">
          <div class="bom-profile-top">
            <div style="display:flex;align-items:center;gap:5px;">${swatches}<strong>${p.profile.shortName} mm</strong></div>
            <span>${p.pieceCount} uds · ${p.netMeters} m netos</span>
          </div>
          <div class="bom-profile-metrics">
            <div class="bom-metric-cell"><span>Mín. FFD 6m</span><strong>${p.barsToBuy} barras</strong></div>
            <div class="bom-metric-cell"><span>Pedido (+5%)</span><strong>${p.recommendedOrderBars} barras</strong></div>
            <div class="bom-metric-cell"><span>Peso FFD</span><strong>${p.boughtWeightKg} kg</strong></div>
            <div class="bom-metric-cell"><span>Disco (5mm)</span><strong>${p.totalKerfMeters.toFixed(3)} m</strong></div>
            <div class="bom-metric-cell"><span>Retazos</span><strong>${p.remnantMeters} m</strong></div>
            <div class="bom-metric-cell"><span>Desperdicio</span><strong>${p.wastePct}%</strong></div>
          </div>
          ${savingsHtml}
        </div>
      `;
      })
      .join('');
  }

  if (bomAuditBox) {
    bomAuditBox.innerHTML = `
      <div><strong>Total Acero FFD:</strong> ${tot.totalBars} barras 6.00 m = <strong>${tot.totalSteelKg} kg</strong> (+3% placas: ${tot.accessoriesKg} kg)</div>
      <div><strong>Pedido Obra (+5% conting.):</strong> ${tot.totalRecommendedBars} barras (${tot.recommendedSteelKg} kg)</div>
      <div><strong>Desperdicio global:</strong> ${tot.totalWasteMeters} m (${tot.totalWastePct}%) · Disco: ${tot.totalKerfMeters} m · Retazos: ${tot.totalRemnantMeters} m</div>
      <div><strong>Lámina directa (+8% cortes):</strong> <strong>${g.purchaseAreaM2} m²</strong> (real 3D: ${g.inclinedAreaM2} m² · planta: ${g.projectedAreaM2} m²)</div>
      <div style="margin-top:3px;color:#047857;font-weight:700;">
        Auditoría: ∑Color (${aud.sumByColorMeters} m) = ∑Calibre (${aud.sumByProfileMeters} m) · Δ=${aud.metersDiff} m · Balance=${aud.balanceDiff} m
      </div>
    `;
  }
}

// =========================================================================
// THEME, CAMERA & MATERIALS
// =========================================================================
function applyTheme(isDark) {
  state.isDarkTheme = Boolean(isDark);
}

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
  if (tbViewName) tbViewName.textContent = preset.hud;
  if (hudStagePill) hudStagePill.textContent = preset.hud;
  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === presetKey);
  });
}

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
        child.material.emissiveIntensity = amount * 0.48;
      } else {
        child.material.emissive.copy(child.userData.origEmissive);
        child.material.emissiveIntensity = 0;
      }
    }
  });
}

function applyRoofOpacity(val) {
  state.roofOpacity = val;
  if (!assembly) return;
  const { mats, pieces } = assembly;

  const applyMat = (mat, op) => {
    mat.transparent = op < 0.99;
    mat.opacity = op;
    mat.depthWrite = op > 0.85;
    mat.needsUpdate = true;
  };

  const capOp = Math.min(1, Math.max(0.45, val + 0.42));

  applyMat(mats.tileMat, val);
  applyMat(mats.ridgeCapMat, capOp);

  for (const p of pieces) {
    if (p.layer === 'cubierta') {
      p.group.traverse((child) => {
        if (child.isMesh && child.userData.clonedMat) {
          if (p.id === 'cubierta-lamina-directa') applyMat(child.material, val);
          else if (p.id === 'caballetes-remates-finales') applyMat(child.material, capOp);
        }
      });
    }
  }
}

// =========================================================================
// STEP & VISIBILITY LOGIC
// =========================================================================
function syncLayerTogglesUI() {
  document.querySelectorAll('[data-cad-layer]').forEach((btn) => {
    btn.classList.toggle('active', state.visibleLayers.has(btn.dataset.cadLayer));
  });
}

function applyCadSceneVisibility() {
  if (!assembly) return;
  const forceFinalRoof = state.finalRoofMode !== 'off';
  for (const p of assembly.pieces) {
    const layerOn = state.visibleLayers.has(p.layer);
    if (p.stageId === 5) {
      p.group.visible = forceFinalRoof && layerOn;
    } else {
      p.group.visible = layerOn;
      if (p.id === 'anillo-perimetral-azul') {
        p.group.traverse((ch) => {
          if (ch.isMesh && !ch.userData.barId) ch.visible = layerOn;
        });
      }
    }
  }
  for (const b of assembly.barras3D) {
    if (b.mesh) {
      const layerOn = state.visibleLayers.has(b.capa);
      b.mesh.visible = layerOn;
      b.mesh.position.copy(b.basePos);
      setMeshHighlight(b.mesh, 0);
    }
  }
  if (ghostSlots) ghostSlots.ghostGroup.visible = false;
  rackGroup.visible = false;
}

function cycleFinalRoofMode() {
  const next = state.finalRoofMode === 'off' ? 'ghost' : state.finalRoofMode === 'ghost' ? 'solid' : 'off';
  setFinalRoofMode(next);
}

function setFinalRoofMode(mode) {
  state.finalRoofMode = mode;
  if (btnToggleFinalRoof) {
    btnToggleFinalRoof.classList.toggle('state-ghost', mode === 'ghost');
    btnToggleFinalRoof.classList.toggle('state-solid', mode === 'solid');
    btnToggleFinalRoof.textContent =
      mode === 'ghost'
        ? 'Techo Final: Fantasma'
        : mode === 'solid'
        ? 'Techo Final: Sólido'
        : 'Techo Final: Off';
  }
  if (mode === 'ghost') applyRoofOpacity(0.45);
  else if (mode === 'solid') applyRoofOpacity(1.0);
  if (state.appMode === 'builder') applyBuilderStateUI();
  else applyCadSceneVisibility();
}

function getActivePieceIdsUpToStep(stepIdx) {
  const active = new Set();
  for (let i = 0; i <= stepIdx; i++) {
    active.add(currentSteps[i].pieceId);
  }
  return active;
}

function setStep(newIdx, { animateEntry = true } = {}) {
  const clamped = Math.max(0, Math.min(currentSteps.length - 1, newIdx));
  const prevIdx = state.currentStepIndex;
  state.currentStepIndex = clamped;

  if (state.appMode === 'builder') return;

  const activeIds = getActivePieceIdsUpToStep(clamped);
  const currentPieceId = currentSteps[clamped].pieceId;
  state.selectedPieceId = currentPieceId;
  state.activeMountingPieceId = animateEntry ? currentPieceId : null;

  for (let i = 0; i < currentSteps.length; i++) {
    const id = currentSteps[i].pieceId;
    const piece = pieceMap.get(id);
    if (!piece) continue;

    const inStep = activeIds.has(id);
    const layerOn = state.visibleLayers.has(piece.layer);
    const wasVisible = piece.group.visible;
    piece.group.visible = inStep && layerOn;

    const anim = pieceAnim.get(id);
    if (animateEntry && inStep && (!wasVisible || i === clamped) && i >= prevIdx) {
      anim.drop = 0;
      anim.pulse = 1;
    } else if (id === currentPieceId && animateEntry) {
      anim.pulse = 1;
    } else if (!animateEntry) {
      anim.drop = 1;
    }
  }

  if (!animateEntry) hoistGuides.clear();
  renderInspector(clamped);
}

function renderInspector(stepIdx) {
  const step = currentSteps[stepIdx];
  if (!step) return;
  if (hudInstructionPill) {
    hudInstructionPill.textContent = `Paso ${stepIdx + 1}/${currentSteps.length}: ${step.title}`;
  }
}

function findLastIndexOfStage(stageId) {
  let idx = 0;
  for (let i = 0; i < currentSteps.length; i++) {
    if (currentSteps[i].stageId === stageId) idx = i;
  }
  return idx;
}

function jumpToStage(stageId) {
  const firstIdx = currentSteps.findIndex((s) => s.stageId === stageId);
  if (firstIdx < 0) return;
  stopPlayback();
  if (state.granularity === 'stage') setStep(findLastIndexOfStage(stageId), { animateEntry: true });
  else setStep(firstIdx, { animateEntry: true });
}

function stepForward() {
  if (state.granularity === 'piece') {
    if (state.currentStepIndex < currentSteps.length - 1) {
      setStep(state.currentStepIndex + 1, { animateEntry: true });
      return true;
    }
    return false;
  }
  const currStage = currentSteps[state.currentStepIndex].stageId;
  if (currStage < E04_STAGES.length - 1) {
    setStep(findLastIndexOfStage(currStage + 1), { animateEntry: true });
    return true;
  }
  return false;
}

function stepBackward() {
  if (state.granularity === 'piece') {
    if (state.currentStepIndex > 0) setStep(state.currentStepIndex - 1, { animateEntry: false });
    return;
  }
  const currStage = currentSteps[state.currentStepIndex].stageId;
  if (currStage > 0) setStep(findLastIndexOfStage(currStage - 1), { animateEntry: false });
}

function startPlayback() {
  if (state.isPlaying) {
    stopPlayback();
    return;
  }
  if (state.currentStepIndex >= currentSteps.length - 1) {
    setStep(0, { animateEntry: true });
  }
  state.isPlaying = true;
  scheduleNextTick();
}

function scheduleNextTick() {
  clearTimeout(state.playTimer);
  if (!state.isPlaying) return;
  state.playTimer = setTimeout(() => {
    const moved = stepForward();
    if (moved) scheduleNextTick();
    else stopPlayback();
  }, state.playSpeedMs);
}

function stopPlayback() {
  state.isPlaying = false;
  clearTimeout(state.playTimer);
}

// =========================================================================
// MODAL DE CÓMPUTO FFD, PLAN DE CORTES, CAPACIDAD Y 4 PARADAS
// =========================================================================
function renderAllEngineeringTabs() {
  if (!materialReport || !engineering) return;
  const g = engineering.geometry;
  const tot = materialReport.totals;
  const loads = engineering.loads;

  // TAB 1: Cómputo Auditado por Color y Calibre (Barras 6.00 m)
  const aud = materialReport.audit;
  engTabFfd.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Barras Mínimas FFD (6.00 m)</div>
        <div class="kpi-val">${tot.totalBars} barras</div>
        <div class="kpi-sub">Pedido obra (+5%): <strong>${tot.totalRecommendedBars} barras</strong> · ${tot.totalNetMeters} m netos</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Acero Total (+3% Placas/Sold.)</div>
        <div class="kpi-val">${tot.totalSteelKg} kg</div>
        <div class="kpi-sub">Con pedido +5%: <strong>${tot.recommendedSteelKg} kg</strong> (${loads.steelPerM2Inclined} kg/m²)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Pérdida Real (Disco + Retazos)</div>
        <div class="kpi-val">${tot.totalWasteMeters} m (${tot.totalWastePct}%)</div>
        <div class="kpi-sub">Disco 5 mm: ${tot.totalKerfMeters} m · Retazos: ${tot.totalRemnantMeters} m</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Lámina Directa (+8% Cortes)</div>
        <div class="kpi-val">${g.purchaseAreaM2} m²</div>
        <div class="kpi-sub">${g.inclinedAreaM2} m² reales 3D · ${g.projectedAreaM2} m² planta</div>
      </div>
    </div>

    <h3 style="margin:10px 0 4px;font-size:13px;">A. Desglose Exacto por Color y Calibre (3 Capas)</h3>
    <table class="eng-table">
      <thead>
        <tr>
          <th>Capa de Color</th>
          <th>Calibre</th>
          <th>Tubos</th>
          <th>Metros Netos</th>
          <th>Barras Teóricas</th>
          <th>Barras FFD Separado</th>
          <th>Peso Neto</th>
        </tr>
      </thead>
      <tbody>
        ${materialReport.byColor
          .map(
            (c) => `
          <tr>
            <td><span class="swatch" style="background:${c.colorHex}"></span> <strong>${c.name}</strong></td>
            <td>${c.profileName}</td>
            <td>${c.pieceCount}</td>
            <td><strong>${c.netMeters} m</strong></td>
            <td>${c.exactBarsDecimal}</td>
            <td>${c.separateFfdBars} u</td>
            <td>${c.netWeightKg} kg</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>

    <h3 style="margin:14px 0 4px;font-size:13px;">B. Consolidado Real de Compra por Calibre (Comparte Retazos)</h3>
    <table class="eng-table">
      <thead>
        <tr>
          <th>Perfil Estructural (L = 6.00 m)</th>
          <th>Tubos</th>
          <th>Metros Netos</th>
          <th>Mín. FFD 6.00 m</th>
          <th>Pedido Obra (+5%)</th>
          <th>Disco + Retazos</th>
          <th>Peso Comprado</th>
        </tr>
      </thead>
      <tbody>
        ${materialReport.profiles
          .map(
            (p) => `
          <tr>
            <td>
              <span class="swatch" style="background:${p.profile.colorHex}"></span>
              ${p.profile.secondaryColorHex ? `<span class="swatch" style="background:${p.profile.secondaryColorHex}"></span>` : ''}
              <strong>${p.profile.name}</strong><br/>
              <span class="hint">${p.profile.usage}</span>
              ${p.combinedSavingsBars > 0 ? `<div class="hint" style="color:#1d4ed8;font-weight:700;">Ahorra ${p.combinedSavingsBars} barra(s) consolidando Naranja + Verde en 80×40</div>` : ''}
            </td>
            <td>${p.pieceCount}</td>
            <td>${p.netMeters} m</td>
            <td><strong>${p.barsToBuy} uds</strong></td>
            <td><strong>${p.recommendedOrderBars} uds</strong></td>
            <td>${p.wasteMeters} m (${p.wastePct}%)</td>
            <td><strong>${p.boughtWeightKg} kg</strong></td>
          </tr>
        `
          )
          .join('')}
        <tr>
          <td><strong>Accesorios (+3% placas base 3/8", cartelas y soldadura)</strong></td>
          <td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>
          <td><strong>${tot.accessoriesKg} kg</strong></td>
        </tr>
        <tr>
          <td><strong>TOTAL ACERO ESTRUCTURAL</strong></td>
          <td><strong>${tot.totalPieces}</strong></td>
          <td><strong>${tot.totalNetMeters} m</strong></td>
          <td><strong>${tot.totalBars} barras</strong></td>
          <td><strong>${tot.totalRecommendedBars} barras</strong></td>
          <td><strong>${tot.totalWasteMeters} m (${tot.totalWastePct}%)</strong></td>
          <td><strong>${tot.totalSteelKg} kg</strong></td>
        </tr>
      </tbody>
    </table>
    <div class="verdict-box" style="margin-top:10px;">
      <strong>Auditoría Checksum (${aud.passed ? 'OK' : 'REVISAR'}):</strong>
      ∑Colores = ${aud.sumByColorMeters} m (${aud.sumByColorPieces} uds) ·
      ∑Calibres = ${aud.sumByProfileMeters} m (${aud.sumByProfilePieces} uds) ·
      Δ=${aud.metersDiff} m · Balance de barra Δ=${aud.balanceDiff} m.
    </div>
  `;

  // TAB 2: Plan de cortes para el herrero
  engTabCuts.innerHTML = `
    <p class="hint" style="margin-bottom:10px;">
      Lista de corte exacta generada por el empaque First Fit Decreasing (FFD) para barras comerciales de 6.00 m (incluye 5 mm por corte adicional y empalmes sobre apoyo para tramos &gt; 6.00 m).
    </p>
    <div class="cut-list-grid">
      ${materialReport.profiles
        .map(
          (p) => `
        <div class="eng-card">
          <div class="eng-card-head">
            <h3><span class="swatch" style="background:${p.profile.colorHex}"></span> ${p.profile.name}</h3>
            <span class="stage-badge">${p.barsToBuy} barras 6.00 m · Desp. ${p.wastePct}%</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px;">
            ${p.cutPlan
              .map(
                (bar) => `
              <div class="cut-bar-row">
                <strong>Barra #${bar.barNumber} [${bar.profileShort}]:</strong>
                ${bar.cuts.map((c) => `${c.len.toFixed(2)} m <span style="color:var(--muted);">(${c.label})</span>`).join(' + ')}
                | <strong>Sobrante: ${bar.waste.toFixed(3)} m</strong>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  // TAB 3: Capacidad portante (Lámina Directa)
  engTabCapacity.innerHTML = `
    ${
      engineering.valleySlopeAlert
        ? `<div class="verdict-box" style="border-color:#dc2626;background:rgba(220,38,38,0.12);color:#dc2626;margin-bottom:10px;"><strong>${engineering.valleySlopeAlertMsg}</strong></div>`
        : ''
    }
    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Carga de Servicio (D + Lr)</div>
        <div class="kpi-val">${loads.serviceKgM2} kg/m²</div>
        <div class="kpi-sub">Total techo: ${loads.totalServiceTons} toneladas</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Carga Última LRFD</div>
        <div class="kpi-val">${loads.lrfdKgM2} kg/m²</div>
        <div class="kpi-sub">1.2D + 1.6Lr + 0.5W (${loads.totalLrfdTons} t)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Pendiente Faldón / Limahoya</div>
        <div class="kpi-val">${g.slopePct}% / ${g.valleySlopePct}%</div>
        <div class="kpi-sub">Cumbrera +${g.ridgeHeightM.toFixed(2)} m · Alero +${g.eaveHeightM.toFixed(2)} m</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Sistema de Cubierta</div>
        <div class="kpi-val">${engineering.tileType === 'termoacustica' ? 'Termoacúst.' : 'Lámina Cal.26'}</div>
        <div class="kpi-sub">${engineering.tileShortLabel}</div>
      </div>
    </div>

    <div class="eng-card">
      <div class="eng-card-head">
        <h3>Desglose de Cargas (Acero Real FFD + Lámina Directa sobre Correas)</h3>
        <span class="stage-badge">${engineering.tileShortLabel}</span>
      </div>
      <table class="eng-table">
        <thead>
          <tr><th>Componente</th><th>Inclinada</th><th>Proyectada Planta (× ${g.slopeFactor})</th></tr>
        </thead>
        <tbody>
          <tr><td>Acero estructural real (3 capas / 2 calibres FFD)</td><td>${loads.steelPerM2Inclined} kg/m²</td><td>${(loads.steelPerM2Inclined * g.slopeFactor).toFixed(1)} kg/m²</td></tr>
          <tr><td>${engineering.tileShortLabel}</td><td>${loads.sheetKgM2.toFixed(1)} kg/m²</td><td>${(loads.sheetKgM2 * g.slopeFactor).toFixed(1)} kg/m²</td></tr>
          <tr><td>Accesorios / tornillería EPDM / luminarias</td><td>${loads.mepKgM2.toFixed(1)} kg/m²</td><td>${(loads.mepKgM2 * g.slopeFactor).toFixed(1)} kg/m²</td></tr>
          <tr><td><strong>Subtotal Carga Muerta (D)</strong></td><td><strong>${loads.deadInclinedKgM2} kg/m²</strong></td><td><strong>${loads.deadHorizontalKgM2} kg/m² (${loads.totalDeadTons} t)</strong></td></tr>
        </tbody>
      </table>
    </div>

    <div class="eng-card">
      <div class="eng-card-head"><h3>Verificación en Claros de 3.43 m (Correas 80×40×2.0 vs 60×40×1.8 mm)</h3></div>
      <table class="eng-table">
        <thead>
          <tr><th>Elemento</th><th>Demanda vs Capacidad</th><th>Deflexión / Criterio</th><th style="width:110px;">Uso D/C</th><th>Estado</th></tr>
        </thead>
        <tbody>
          ${engineering.elementChecks
            .map(
              (el) => `
            <tr>
              <td><strong>${el.element}</strong></td>
              <td>${el.demand}</td>
              <td>${el.deflection}</td>
              <td>
                <strong>${el.dcPct}%</strong>
                <div class="dc-bar-track"><div class="dc-bar-fill" style="width:${Math.min(100, el.dcPct)}%"></div></div>
              </td>
              <td><span class="status-ok">${el.status}</span></td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  // TAB 4: Detalles constructivos de montaña y 4 paradas obligatorias
  engTabDetails.innerHTML = `
    <div class="eng-card">
      <div class="eng-card-head"><h3>Detalles Constructivos Obligatorios para Clima de Montaña</h3></div>
      <table class="eng-table">
        <thead><tr><th>Detalle</th><th>Especificación</th><th>Descripción en Obra</th></tr></thead>
        <tbody>
          ${CONSTRUCTIVE_DETAILS.map(
            (d) => `<tr><td><strong>${d.title}</strong></td><td>${d.spec}</td><td>${d.description}</td></tr>`
          ).join('')}
        </tbody>
      </table>
    </div>
    <div class="eng-card">
      <div class="eng-card-head"><h3>Escantillón en Piso y 4 Paradas Obligatorias de Inspección</h3></div>
      <table class="eng-table">
        <thead><tr><th>Parada</th><th>Punto de Control</th><th>Criterio de Aceptación antes de Avanzar</th></tr></thead>
        <tbody>
          ${HOLD_POINTS.map(
            (hp) => `<tr><td><strong>${hp.stage}</strong></td><td><strong>${hp.title}</strong></td><td>${hp.criteria}</td></tr>`
          ).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// =========================================================================
// EXPORTACIÓN CSV, PDF Y VIDEO HD
// =========================================================================
function downloadCsvFile() {
  const csv = generateCutListCsv(materialReport);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Lista-Cortes-Herrero-E04.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function snapshotCurrentState() {
  return {
    appMode: state.appMode,
    stepIndex: state.currentStepIndex,
    explodeTarget: state.explodeTarget,
    explodeCurrent: state.explodeCurrent,
    roofOpacity: state.roofOpacity,
    finalRoofMode: state.finalRoofMode,
    selectedPieceId: state.selectedPieceId,
    activeMountingPieceId: state.activeMountingPieceId,
    visibleLayers: new Set(state.visibleLayers),
    camPos: camera.position.clone(),
    camTarget: controls.target.clone(),
  };
}

function restoreSnapshotState(snap) {
  state.appMode = snap.appMode;
  state.finalRoofMode = snap.finalRoofMode || 'off';
  state.visibleLayers = new Set(snap.visibleLayers);
  state.explodeTarget = snap.explodeTarget;
  state.explodeCurrent = snap.explodeCurrent;
  state.selectedPieceId = snap.selectedPieceId;
  state.activeMountingPieceId = snap.activeMountingPieceId;
  applyRoofOpacity(snap.roofOpacity);
  if (snap.appMode === 'builder') {
    if (ghostSlots) ghostSlots.ghostGroup.visible = state.finalRoofMode !== 'solid';
    rackGroup.visible = true;
    applyBuilderStateUI({ animateBarIds: [] });
  } else if (snap.appMode === 'cad') {
    applyCadSceneVisibility();
  } else {
    if (ghostSlots) ghostSlots.ghostGroup.visible = false;
    rackGroup.visible = false;
    resetIndividualMeshesForViewerMode();
    setStep(snap.stepIndex, { animateEntry: false });
  }
  camera.position.copy(snap.camPos);
  controls.target.copy(snap.camTarget);
  controls.update();
  stepAndRenderFrame(0);
}

function captureWebGLJpegBytes(stepIdx) {
  try {
    setStep(stepIdx, { animateEntry: false });
    state.selectedPieceId = null;
    state.activeMountingPieceId = null;
    state.explodeTarget = 0;
    state.explodeCurrent = 0;
    stepAndRenderFrame(0);
    return dataUrlToUint8Array(renderer.domElement.toDataURL('image/jpeg', 0.9));
  } catch {
    return null;
  }
}

async function startPdfExportWorkflow() {
  if (state.isExporting) return;
  stopPlayback();
  state.isExporting = true;
  syncViewportSize();

  if (exportModalTitle) exportModalTitle.textContent = 'Descargar Memoria de Obra, Plan de Cortes y Pasos en PDF';
  if (exportModalSubtitle) exportModalSubtitle.textContent = 'Incluye suma por color/calibre, FFD en barras de 6.00 m, detalles de montaña, 4 paradas, capturas 3D y 22 pasos';
  exportPdfPanel?.classList.remove('hidden');
  exportVideoPanel?.classList.add('hidden');
  btnPdfRedownload?.classList.add('hidden');
  if (pdfFileMeta) pdfFileMeta.textContent = '';
  if (pdfProgressFill) pdfProgressFill.style.width = '10%';
  if (pdfStatusText) pdfStatusText.textContent = 'Capturando vistas 3D de las 4 capas...';
  exportModal?.classList.remove('hidden');

  const prev = snapshotCurrentState();
  try {
    state.appMode = 'viewer';
    if (ghostSlots) ghostSlots.ghostGroup.visible = false;
    rackGroup.visible = false;
    resetIndividualMeshesForViewerMode();
    state.visibleLayers = new Set(LAYER_DEFS.map((l) => l.id));
    applyRoofOpacity(0.45);
    camera.position.copy(CAMERA_PRESETS.isoE04.pos);
    controls.target.copy(CAMERA_PRESETS.isoE04.target);
    controls.update();

    await new Promise((r) => setTimeout(r, 40));
    const titleImageJpeg = captureWebGLJpegBytes(currentSteps.length - 1);
    if (pdfProgressFill) pdfProgressFill.style.width = '30%';

    const milestoneSteps = [
      { idx: 1, label: 'Etapa 0 · 19 Columnas C1 (incl. Col. 19)' },
      { idx: 2, label: 'Etapa 1 · Anillo Perimetral Azul 100×100' },
      { idx: 11, label: 'Etapa 2 · Cerchas Naranjas y Cruces X' },
      { idx: 13, label: 'Etapa 3 · Ménsulas 0.60 m y Rieles Canal' },
      { idx: 17, label: 'Etapa 4 · Correas Horizontales Verdes 80×40' },
      { idx: currentSteps.length - 1, label: 'Etapa 5 · Canales Cal. 24–26 y Lámina Directa' },
    ];
    const stageSnapshots = [];
    for (let i = 0; i < milestoneSteps.length; i++) {
      const jpeg = captureWebGLJpegBytes(milestoneSteps[i].idx);
      if (jpeg) stageSnapshots.push({ label: milestoneSteps[i].label, jpeg });
      if (pdfProgressFill) pdfProgressFill.style.width = `${30 + Math.round(((i + 1) / milestoneSteps.length) * 35)}%`;
    }

    if (pdfStatusText) pdfStatusText.textContent = 'Cargando imagen de referencia Plano E-04...';
    let referenceImageJpeg = null;
    for (const refUrl of ['/imagenes/montaje-estructural-con-techo.jpeg', '../../montaje-estructural-con-techo.jpeg']) {
      try {
        const res = await fetch(refUrl);
        if (res.ok) {
          referenceImageJpeg = new Uint8Array(await res.arrayBuffer());
          break;
        }
      } catch {
        referenceImageJpeg = null;
      }
    }

    if (pdfProgressFill) pdfProgressFill.style.width = '82%';
    if (pdfStatusText) pdfStatusText.textContent = 'Compilando documento PDF...';
    await new Promise((r) => setTimeout(r, 30));

    const pdfOptions = {
      titleImageJpeg,
      referenceImageJpeg,
      stageSnapshots,
      steps: currentSteps,
      stages: E04_STAGES,
      holdPoints: HOLD_POINTS,
      details: CONSTRUCTIVE_DETAILS,
      materialReport,
      engineering,
    };
    state.lastPdfOptions = pdfOptions;
    const out = downloadE04Pdf(pdfOptions);

    if (pdfProgressFill) pdfProgressFill.style.width = '100%';
    if (pdfStatusText) pdfStatusText.textContent = '¡PDF generado y descargado correctamente!';
    if (pdfFileMeta) pdfFileMeta.textContent = `Archivo: ${out.filename} · ${(out.sizeBytes / 1024).toFixed(0)} KB · ${materialReport.totals.totalBars} barras 6.00 m (${materialReport.totals.totalSteelKg} kg)`;
    btnPdfRedownload?.classList.remove('hidden');
  } catch (err) {
    if (pdfStatusText) pdfStatusText.textContent = `Error al generar PDF: ${err.message}`;
  } finally {
    restoreSnapshotState(prev);
    state.isExporting = false;
  }
}

function openVideoExportModal() {
  stopPlayback();
  if (exportModalTitle) exportModalTitle.textContent = 'Grabar y Descargar Video HD del Montaje Optimizado';
  if (exportModalSubtitle) exportModalSubtitle.textContent = 'Secuencia completa (22 pasos · 4 capas) en 1280×720 con parámetros y acero FFD en vivo';
  exportPdfPanel?.classList.add('hidden');
  exportVideoPanel?.classList.remove('hidden');
  if (videoProgressFill) videoProgressFill.style.width = '0%';
  if (videoStatusText) videoStatusText.textContent = 'Listo para grabar el montaje optimizado de 4 capas en 1280×720 a 30 fps.';
  if (!state.lastVideoUrl) videoPreviewWrap?.classList.add('hidden');
  exportModal?.classList.remove('hidden');
}

function openAndStartVideoExport() {
  openVideoExportModal();
  setTimeout(() => {
    if (!state.isExporting) startVideoRecordingWorkflow();
  }, 40);
}

async function startVideoRecordingWorkflow() {
  if (state.isExporting) return;
  stopPlayback();
  state.isExporting = true;

  const prev = snapshotCurrentState();
  state.videoAbortController = new AbortController();

  btnVideoStart.disabled = true;
  btnVideoCancel.classList.remove('hidden');
  videoPreviewWrap.classList.add('hidden');
  videoProgressFill.style.width = '0%';
  videoStatusText.textContent = 'Iniciando grabación HD 720p...';

  try {
    state.appMode = 'viewer';
    if (ghostSlots) ghostSlots.ghostGroup.visible = false;
    rackGroup.visible = false;
    resetIndividualMeshesForViewerMode();
    state.visibleLayers = new Set(LAYER_DEFS.map((l) => l.id));
    applyRoofOpacity(0.45);
    state.explodeTarget = 0;
    state.explodeCurrent = 0;
    camera.position.copy(CAMERA_PRESETS.isoE04.pos);
    controls.target.copy(CAMERA_PRESETS.isoE04.target);
    controls.update();

    const stepDurationMs = Number(videoSpeedSelect.value) || 950;
    const result = await recordE04AssemblyVideo({
      getWebGLCanvas: () => renderer.domElement,
      renderFrame: (dt) => stepAndRenderFrame(dt),
      setStep: (idx) => setStep(idx, { animateEntry: true }),
      getStepInfo: (idx) => {
        const s = currentSteps[idx];
        const st = E04_STAGES.find((x) => x.id === s.stageId) || E04_STAGES[0];
        return { stageCode: st.code, title: s.title, axes: s.axes, material: s.material };
      },
      getHudSummary: () =>
        `ΔH=${state.deltaH.toFixed(2)}m (${engineering.geometry.slopePct}%) · ${materialReport.totals.totalSteelKg}kg (${materialReport.totals.totalBars} barras 6m) · ${engineering.tileShortLabel}`,
      totalSteps: currentSteps.length,
      stepDurationMs,
      signal: state.videoAbortController.signal,
      onProgress: ({ stepIndex, totalSteps, pct, stepTitle: sTitle }) => {
        videoProgressFill.style.width = `${pct}%`;
        videoStatusText.textContent = `Grabando paso ${stepIndex + 1}/${totalSteps} (${pct}%): ${sTitle}`;
      },
    });

    if (state.lastVideoUrl) URL.revokeObjectURL(state.lastVideoUrl);
    state.lastVideoUrl = result.url;
    videoPreview.src = result.url;
    btnVideoSave.href = result.url;
    btnVideoSave.download = result.filename;
    videoPreviewWrap.classList.remove('hidden');
    videoProgressFill.style.width = '100%';
    videoStatusText.textContent = `¡Video listo y descargado! (${result.filename} · ${result.durationSec} s)`;
  } catch (err) {
    videoStatusText.textContent =
      err.name === 'AbortError' ? 'Grabación cancelada.' : `No se pudo grabar el video: ${err.message}`;
  } finally {
    btnVideoStart.disabled = false;
    btnVideoCancel.classList.add('hidden');
    state.videoAbortController = null;
    restoreSnapshotState(prev);
    state.isExporting = false;
  }
}

// =========================================================================
// MODO TALLER DE CORTE 6.00 m Y ARMADO UNO A UNO
// =========================================================================
let toastTimer = null;
function showBuilderToast(msg, type = 'info') {
  if (!builderToastEl) return;
  clearTimeout(toastTimer);
  builderToastEl.textContent = msg;
  builderToastEl.classList.remove('hidden', 'error', 'success');
  if (type === 'error') builderToastEl.classList.add('error');
  else if (type === 'success') builderToastEl.classList.add('success');
  toastTimer = setTimeout(() => builderToastEl.classList.add('hidden'), 2800);
}

function resetIndividualMeshesForViewerMode() {
  lastTubeHaloMesh.visible = false;
  if (!assembly) return;
  for (const b of assembly.barras3D) {
    if (b.mesh) {
      b.mesh.visible = true;
      b.mesh.position.copy(b.basePos);
      setMeshHighlight(b.mesh, 0);
    }
  }
}

function setMeshHighlight(mesh, amount, colorHex = 0xf59e0b, tintStrength = 0) {
  if (!mesh || !mesh.material) return;
  if (!mesh.userData.clonedMat) {
    mesh.material = mesh.material.clone();
    mesh.userData.clonedMat = true;
    mesh.userData.origEmissive = mesh.material.emissive
      ? mesh.material.emissive.clone()
      : new THREE.Color(0x000000);
    mesh.userData.origColor = mesh.material.color ? mesh.material.color.clone() : null;
  }
  if (mesh.material.emissive) {
    if (amount > 0.01) {
      mesh.material.emissive.setHex(colorHex);
      mesh.material.emissiveIntensity = amount * 0.72;
    } else {
      mesh.material.emissive.copy(mesh.userData.origEmissive);
      mesh.material.emissiveIntensity = 0;
    }
  }
  if (mesh.material.color && mesh.userData.origColor) {
    if (amount > 0.01 && tintStrength > 0) {
      mesh.material.color.copy(mesh.userData.origColor).lerp(HIGHLIGHT_GOLD_COLOR, tintStrength);
    } else {
      mesh.material.color.copy(mesh.userData.origColor);
    }
  }
}

function renderCurrentTubeCard() {
  if (!currentTubeCard) return;
  const isBuilder = state.appMode === 'builder';
  currentTubeCard.classList.toggle('hidden', !isBuilder);
  if (!isBuilder) {
    state.lastInstalledBarId = null;
    lastTubeHaloMesh.visible = false;
    return;
  }

  const lastEntry = workshopEngine.getLastInstalledEntry();
  const stats = workshopEngine.getWorkshopStats();
  state.lastInstalledBarId = lastEntry?.type === 'tube' ? lastEntry.targetBar.id : null;

  let info = null;
  if (lastEntry?.type === 'tube') {
    info = describeBarForField(lastEntry.targetBar, {
      mountedIndex: stats.mountedTubes,
      totalTubes: stats.totalTubes,
      sourceBarNumber: lastEntry.sourceBarNumber,
      fromRemnant: lastEntry.fromRemnant,
    });
  } else if (lastEntry?.type === 'finish') {
    info = describeFinishForField(lastEntry.piece, {
      finishIndex: stats.finishCount,
      totalFinishes: stats.totalFinishCount,
    });
  } else {
    const firstBar = workshopEngine.bars.find(
      (b) => b.etapa === stats.activeStageId && !workshopEngine.installedTubeMap.has(b.id)
    );
    if (firstBar) {
      const preview = describeBarForField(firstBar, {
        mountedIndex: 0,
        totalTubes: stats.totalTubes,
        sourceBarNumber: 1,
        fromRemnant: false,
      });
      info = {
        ...preview,
        stepText: `0 de ${stats.totalTubes} tubos`,
        stageTitle: STAGE_PLAIN_TITLES[stats.activeStageId] || preview.stageTitle,
        where: `Siguiente: ${preview.where}`,
        action: 'Pulsa "+1 Siguiente Tubo" o toca una silueta 3D para colocar el primero.',
      };
    } else {
      info = {
        stepText: `0 de ${stats.totalTubes} tubos`,
        stageTitle: STAGE_PLAIN_TITLES[1],
        lengthText: '—',
        profileText: 'Listo para empezar',
        colorHex: '#1D4ED8',
        where: 'Pulsa "+1 Siguiente Tubo" o toca una silueta 3D',
        pileText: 'Montón M1 · Barra #1',
        action: 'Se coloca el primer tubo sobre las columnas traseras y se suelda a nivel.',
      };
    }
  }

  currentTubeCard.style.setProperty('--ctc-accent', info.colorHex);
  if (ctcStepBadge) ctcStepBadge.textContent = info.stepText;
  if (ctcStageLabel) ctcStageLabel.textContent = info.stageTitle;
  if (ctcLength) ctcLength.textContent = info.lengthText;
  if (ctcColorDot) ctcColorDot.style.background = info.colorHex;
  if (ctcProfile) ctcProfile.textContent = info.profileText;
  if (ctcWhere) ctcWhere.textContent = info.where;
  if (ctcPile) ctcPile.textContent = info.pileText;
  if (ctcAction) ctcAction.textContent = info.action;
}

function setPresentationMode(enabled) {
  state.presentationMode = Boolean(enabled);
  document.body.classList.toggle('presentation-mode', state.presentationMode);
  if (btnPresentationMode) {
    btnPresentationMode.classList.toggle('active', state.presentationMode);
    btnPresentationMode.textContent = state.presentationMode ? '📺 Salir Presentación' : '📺 Presentación';
  }
  syncViewportSize();
  requestAnimationFrame(syncViewportSize);
}

function syncClickBuildModeUI() {
  const isBuilder = state.appMode === 'builder';
  const compact = window.innerWidth <= 640;
  if (btnTopClickBuild) {
    btnTopClickBuild.classList.toggle('active', isBuilder && state.clickBuildMode);
    btnTopClickBuild.textContent =
      isBuilder && state.clickBuildMode
        ? (compact ? '🔨 Armar ✓' : '🔨 Armar con Clic (Activo)')
        : (compact ? '🔨 Armar' : '🔨 Armar con Clic');
  }
  btnClickModeOn?.classList.toggle('active', state.clickBuildMode);
  btnClickModeOff?.classList.toggle('active', !state.clickBuildMode);
  if (hudInstructionPill && isBuilder) {
    hudInstructionPill.textContent = state.clickBuildMode
      ? 'Haz clic sobre una silueta 3D iluminada o pulsa +1 Siguiente Tubo'
      : 'Corta una medida en la sierra 6.00 m y arrástrala a su silueta 3D';
  }
}

function setAppMode(mode) {
  stopPlayback();
  state.appMode = mode;
  const isBuilder = mode === 'builder';
  const isCad = mode === 'cad';

  if (tabBom) tabBom.classList.toggle('active', isCad);
  if (tabWorkshop) tabWorkshop.classList.toggle('active', isBuilder);
  if (panelBom) panelBom.classList.toggle('hidden', !isCad);
  if (panelWorkshop) panelWorkshop.classList.toggle('hidden', !isBuilder);
  if (hudWorkshopBar) hudWorkshopBar.classList.toggle('hidden', !isBuilder);
  document.body.classList.toggle('builder-active', isBuilder);
  if (!isBuilder) lastTubeHaloMesh.visible = false;
  syncClickBuildModeUI();
  renderCurrentTubeCard();

  if (isBuilder) {
    if (ghostSlots) ghostSlots.ghostGroup.visible = state.finalRoofMode !== 'solid';
    rackGroup.visible = true;
    const activeStage = workshopEngine.getActiveStageId();
    const firstPending = workshopEngine.bars.find(
      (b) => b.etapa === activeStage && !workshopEngine.installedTubeMap.has(b.id)
    );
    if (firstPending) {
      workshopEngine.setActivePerfil(firstPending.perfil);
      setSawLengthValue(firstPending.length);
    }
    applyBuilderStateUI({ animateBarIds: [] });
  } else if (isCad) {
    hoistGuides.clear();
    applyCadSceneVisibility();
  } else {
    if (ghostSlots) ghostSlots.ghostGroup.visible = false;
    rackGroup.visible = false;
    hoistGuides.clear();
    resetIndividualMeshesForViewerMode();
    setStep(state.currentStepIndex, { animateEntry: false });
  }
}

function setSawLengthValue(len) {
  const clamped = Math.max(0.1, Math.min(STOCK_BAR_LENGTH, Number(len) || 0.1));
  sawLengthInput.value = clamped.toFixed(2);
  sawLengthSlider.value = clamped.toFixed(2);
  renderSawRuler();
}

function renderSawRuler() {
  const perfil = workshopEngine.activePerfil;
  const activeBar = workshopEngine.ensureActiveBarForPerfil(perfil);
  const availBars = workshopEngine.getAvailableStockBars(perfil);

  sawBarSelect.innerHTML = '';
  for (const b of availBars) {
    const opt = document.createElement('option');
    opt.value = b.uid;
    opt.textContent = `Barra #${b.barNumber} (${b.remainingLength.toFixed(2)} m disp.)`;
    if (activeBar && b.uid === activeBar.uid) opt.selected = true;
    sawBarSelect.appendChild(opt);
  }

  const cutLen = Number(sawLengthInput.value) || 0;
  const rem = activeBar ? activeBar.remainingLength : 6.0;
  const used = STOCK_BAR_LENGTH - rem;
  const isExact = Math.abs(rem - cutLen) <= 0.004;
  const kerf = isExact ? 0 : SAW_KERF;
  const fits = cutLen >= 0.08 && cutLen + kerf <= rem + 1e-6;
  const afterCut = fits ? Math.max(0, rem - cutLen - kerf) : 0;

  if (sawRulerBar) {
    const usedW = ((used / STOCK_BAR_LENGTH) * 100).toFixed(2);
    const cutW = fits ? ((cutLen / STOCK_BAR_LENGTH) * 100).toFixed(2) : '0';
    sawRulerBar.innerHTML = `
      <div class="saw-seg-used" style="width:${usedW}%"></div>
      <div class="saw-seg-cut" style="width:${cutW}%"></div>
      ${fits && !isExact ? '<div class="saw-seg-kerf"></div>' : ''}
      <div class="saw-seg-rem"></div>
    `;
  }
  if (sawRulerInfo) {
    sawRulerInfo.textContent = fits
      ? `Barra #${activeBar.barNumber}: corte ${cutLen.toFixed(2)} m → sobra ${afterCut.toFixed(3)} m`
      : `No cabe ${cutLen.toFixed(2)} m en Barra #${activeBar?.barNumber || 1} (${rem.toFixed(2)} m lib.). Pulsa +6m`;
  }
}

function applyBuilderStateUI({ animateBarIds = [], animateFinishIds = [] } = {}) {
  if (!assembly) return;
  const animateBarSet = new Set(animateBarIds);
  const animateFinishSet = new Set(animateFinishIds);
  const forceFinalRoof = state.finalRoofMode !== 'off';

  for (const p of assembly.pieces) {
    const layerOn = state.visibleLayers.has(p.layer);
    if (p.stageId === 0) {
      p.group.visible = layerOn;
    } else if (p.stageId === 5) {
      p.group.visible = (forceFinalRoof || workshopEngine.installedFinishIds.has(p.id)) && layerOn;
      const anim = pieceAnim.get(p.id);
      if (anim && animateFinishSet.has(p.id)) {
        anim.drop = 0;
        anim.pulse = 1;
      }
    } else {
      // Etapas 1-4: visibilidad controlada tubo a tubo
      p.group.visible = layerOn;
      if (p.id === 'anillo-perimetral-azul') {
        const ringHasInstalled = assembly.barras3D.some(
          (b) => b.pieceId === p.id && workshopEngine.installedTubeMap.has(b.id)
        );
        p.group.traverse((ch) => {
          if (ch.isMesh && !ch.userData.barId) ch.visible = ringHasInstalled;
        });
      }
    }
  }

  for (const b of assembly.barras3D) {
    const isInstalled = workshopEngine.installedTubeMap.has(b.id);
    if (b.mesh) {
      b.mesh.visible = isInstalled;
      const anim = barAnim.get(b.id);
      if (anim) {
        if (animateBarSet.has(b.id)) {
          anim.drop = 0;
          anim.pulse = 1;
        } else if (!isInstalled) {
          anim.drop = 1;
          anim.pulse = 0;
        }
      }
    }
  }

  const stats = workshopEngine.getWorkshopStats();
  if (progressPct) progressPct.textContent = `${stats.pct}%`;
  if (progressBarFill) progressBarFill.style.width = `${stats.pct}%`;
  if (progressCount) progressCount.textContent = `${stats.mountedTubes} / ${stats.totalTubes} tubos · ${stats.totalBarsUsed} barras 6m`;
  if (builderProgressText) {
    builderProgressText.textContent = stats.isSteelComplete
      ? `Acero 100% · ${stats.mountedTubes}/${stats.totalTubes} tubos`
      : `Etapa ${stats.activeStageId} · ${stats.mountedTubes}/${stats.totalTubes} tubos`;
  }
  if (hudStagePill) {
    hudStagePill.textContent = stats.isSteelComplete
      ? `Acero 100% (${stats.totalTubes} tubos · ${stats.totalBarsUsed} b. 6m) · E5 disponible`
      : `Etapa ${stats.activeStageId} · ${stats.mountedTubes}/${stats.totalTubes} tubos (${stats.totalBarsUsed} b. 6m)`;
  }
  updateLiveSummaryUI();

  // Tabs de perfil en sierra
  document.querySelectorAll('.saw-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.profile === workshopEngine.activePerfil);
  });

  renderSawRuler();

  // Chips de medidas pendientes del perfil activo
  const pendingSummary = workshopEngine.getPendingLengthSummary(workshopEngine.activePerfil);
  sawPendingChips.innerHTML = '';
  for (const item of pendingSummary.slice(0, 10)) {
    const chip = document.createElement('button');
    chip.className = 'saw-chip';
    chip.title = `${item.sampleLabel} (Etapa ${item.etapa})`;
    chip.textContent = `${item.length.toFixed(2)} m (×${item.count})`;
    chip.addEventListener('click', () => setSawLengthValue(item.exactLength));
    sawPendingChips.appendChild(chip);
  }

  // Bandeja de piezas cortadas listas para arrastrar 1 a 1
  const cutGroups = workshopEngine.getCutGroups();
  workshopCutsCount.textContent = `${stats.unassignedCutsCount} uds`;
  workshopCutTray.innerHTML = '';
  if (cutGroups.length === 0) {
    workshopCutTray.innerHTML = `<p class="hint" style="margin:2px 0;">Sin piezas cortadas. Elige una medida arriba y pulsa <strong>✂ Cortar</strong>.</p>`;
  } else {
    for (const grp of cutGroups) {
      const profMeta = WORKSHOP_PROFILES.find((x) => x.id === grp.perfil);
      const cutId = grp.cutIds[0];
      const isSelected = grp.cutIds.includes(workshopEngine.selectedCutId);
      const card = document.createElement('div');
      card.className = 'cut-tray-card' + (isSelected ? ' selected' : '');
      card.innerHTML = `
        <div class="palette-left">
          <span class="swatch" style="background:${profMeta ? profMeta.colorHex : '#38bdf8'}"></span>
          <span class="palette-title">${profMeta ? profMeta.shortName : grp.perfil} · ${grp.length.toFixed(2)} m</span>
        </div>
        <span class="palette-count">×${grp.cutIds.length}</span>
      `;
      card.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        workshopEngine.setSelectedCutId(cutId);
        applyBuilderStateUI();
        if (dragController) {
          dragController.startCutDrag({ cutId, clientX: e.clientX, clientY: e.clientY });
        }
      });
      workshopCutTray.appendChild(card);
    }
  }

  // Retazos reutilizables
  workshopRemnantsInfo.textContent = `${stats.reusableRemnantsCount} ret. (${stats.reusableMeters} m)`;
  const openBars = workshopEngine.stockBars.filter((b) => b.cuts.length > 0 && b.remainingLength >= 0.08);
  workshopRemnantsList.innerHTML = openBars.length
    ? openBars
        .map((b) => {
          const pm = WORKSHOP_PROFILES.find((x) => x.id === b.perfil);
          return `<div>• ${pm?.shortName || b.perfil} Barra #${b.barNumber}: sobra <strong>${b.remainingLength.toFixed(2)} m</strong></div>`;
        })
        .join('')
    : '<div>Sin retazos abiertos todavía.</div>';

  // Toggles rápidos de Etapa 5 (Canales, Hastiales, Cubierta, Caballetes)
  workshopFinishToggles.innerHTML = '';
  for (const fp of workshopEngine.finishPieces) {
    const done = workshopEngine.installedFinishIds.has(fp.id);
    const btn = document.createElement('button');
    btn.className = 'finish-toggle-btn' + (done ? ' done' : '');
    btn.innerHTML = `<span>${done ? '✓ ' : '+ '}E5 · ${fp.name}</span>`;
    btn.addEventListener('click', () => {
      const res = workshopEngine.toggleFinishPiece(fp.id);
      if (!res.ok && res.reason === 'STAGE_LOCKED') {
        showBuilderToast(`Completa la estructura metálica (Etapa ${res.requiredStageId}) primero o activa modo Libre`, 'error');
        return;
      }
      applyBuilderStateUI({ animateFinishIds: res.installed ? [fp.id] : [] });
    });
    workshopFinishToggles.appendChild(btn);
  }

  if (ghostSlots) {
    ghostSlots.ghostGroup.visible = state.finalRoofMode !== 'solid';
    ghostSlots.updateSlots({
      installedTubeMap: workshopEngine.installedTubeMap,
      activeStageId: stats.activeStageId,
      guidedMode: workshopEngine.guidedMode,
      selectedCut: workshopEngine.getCutById(workshopEngine.selectedCutId),
      measuredBarId,
      pieceExplodeFn: (pieceId) => {
        const p = pieceMap.get(pieceId);
        if (!p) return { x: 0, y: 0, z: 0 };
        return {
          x: p.explodeOffset.x * state.explodeCurrent,
          y: p.explodeOffset.y * state.explodeCurrent,
          z: p.explodeOffset.z * state.explodeCurrent,
        };
      },
    });
  }
  renderCurrentTubeCard();
}

function handleCutAction(quantity) {
  const len = Number(sawLengthInput.value);
  const preferBarUid = workshopEngine.activeBarUid;
  const res = workshopEngine.smartCutLength({
    perfil: workshopEngine.activePerfil,
    cutLength: len,
    quantity,
    preferBarUid,
  });
  if (!res.ok) {
    showBuilderToast('Medida inválida (debe estar entre 0.08 m y 6.00 m)', 'error');
    return;
  }
  measuredBarId = null;
  applyBuilderStateUI();
  showBuilderToast(`✂ Cortado: ${res.cuts.length} × ${res.cuts[0].length.toFixed(2)} m (${workshopEngine.activePerfil})`, 'success');
}

function handleWorkshopDropTube(targetBarId, cutId) {
  const prevStage = workshopEngine.getActiveStageId();
  const res = workshopEngine.installTube({ targetBarId, cutId });
  if (!res.ok) {
    if (res.reason === 'TOO_SHORT') {
      showBuilderToast(`Muy corto: faltan ${res.missingCm} cm (el hueco pide ${res.targetLength.toFixed(2)} m)`, 'error');
    } else if (res.reason === 'TOO_LONG') {
      showBuilderToast(`Muy largo: sobran ${res.excessCm} cm (el hueco pide ${res.targetLength.toFixed(2)} m)`, 'error');
    } else if (res.reason === 'WRONG_PROFILE') {
      showBuilderToast(`Perfil incorrecto: este tubo requiere ${res.expectedPerfil}`, 'error');
    } else if (res.reason === 'STAGE_LOCKED') {
      showBuilderToast(`Etapa bloqueada: completa primero la Etapa ${res.requiredStageId}`, 'error');
    }
    return;
  }

  measuredBarId = null;
  const stepIdx = currentSteps.findIndex((s) => s.pieceId === res.targetBar.pieceId);
  if (stepIdx >= 0) renderInspector(stepIdx);

  const newStage = workshopEngine.getActiveStageId();
  const stats = workshopEngine.getWorkshopStats();
  if (stats.isSteelComplete) {
    showBuilderToast(`¡Estructura metálica 100% armada (${stats.totalTubes} tubos)! Continúa con Etapa 5`, 'success');
  } else if (newStage > prevStage) {
    const nextPending = workshopEngine.bars.find((b) => b.etapa === newStage && !workshopEngine.installedTubeMap.has(b.id));
    if (nextPending) {
      workshopEngine.setActivePerfil(nextPending.perfil);
      setSawLengthValue(nextPending.length);
    }
    showBuilderToast(`✓ Etapa ${prevStage} completa. ¡Desbloqueada Etapa ${newStage}!`, 'success');
  }
  applyBuilderStateUI({ animateBarIds: [targetBarId] });
}

function handleMeasureGhostBar(barId) {
  const bar = workshopEngine.getBarById(barId);
  if (!bar) return;
  measuredBarId = barId;
  workshopEngine.setActivePerfil(bar.perfil);
  setSawLengthValue(bar.length);
  applyBuilderStateUI();
  showBuilderToast(`🎯 Medido en 3D: ${bar.length.toFixed(2)} m · Perfil ${bar.perfil} (${bar.label})`);
}

function handleClickBuildBar(barId) {
  const prevStage = workshopEngine.getActiveStageId();
  const res = workshopEngine.cutAndInstallTargetBar(barId);
  if (!res.ok) {
    if (res.reason === 'STAGE_LOCKED') {
      showBuilderToast(`Etapa bloqueada: completa primero la Etapa ${res.requiredStageId} (o activa modo Libre)`, 'error');
    } else if (res.reason === 'ALREADY_INSTALLED') {
      showBuilderToast('Ese tubo ya está montado', 'info');
    } else {
      showBuilderToast('No se pudo cortar/montar este tubo', 'error');
    }
    return;
  }

  measuredBarId = null;
  setSawLengthValue(res.targetBar.length);
  const newStage = workshopEngine.getActiveStageId();
  const stats = workshopEngine.getWorkshopStats();
  if (stats.isSteelComplete) {
    showBuilderToast(
      `¡Estructura metálica 100% armada (${stats.totalTubes} tubos · ${stats.totalBarsUsed} barras 6m)! Sigue con Etapa 5`,
      'success'
    );
  } else if (newStage > prevStage) {
    const nextPending = workshopEngine.bars.find((b) => b.etapa === newStage && !workshopEngine.installedTubeMap.has(b.id));
    if (nextPending) {
      workshopEngine.setActivePerfil(nextPending.perfil);
      setSawLengthValue(nextPending.length);
    }
    showBuilderToast(`✓ Etapa ${prevStage} completa. ¡Desbloqueada Etapa ${newStage}!`, 'success');
  }
  applyBuilderStateUI({ animateBarIds: [barId] });
}

function handleClickNextElement() {
  const prevStage = workshopEngine.getActiveStageId();
  const res = workshopEngine.installNextPendingElement();
  if (!res.ok) {
    if (res.reason === 'ALL_COMPLETE') {
      showBuilderToast('¡Toda la estructura metálica y cubierta Etapa 5 están 100% armadas!', 'success');
    }
    return;
  }

  measuredBarId = null;
  if (res.type === 'tube') {
    setSawLengthValue(res.targetBar.length);
    const newStage = workshopEngine.getActiveStageId();
    const stats = workshopEngine.getWorkshopStats();
    if (stats.isSteelComplete) {
      showBuilderToast(`¡Acero 100% montado (${stats.totalTubes} tubos)! Continúa con acabados Etapa 5`, 'success');
    } else if (newStage > prevStage) {
      showBuilderToast(`✓ Etapa ${prevStage} completa. ¡Desbloqueada Etapa ${newStage}!`, 'success');
    }
    applyBuilderStateUI({ animateBarIds: [res.targetBar.id] });
  } else if (res.type === 'finish') {
    showBuilderToast(`✓ Etapa 5: instalado ${res.piece.name}`, 'success');
    applyBuilderStateUI({ animateFinishIds: [res.piece.id] });
  }
}

function handleInstalledTubeClick(barId) {
  const bar = workshopEngine.getBarById(barId);
  if (!bar) return;
  const res = workshopEngine.uninstallTube(barId);
  if (res.ok) {
    applyBuilderStateUI();
    showBuilderToast(`Desmontado ${bar.label} (${bar.length.toFixed(2)} m) y devuelto a bandeja`);
  }
}

// =========================================================================
// INIT UI & EVENTS
// =========================================================================
function initUI() {
  tabBom?.addEventListener('click', () => setAppMode('cad'));
  tabWorkshop?.addEventListener('click', () => setAppMode('builder'));

  btnToggleDetail?.addEventListener('click', () => {
    const collapsed = cadDetailBox?.classList.toggle('collapsed');
    if (btnToggleDetail) btnToggleDetail.textContent = collapsed ? '+' : '−';
  });

  btnCtcCollapse?.addEventListener('click', () => {
    const collapsed = currentTubeCard?.classList.toggle('collapsed');
    if (btnCtcCollapse) btnCtcCollapse.textContent = collapsed ? '+' : '−';
  });

  btnPresentationMode?.addEventListener('click', () => {
    setPresentationMode(!state.presentationMode);
  });

  btnMobilePanel?.addEventListener('click', () => {
    toolsPopover?.classList.add('hidden');
    setMobileDrawerOpen(!state.mobileDrawerOpen);
  });
  btnCloseMobileDrawer?.addEventListener('click', () => setMobileDrawerOpen(false));
  mobileDrawerBackdrop?.addEventListener('click', () => setMobileDrawerOpen(false));

  document.querySelectorAll('[data-cad-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const layerId = btn.dataset.cadLayer;
      if (state.visibleLayers.has(layerId)) state.visibleLayers.delete(layerId);
      else state.visibleLayers.add(layerId);
      syncLayerTogglesUI();
      if (state.appMode === 'builder') applyBuilderStateUI();
      else if (state.appMode === 'cad') applyCadSceneVisibility();
    });
  });

  btnBomCuts?.addEventListener('click', () => {
    setMobileDrawerOpen(false);
    engineeringModal?.classList.remove('hidden');
    document.querySelectorAll('.eng-tab').forEach((t) => t.classList.toggle('active', t.dataset.engTab === 'cuts'));
    engTabFfd?.classList.remove('active');
    engTabCuts?.classList.add('active');
    engTabCapacity?.classList.remove('active');
    engTabDetails?.classList.remove('active');
  });
  btnBomCsv?.addEventListener('click', downloadCsvFile);
  btnBomPdf?.addEventListener('click', () => {
    setMobileDrawerOpen(false);
    startPdfExportWorkflow();
  });
  btnBomVideo?.addEventListener('click', () => {
    setMobileDrawerOpen(false);
    openAndStartVideoExport();
  });
  btnTopPdf?.addEventListener('click', startPdfExportWorkflow);
  btnTopVideo?.addEventListener('click', openAndStartVideoExport);

  btnTopClickBuild?.addEventListener('click', () => {
    if (window.innerWidth <= 900) setMobileDrawerOpen(false);
    if (state.appMode !== 'builder') {
      state.clickBuildMode = true;
      setAppMode('builder');
    } else {
      setAppMode('cad');
    }
  });

  btnClickModeOn?.addEventListener('click', () => {
    state.clickBuildMode = true;
    syncClickBuildModeUI();
    applyBuilderStateUI();
    showBuilderToast('Modo Clic Directo activo: haz clic en las siluetas 3D o usa +1 Siguiente Tubo', 'success');
  });
  btnClickModeOff?.addEventListener('click', () => {
    state.clickBuildMode = false;
    syncClickBuildModeUI();
    applyBuilderStateUI();
    showBuilderToast('Modo Sierra Manual: corta primero en la sierra de 6.00 m y arrastra');
  });

  btnClickNextTube?.addEventListener('click', handleClickNextElement);
  btnHudNextTube?.addEventListener('click', handleClickNextElement);
  btnHudUndo?.addEventListener('click', () => btnBuilderUndo?.click());
  btnHudStage?.addEventListener('click', () => btnBuilderStage?.click());
  btnHudReset?.addEventListener('click', () => btnBuilderReset?.click());

  btnToggleFinalRoof?.addEventListener('click', cycleFinalRoofMode);

  btnToolsMenu?.addEventListener('click', (e) => {
    e.stopPropagation();
    toolsPopover?.classList.toggle('hidden');
  });
  document.addEventListener('click', (e) => {
    if (toolsPopover && !toolsPopover.classList.contains('hidden')) {
      if (!toolsPopover.contains(e.target) && e.target !== btnToolsMenu) {
        toolsPopover.classList.add('hidden');
      }
    }
  });

  btnBuilderGuided?.addEventListener('click', () => {
    workshopEngine.setGuidedMode(true);
    btnBuilderGuided.classList.add('active');
    btnBuilderFree?.classList.remove('active');
    applyBuilderStateUI();
  });
  btnBuilderFree?.addEventListener('click', () => {
    workshopEngine.setGuidedMode(false);
    btnBuilderFree.classList.add('active');
    btnBuilderGuided?.classList.remove('active');
    applyBuilderStateUI();
  });

  document.querySelectorAll('.saw-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      workshopEngine.setActivePerfil(tab.dataset.profile);
      const firstPend = workshopEngine.getPendingLengthSummary(workshopEngine.activePerfil)[0];
      if (firstPend) setSawLengthValue(firstPend.exactLength);
      applyBuilderStateUI();
    });
  });

  sawBarSelect?.addEventListener('change', () => {
    workshopEngine.setActiveBarUid(sawBarSelect.value);
    renderSawRuler();
  });

  btnNewStockBar?.addEventListener('click', () => {
    const b = workshopEngine.openNewStockBar(workshopEngine.activePerfil, true);
    applyBuilderStateUI();
    if (b) showBuilderToast(`Nueva barra #${b.barNumber} de 6.00 m abierta`, 'success');
  });

  sawLengthInput?.addEventListener('input', () => {
    if (sawLengthSlider) sawLengthSlider.value = sawLengthInput.value;
    renderSawRuler();
  });
  sawLengthSlider?.addEventListener('input', () => {
    if (sawLengthInput) sawLengthInput.value = Number(sawLengthSlider.value).toFixed(2);
    renderSawRuler();
  });

  btnCutOne?.addEventListener('click', () => handleCutAction(1));
  btnCutFive?.addEventListener('click', () => handleCutAction(5));

  btnBuilderUndo?.addEventListener('click', () => {
    const act = workshopEngine.undo();
    if (act) {
      applyBuilderStateUI();
      showBuilderToast('Última acción deshecha');
    }
  });

  btnBuilderReset?.addEventListener('click', () => {
    workshopEngine.resetWorkshop();
    measuredBarId = null;
    setFinalRoofMode('off');
    showBuilderToast('Taller reiniciado: todas las barras de 6.00 m limpias');
  });

  btnAutoMountCuts?.addEventListener('click', () => {
    const res = workshopEngine.autoMountReadyCuts();
    if (res.installedCount > 0) {
      applyBuilderStateUI({ animateBarIds: res.installedBarIds });
      showBuilderToast(`✓ Montadas ${res.installedCount} piezas ya cortadas`, 'success');
    } else {
      showBuilderToast('No hay piezas cortadas compatibles para la etapa activa', 'error');
    }
  });

  btnBuilderStage?.addEventListener('click', () => {
    const res = workshopEngine.autoCutAndMountStage();
    applyBuilderStateUI({
      animateBarIds: res.installedBarIds,
      animateFinishIds: res.installedFinishIds,
    });
    const totalAdded = res.installedBarIds.length + res.installedFinishIds.length;
    if (totalAdded > 0) {
      showBuilderToast(`✓ Etapa ${res.stageId} cortada y montada (${totalAdded} elementos)`, 'success');
    }
  });

  dragController = attachIndividualTubeDragController({
    domElement: renderer.domElement,
    camera,
    controls,
    cursorPillEl: dragCursorPill,
    getGhostSlots: () => ghostSlots,
    getRackGroup: () => rackGroup,
    getInstalledBarsMeshes: () =>
      assembly ? assembly.barras3D.filter((b) => b.mesh && b.mesh.visible).map((b) => b.mesh) : [],
    workshopEngine,
    isWorkshopActive: () => state.appMode === 'builder' && !state.isExporting,
    getPieceExplodeFn: (pieceId) => {
      const p = pieceMap.get(pieceId);
      if (!p) return { x: 0, y: 0, z: 0 };
      return {
        x: p.explodeOffset.x * state.explodeCurrent,
        y: p.explodeOffset.y * state.explodeCurrent,
        z: p.explodeOffset.z * state.explodeCurrent,
      };
    },
    getMeasuredBarId: () => measuredBarId,
    onDropTube: handleWorkshopDropTube,
    onMeasureBar: handleMeasureGhostBar,
    onRackSelect: (perfil) => {
      workshopEngine.setActivePerfil(perfil);
      applyBuilderStateUI();
      showBuilderToast(`Estante 3D: seleccionado perfil ${perfil}`);
    },
    onInstalledTubeClick: handleInstalledTubeClick,
    isClickBuildMode: () => state.clickBuildMode,
    onClickBuildBar: handleClickBuildBar,
  });

  // Sliders paramétricos en popover ⚙
  deltaHSlider?.addEventListener('input', () => {
    stopPlayback();
    state.deltaH = Number(deltaHSlider.value);
    rebuildParametricStructure({ preserveStep: true });
  });

  rafterSpacingSlider?.addEventListener('input', () => {
    stopPlayback();
    state.rafterSpacing = Number(rafterSpacingSlider.value);
    rebuildParametricStructure({ preserveStep: true });
  });

  document.querySelectorAll('.roof-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tileType = btn.dataset.roofType;
      document.querySelectorAll('.roof-type-btn').forEach((b) => b.classList.toggle('active', b === btn));
      currentSteps = getE04Steps(state.tileType, state.deltaH, state.rafterSpacing);
      engineering = computeDynamicEngineering({
        deltaH: state.deltaH,
        rafterSpacing: state.rafterSpacing,
        tileType: state.tileType,
        materialReport,
      });
      updateLiveSummaryUI();
      renderCadBomPanel();
      renderAllEngineeringTabs();
    });
  });

  btnAxesToggle?.addEventListener('click', () => {
    state.axesVisible = !state.axesVisible;
    axesOverlay.visible = state.axesVisible;
    btnAxesToggle.classList.toggle('active', state.axesVisible);
  });

  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => moveCameraTo(btn.dataset.view));
  });

  // Modal Ingeniería / Cómputo FFD / Plan de Cortes / Detalles
  btnOpenEngineering?.addEventListener('click', () => {
    toolsPopover?.classList.add('hidden');
    setMobileDrawerOpen(false);
    engineeringModal?.classList.remove('hidden');
  });
  btnCloseEngineering?.addEventListener('click', () => engineeringModal?.classList.add('hidden'));
  engineeringModal?.querySelector('.modal-backdrop')?.addEventListener('click', () => engineeringModal?.classList.add('hidden'));

  document.querySelectorAll('.eng-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.engTab;
      document.querySelectorAll('.eng-tab').forEach((t) => t.classList.toggle('active', t === tab));
      engTabFfd?.classList.toggle('active', target === 'ffd');
      engTabCuts?.classList.toggle('active', target === 'cuts');
      engTabCapacity?.classList.toggle('active', target === 'capacity');
      engTabDetails?.classList.toggle('active', target === 'details');
    });
  });

  btnOpenCutsCsv?.addEventListener('click', () => {
    toolsPopover?.classList.add('hidden');
    downloadCsvFile();
  });
  btnEngDownloadCsv?.addEventListener('click', downloadCsvFile);
  btnEngDownloadPdf?.addEventListener('click', () => {
    engineeringModal?.classList.add('hidden');
    startPdfExportWorkflow();
  });

  btnDownloadPdf?.addEventListener('click', () => {
    toolsPopover?.classList.add('hidden');
    setMobileDrawerOpen(false);
    startPdfExportWorkflow();
  });
  btnPdfRedownload?.addEventListener('click', () => {
    if (state.lastPdfOptions) downloadE04Pdf(state.lastPdfOptions);
  });

  btnOpenVideo?.addEventListener('click', () => {
    toolsPopover?.classList.add('hidden');
    setMobileDrawerOpen(false);
    openAndStartVideoExport();
  });
  btnVideoStart?.addEventListener('click', startVideoRecordingWorkflow);
  btnVideoCancel?.addEventListener('click', () => {
    if (state.videoAbortController) state.videoAbortController.abort();
  });

  const closeExport = () => {
    if (state.videoAbortController) state.videoAbortController.abort();
    exportModal?.classList.add('hidden');
  };
  btnCloseExport?.addEventListener('click', closeExport);
  exportModal?.querySelector('.modal-backdrop')?.addEventListener('click', closeExport);
}

// =========================================================================
// 3D RAYCASTING
// =========================================================================
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!assembly) return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 5) return;

  if (state.appMode === 'builder') return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(
    assembly.pieces.filter((p) => p.group.visible).map((p) => p.group),
    true
  );

  if (hits.length > 0) {
    const pieceId = hits[0].object.userData.pieceId;
    if (pieceId) {
      state.selectedPieceId = pieceId;
      const anim = pieceAnim.get(pieceId);
      if (anim) anim.pulse = 1;
      const stepIdx = currentSteps.findIndex((s) => s.pieceId === pieceId);
      if (stepIdx >= 0) renderInspector(stepIdx);
    }
  }
});

// =========================================================================
// RENDER LOOP
// =========================================================================
const clock = new THREE.Clock();

function stepAndRenderFrame(dt) {
  if (!assembly) return;
  state.explodeCurrent += (state.explodeTarget - state.explodeCurrent) * Math.min(1, dt * 8);

  for (const p of assembly.pieces) {
    const anim = pieceAnim.get(p.id);
    if (!anim) continue;
    if (anim.drop < 1) anim.drop = Math.min(1, anim.drop + dt * 2.1);
    if (anim.pulse > 0) anim.pulse = Math.max(0, anim.pulse - dt * 1.1);

    const easeDrop = 1 - Math.pow(1 - anim.drop, 3);
    const remain = 1 - easeDrop;

    const ex = p.explodeOffset.x * state.explodeCurrent;
    const ey = p.explodeOffset.y * state.explodeCurrent;
    const ez = p.explodeOffset.z * state.explodeCurrent;

    p.group.position.set(
      p.basePos.x + ex + p.entryOffset.x * remain,
      p.basePos.y + ey + p.entryOffset.y * remain,
      p.basePos.z + ez + p.entryOffset.z * remain
    );

    if (p.id === state.activeMountingPieceId) {
      hoistGuides.update(p, anim.drop, new THREE.Vector3(ex, ey, ez));
    }

    if (state.appMode === 'viewer' || p.stageId === 0 || p.stageId === 5) {
      const isSelected = p.id === state.selectedPieceId;
      const glow = Math.max(anim.pulse, isSelected ? 0.32 : 0);
      setGroupHighlight(p.group, glow, 0xf59e0b);
    }
  }

  if (state.appMode === 'builder') {
    const pulseWave = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);
    let haloBar = null;
    for (const b of assembly.barras3D) {
      if (!b.mesh) continue;
      const bAnim = barAnim.get(b.id);
      if (bAnim) {
        if (bAnim.drop < 1) bAnim.drop = Math.min(1, bAnim.drop + dt * 2.4);
        if (bAnim.pulse > 0) bAnim.pulse = Math.max(0, bAnim.pulse - dt * 1.15);
        const ease = 1 - Math.pow(1 - bAnim.drop, 3);
        b.mesh.position.set(b.basePos.x, b.basePos.y + (1 - ease) * 2.4, b.basePos.z);
        if (b.id === state.lastInstalledBarId && workshopEngine.installedTubeMap.has(b.id) && b.mesh.visible) {
          setMeshHighlight(b.mesh, 0.65 + 0.35 * pulseWave, 0xf59e0b, 0.72 + 0.2 * pulseWave);
          haloBar = b;
        } else {
          setMeshHighlight(b.mesh, bAnim.pulse, 0xf59e0b, 0);
        }
      }
    }
    if (haloBar && haloBar.mesh) {
      haloBar.mesh.updateWorldMatrix(true, false);
      haloBar.mesh.getWorldPosition(haloWorldPos);
      haloBar.mesh.getWorldQuaternion(haloWorldQuat);
      lastTubeHaloMesh.position.copy(haloWorldPos);
      lastTubeHaloMesh.quaternion.copy(haloWorldQuat);
      lastTubeHaloMesh.scale.set(haloBar.widthH * 1.75, haloBar.heightV * 1.75, haloBar.length + 0.04);
      lastTubeHaloMesh.material.opacity = 0.22 + 0.16 * pulseWave;
      lastTubeHaloMesh.visible = true;
    } else {
      lastTubeHaloMesh.visible = false;
    }
    if (ghostSlots && !dragController?.isDragging()) {
      ghostSlots.updateSlots({
        installedTubeMap: workshopEngine.installedTubeMap,
        activeStageId: workshopEngine.getActiveStageId(),
        guidedMode: workshopEngine.guidedMode,
        selectedCut: workshopEngine.getCutById(workshopEngine.selectedCutId),
        measuredBarId,
        pieceExplodeFn: (pieceId) => {
          const p = pieceMap.get(pieceId);
          if (!p) return { x: 0, y: 0, z: 0 };
          return {
            x: p.explodeOffset.x * state.explodeCurrent,
            y: p.explodeOffset.y * state.explodeCurrent,
            z: p.explodeOffset.z * state.explodeCurrent,
          };
        },
      });
    }
  }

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

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!state.isExporting) stepAndRenderFrame(dt);
}

window.addEventListener('resize', syncViewportSize);
window.addEventListener('orientationchange', () => setTimeout(syncViewportSize, 120));
if (typeof ResizeObserver === 'function') {
  const ro = new ResizeObserver(syncViewportSize);
  if (viewport) ro.observe(viewport);
  if (cadToolbarOverlay) ro.observe(cadToolbarOverlay);
}

// Boot en modo Plano CAD E-05 (Cómputo Real 6.00 m + Taller 1 a 1 en segunda pestaña)
initUI();
rebuildParametricStructure({ preserveStep: false });
setAppMode('cad');
syncViewportSize();
stepAndRenderFrame(0);
animate();
