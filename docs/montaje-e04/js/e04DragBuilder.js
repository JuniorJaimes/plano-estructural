import * as THREE from 'three';
import { FIT_TOLERANCE } from './e04WorkshopEngine.js';

/**
 * Siluetas individuales por tubo (1 mesh por segmento <= 6.00 m) y controlador
 * Drag & Drop / medición con distancia 2D punto-a-segmento en pantalla NDC + raycast.
 */

function distPointToSegment2D(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

/**
 * Crea siluetas individuales translúcidas para cada tubo de `barras3D`
 * usando una sola BoxGeometry compartida para máximo rendimiento (60 FPS).
 */
export function createIndividualTubeGhosts(barras3D) {
  const ghostGroup = new THREE.Group();
  ghostGroup.name = 'individual-tube-ghosts';
  ghostGroup.visible = false;

  const sharedBox = new THREE.BoxGeometry(1, 1, 1);
  const slots = [];
  const slotMap = new Map();
  const pickableMeshes = [];

  for (const bar of barras3D) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(bar.colorHex || '#38bdf8'),
      emissive: new THREE.Color(bar.colorHex || '#38bdf8'),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      roughness: 0.48,
    });

    const a = new THREE.Vector3(...bar.p1);
    const b = new THREE.Vector3(...bar.p2);
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);

    const mesh = new THREE.Mesh(sharedBox, mat);
    mesh.scale.set(bar.widthH, bar.heightV, bar.length);
    mesh.position.copy(mid);
    if (bar.upVec) mesh.up.set(bar.upVec[0], bar.upVec[1], bar.upVec[2]);
    mesh.lookAt(b);
    mesh.renderOrder = 5;
    mesh.userData.ghostBarId = bar.id;
    mesh.userData.ghostPerfil = bar.perfil;
    mesh.userData.ghostEtapa = bar.etapa;

    ghostGroup.add(mesh);
    pickableMeshes.push(mesh);

    const slot = {
      barId: bar.id,
      pieceId: bar.pieceId,
      etapa: bar.etapa,
      capa: bar.capa,
      perfil: bar.perfil,
      length: bar.length,
      colorHex: bar.colorHex || '#38bdf8',
      p1: a,
      p2: b,
      basePos: mid.clone(),
      mesh,
      mat,
    };
    slots.push(slot);
    slotMap.set(bar.id, slot);
  }

  const updateSlots = ({
    installedTubeMap,
    activeStageId,
    guidedMode,
    selectedCut = null,
    measuredBarId = null,
    hoverBarId = null,
    hoverState = null,
    pieceExplodeFn = null,
  }) => {
    for (const s of slots) {
      const isInstalled = installedTubeMap.has(s.barId);
      s.mesh.visible = !isInstalled;
      if (isInstalled) continue;

      if (typeof pieceExplodeFn === 'function') {
        const off = pieceExplodeFn(s.pieceId);
        if (off) s.mesh.position.set(s.basePos.x + off.x, s.basePos.y + off.y, s.basePos.z + off.z);
      }

      if (hoverBarId === s.barId) {
        if (hoverState === 'valid') {
          s.mat.color.setHex(0x10b981);
          s.mat.emissive.setHex(0x10b981);
          s.mat.emissiveIntensity = 0.85;
          s.mat.opacity = 0.82;
        } else if (hoverState === 'locked') {
          s.mat.color.setHex(0xf59e0b);
          s.mat.emissive.setHex(0xf59e0b);
          s.mat.emissiveIntensity = 0.7;
          s.mat.opacity = 0.62;
        } else {
          s.mat.color.setHex(0xef4444);
          s.mat.emissive.setHex(0xef4444);
          s.mat.emissiveIntensity = 0.75;
          s.mat.opacity = 0.72;
        }
        continue;
      }

      if (measuredBarId === s.barId) {
        s.mat.color.setHex(0x06b6d4);
        s.mat.emissive.setHex(0x06b6d4);
        s.mat.emissiveIntensity = 0.75;
        s.mat.opacity = 0.72;
        continue;
      }

      const isUnlocked = !guidedMode || s.etapa <= activeStageId;
      const isCompatible =
        selectedCut &&
        isUnlocked &&
        s.perfil === selectedCut.perfil &&
        Math.abs(s.length - selectedCut.length) <= FIT_TOLERANCE;

      if (isCompatible) {
        s.mat.color.setHex(0x10b981);
        s.mat.emissive.setHex(0x10b981);
        s.mat.emissiveIntensity = 0.55;
        s.mat.opacity = 0.48;
      } else if (isUnlocked) {
        s.mat.color.set(s.colorHex);
        s.mat.emissive.set(s.colorHex);
        s.mat.emissiveIntensity = 0.28;
        s.mat.opacity = 0.24;
      } else {
        s.mat.color.setHex(0x64748b);
        s.mat.emissive.setHex(0x334155);
        s.mat.emissiveIntensity = 0.06;
        s.mat.opacity = 0.08;
      }
    }
  };

  const dispose = () => {
    sharedBox.dispose();
    for (const s of slots) s.mat.dispose();
  };

  return {
    ghostGroup,
    slots,
    slotMap,
    pickableMeshes,
    updateSlots,
    dispose,
  };
}

/**
 * Estante 3D de barras comerciales de 6.00 m en obra (costado Oeste).
 */
export function create3DTubeRack() {
  const rackGroup = new THREE.Group();
  rackGroup.name = 'estante-tubos-3d';
  rackGroup.visible = false;

  const rackX = -3.8;
  const zMin = 3.2;
  const zMax = 9.2; // 6.00 m exactos

  const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.5 });
  const standGeom = new THREE.BoxGeometry(2.6, 0.12, 0.14);
  const legGeom = new THREE.BoxGeometry(0.12, 0.75, 0.14);

  for (const sz of [zMin + 0.9, zMax - 0.9]) {
    const bar = new THREE.Mesh(standGeom, standMat);
    bar.position.set(rackX, 0.72, sz);
    rackGroup.add(bar);
    for (const lx of [rackX - 1.15, rackX + 1.15]) {
      const leg = new THREE.Mesh(legGeom, standMat);
      leg.position.set(lx, 0.37, sz);
      rackGroup.add(leg);
    }
  }

  const bundles = [
    { perfil: '100x100x2.25', label: '100×100 (6.00m)', offsetX: -0.5, w: 0.11, h: 0.11, color: 0x1d4ed8 },
    { perfil: '80x40x2.0', label: '80×40 (6.00m)', offsetX: 0.5, w: 0.06, h: 0.09, color: 0xea580c },
  ];

  const makeRackTag = (text, colorHex) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 76;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 60, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px system-ui, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 39);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(1.75, 0.52, 1);
    return sp;
  };

  const tubeLen = zMax - zMin;
  for (const b of bundles) {
    const mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.36, metalness: 0.5 });
    const geom = new THREE.BoxGeometry(b.w, b.h, tubeLen);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(
          rackX + b.offsetX + (col - 0.5) * (b.w + 0.03),
          0.86 + row * (b.h + 0.025),
          (zMin + zMax) * 0.5
        );
        mesh.castShadow = true;
        mesh.userData.rackPerfil = b.perfil;
        rackGroup.add(mesh);
      }
    }
    const hexStr = `#${b.color.toString(16).padStart(6, '0')}`;
    const sp = makeRackTag(b.label, hexStr);
    sp.position.set(rackX + b.offsetX, 1.38, zMax + 0.25);
    sp.userData.rackPerfil = b.perfil;
    rackGroup.add(sp);
  }

  return rackGroup;
}

/**
 * Controlador unificado Pointer 3D para tubos individuales:
 * - Arrastrar pieza cortada desde la bandeja hacia siluetas 3D (con snap por segmento 2D NDC)
 * - Clic en silueta para montar pieza seleccionada o medir longitud exacta en sierra
 * - Clic en estante 3D para seleccionar perfil en la sierra
 */
export function attachIndividualTubeDragController({
  domElement,
  camera,
  controls,
  cursorPillEl,
  getGhostSlots,
  getRackGroup,
  getInstalledBarsMeshes,
  workshopEngine,
  isWorkshopActive,
  getPieceExplodeFn,
  getMeasuredBarId,
  onDropTube,
  onMeasureBar,
  onRackSelect,
  onInstalledTubeClick,
  isClickBuildMode = () => false,
  onClickBuildBar = () => {},
}) {
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();

  let dragState = null; // { cutId, perfil, length, label, startX, startY, hoverBarId, hoverState, validation }
  let hoverSlot = { barId: null, state: null };
  let downCandidate = null;

  const updatePointerNdc = (clientX, clientY) => {
    const rect = domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  };

  const pickGhostBar = (clientX, clientY, cutId = null) => {
    const ghostSlots = getGhostSlots();
    if (!ghostSlots) return { barId: null, state: null, validation: null };

    const inside = updatePointerNdc(clientX, clientY);
    if (!inside) return { barId: null, state: null, validation: null };

    const visibleMeshes = ghostSlots.pickableMeshes.filter((m) => m.visible);
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(visibleMeshes, false);

    let bestBarId = null;
    if (hits.length > 0) {
      if (cutId) {
        const validHit = hits.find((h) => {
          const check = workshopEngine.validateTubeDrop({ targetBarId: h.object.userData.ghostBarId, cutId });
          return check.ok;
        });
        bestBarId = validHit ? validHit.object.userData.ghostBarId : hits[0].object.userData.ghostBarId;
      } else {
        bestBarId = hits[0].object.userData.ghostBarId;
      }
    } else {
      // Snap 2D por distancia punto-a-segmento en pantalla NDC (<= 0.048)
      let bestScore = Infinity;
      const cut = cutId ? workshopEngine.getCutById(cutId) : null;

      for (const slot of ghostSlots.slots) {
        if (!slot.mesh.visible) continue;
        const off = typeof getPieceExplodeFn === 'function' ? getPieceExplodeFn(slot.pieceId) : { x: 0, y: 0, z: 0 };
        v1.set(slot.p1.x + off.x, slot.p1.y + off.y, slot.p1.z + off.z).project(camera);
        v2.set(slot.p2.x + off.x, slot.p2.y + off.y, slot.p2.z + off.z).project(camera);
        if (v1.z > 1 && v2.z > 1) continue;

        const d = distPointToSegment2D(pointerNdc.x, pointerNdc.y, v1.x, v1.y, v2.x, v2.y);
        if (d <= 0.048) {
          let weight = 1.0;
          if (cut && slot.perfil === cut.perfil && Math.abs(slot.length - cut.length) <= FIT_TOLERANCE) {
            weight = 0.5;
          }
          const score = d * weight;
          if (score < bestScore) {
            bestScore = score;
            bestBarId = slot.barId;
          }
        }
      }
    }

    if (!bestBarId) return { barId: null, state: null, validation: null };
    if (!cutId) return { barId: bestBarId, state: 'measure', validation: null };

    const check = workshopEngine.validateTubeDrop({ targetBarId: bestBarId, cutId });
    let hoverState = 'invalid';
    if (check.ok) hoverState = 'valid';
    else if (check.reason === 'STAGE_LOCKED') hoverState = 'locked';
    return { barId: bestBarId, state: hoverState, validation: check };
  };

  const renderCursorPill = (clientX, clientY) => {
    if (!cursorPillEl || !dragState) return;
    cursorPillEl.style.left = `${clientX + 14}px`;
    cursorPillEl.style.top = `${clientY + 14}px`;
    cursorPillEl.classList.remove('hidden', 'valid', 'invalid', 'locked');

    const baseTxt = `${dragState.length.toFixed(2)} m`;
    if (dragState.hoverState === 'valid') {
      cursorPillEl.classList.add('valid');
      cursorPillEl.textContent = `✓ Soltar para soldar (${baseTxt})`;
    } else if (dragState.hoverState === 'locked') {
      cursorPillEl.classList.add('locked');
      cursorPillEl.textContent = `🔒 Completa primero Etapa ${workshopEngine.getActiveStageId()}`;
    } else if (dragState.hoverState === 'invalid') {
      cursorPillEl.classList.add('invalid');
      const r = dragState.validation;
      if (r?.reason === 'TOO_SHORT') {
        cursorPillEl.textContent = `✕ Muy corto (faltan ${r.missingCm} cm · pide ${r.targetLength.toFixed(2)} m)`;
      } else if (r?.reason === 'TOO_LONG') {
        cursorPillEl.textContent = `✕ Muy largo (sobran ${r.excessCm} cm · pide ${r.targetLength.toFixed(2)} m)`;
      } else if (r?.reason === 'WRONG_PROFILE') {
        cursorPillEl.textContent = `✕ Perfil incorrecto (requiere ${r.expectedPerfil})`;
      } else {
        cursorPillEl.textContent = `✕ No encaja aquí`;
      }
    } else {
      cursorPillEl.textContent = `🧲 Arrastra tubo ${baseTxt} hacia su silueta`;
    }
  };

  const refreshGhosts = () => {
    const ghostSlots = getGhostSlots();
    if (!ghostSlots) return;
    const selectedCut = dragState
      ? workshopEngine.getCutById(dragState.cutId)
      : workshopEngine.getCutById(workshopEngine.selectedCutId);
    ghostSlots.updateSlots({
      installedTubeMap: workshopEngine.installedTubeMap,
      activeStageId: workshopEngine.getActiveStageId(),
      guidedMode: workshopEngine.guidedMode,
      selectedCut,
      measuredBarId: getMeasuredBarId(),
      hoverBarId: dragState ? dragState.hoverBarId : hoverSlot.barId,
      hoverState: dragState ? dragState.hoverState : hoverSlot.state,
      pieceExplodeFn: getPieceExplodeFn,
    });
  };

  const startCutDrag = ({ cutId, clientX, clientY }) => {
    if (!isWorkshopActive()) return;
    const cut = workshopEngine.getCutById(cutId);
    if (!cut || cut.assignedBarId) return;

    workshopEngine.setSelectedCutId(cutId);
    controls.enabled = false;
    dragState = {
      cutId,
      perfil: cut.perfil,
      length: cut.length,
      startX: clientX,
      startY: clientY,
      hoverBarId: null,
      hoverState: null,
      validation: null,
    };
    renderCursorPill(clientX, clientY);
    refreshGhosts();
  };

  domElement.addEventListener('pointerdown', (e) => {
    if (!isWorkshopActive() || e.button !== 0) return;
    downCandidate = { clientX: e.clientX, clientY: e.clientY };
  });

  domElement.addEventListener('pointermove', (e) => {
    if (dragState || !isWorkshopActive() || !isClickBuildMode()) {
      if (!dragState && hoverSlot.barId) {
        hoverSlot = { barId: null, state: null };
        domElement.style.cursor = '';
        if (cursorPillEl) cursorPillEl.classList.add('hidden');
        refreshGhosts();
      }
      return;
    }
    // Si el usuario está orbitando con botón presionado no recalcular pill
    if (e.buttons !== 0) return;

    const picked = pickGhostBar(e.clientX, e.clientY, null);
    if (picked.barId) {
      const bar = workshopEngine.getBarById(picked.barId);
      const activeStage = workshopEngine.getActiveStageId();
      const isLocked = bar && workshopEngine.guidedMode && bar.etapa > activeStage;
      const nextState = isLocked ? 'locked' : 'valid';
      const changed = hoverSlot.barId !== picked.barId || hoverSlot.state !== nextState;
      hoverSlot = { barId: picked.barId, state: nextState };
      domElement.style.cursor = isLocked ? 'not-allowed' : 'pointer';
      if (cursorPillEl && bar) {
        cursorPillEl.style.left = `${e.clientX + 14}px`;
        cursorPillEl.style.top = `${e.clientY + 14}px`;
        cursorPillEl.classList.remove('hidden', 'valid', 'invalid', 'locked');
        cursorPillEl.classList.add(nextState);
        cursorPillEl.textContent = isLocked
          ? `🔒 Completa primero Etapa ${activeStage}`
          : `🖱 Clic para montar: ${bar.length.toFixed(2)} m · ${bar.perfil}`;
      }
      if (changed) refreshGhosts();
    } else if (hoverSlot.barId) {
      hoverSlot = { barId: null, state: null };
      domElement.style.cursor = '';
      if (cursorPillEl) cursorPillEl.classList.add('hidden');
      refreshGhosts();
    }
  });

  domElement.addEventListener('pointerleave', () => {
    if (hoverSlot.barId) {
      hoverSlot = { barId: null, state: null };
      domElement.style.cursor = '';
      if (!dragState && cursorPillEl) cursorPillEl.classList.add('hidden');
      refreshGhosts();
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const picked = pickGhostBar(e.clientX, e.clientY, dragState.cutId);
    dragState.hoverBarId = picked.barId;
    dragState.hoverState = picked.state;
    dragState.validation = picked.validation;
    renderCursorPill(e.clientX, e.clientY);
    refreshGhosts();
  });

  const finishInteraction = (e, cancelled = false) => {
    controls.enabled = true;
    if (cursorPillEl) cursorPillEl.classList.add('hidden');

    if (dragState) {
      const finished = dragState;
      dragState = null;
      refreshGhosts();
      if (!cancelled && finished.hoverBarId) {
        onDropTube(finished.hoverBarId, finished.cutId);
      }
      downCandidate = null;
      return;
    }

    if (!cancelled && downCandidate && isWorkshopActive()) {
      const dist = Math.hypot(e.clientX - downCandidate.clientX, e.clientY - downCandidate.clientY);
      downCandidate = null;
      if (dist > 5) return;

      const inside = updatePointerNdc(e.clientX, e.clientY);
      if (!inside) return;

      raycaster.setFromCamera(pointerNdc, camera);

      // 1. Clic en estante 3D de tubos de 6.00 m
      const rackGroup = getRackGroup();
      if (rackGroup && rackGroup.visible) {
        const rHits = raycaster.intersectObjects(rackGroup.children, true);
        if (rHits.length > 0 && rHits[0].object.userData.rackPerfil) {
          onRackSelect(rHits[0].object.userData.rackPerfil);
          return;
        }
      }

      // 2. Clic en silueta guía de tubo individual
      const picked = pickGhostBar(e.clientX, e.clientY, null);
      if (picked.barId) {
        if (isClickBuildMode()) {
          hoverSlot = { barId: null, state: null };
          domElement.style.cursor = '';
          onClickBuildBar(picked.barId);
          return;
        }
        const selectedCut = workshopEngine.getCutById(workshopEngine.selectedCutId);
        if (selectedCut && !selectedCut.assignedBarId) {
          const check = workshopEngine.validateTubeDrop({ targetBarId: picked.barId, cutId: selectedCut.cutId });
          if (check.ok) {
            onDropTube(picked.barId, selectedCut.cutId);
            return;
          }
        }
        onMeasureBar(picked.barId);
        return;
      }

      // 3. Clic en tubo ya instalado para inspeccionar / desmontar
      const installedMeshes = getInstalledBarsMeshes();
      if (installedMeshes.length > 0) {
        const iHits = raycaster.intersectObjects(installedMeshes, false);
        if (iHits.length > 0 && iHits[0].object.userData.barId) {
          onInstalledTubeClick(iHits[0].object.userData.barId);
        }
      }
    } else {
      downCandidate = null;
    }
  };

  window.addEventListener('pointerup', (e) => finishInteraction(e, false));
  window.addEventListener('pointercancel', (e) => finishInteraction(e, true));

  return {
    startCutDrag,
    refreshGhosts,
    isDragging: () => Boolean(dragState),
  };
}
