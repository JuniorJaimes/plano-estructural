/**
 * Motor puro del Taller de Corte (Barras de 6.00 m) y Armado Uno a Uno.
 * Gestiona stock de barras comerciales de 6.00 m, cortes con descuento de disco (5 mm),
 * reutilización de retazos/sobrantes, validación geométrica uno a uno y deshacer.
 */

export const STOCK_BAR_LENGTH = 6.0;
export const SAW_KERF = 0.005; // 5 mm de disco de corte
export const FIT_TOLERANCE = 0.025; // ±2.5 cm tolerancia de ajuste en obra

export const WORKSHOP_PROFILES = [
  {
    id: '100x100x2.25',
    name: 'Tubo 100×100×2.25 mm',
    shortName: '100×100',
    colorHex: '#1D4ED8',
    desc: 'Anillo perimetral (+3.13 m), cumbrera principal (8.90 m), 4 limahoyas y viga canal (Azul)',
  },
  {
    id: '80x40x2.0',
    name: 'Tubo 80×40×2.0 mm (canto)',
    shortName: '80×40',
    colorHex: '#EA580C',
    secondaryHex: '#059669',
    desc: 'Cerchas s/ columnas, ménsulas 0.60 m y X (Naranja) + correas horizontales y rieles de canal (Verde)',
  },
];

const PROFILE_IDS = WORKSHOP_PROFILES.map((p) => p.id);

export function createWorkshopEngine({ barras3D = [], finishPieces = [] } = {}) {
  let bars = [...barras3D];
  let barMap = new Map(bars.map((b) => [b.id, b]));
  let finishList = [...finishPieces];
  let finishMap = new Map(finishList.map((f) => [f.id, f]));

  let stockBars = [];
  let cutPieces = [];
  let cutMap = new Map();
  const installedTubeMap = new Map(); // targetBarId -> cutId
  const installedFinishIds = new Set();
  let undoStack = [];

  let barSeq = 1;
  let cutSeq = 1;
  let guidedMode = true;
  let activePerfil = '100x100x2.25';
  let activeBarUid = null;
  let selectedCutId = null;

  const initInitialStock = () => {
    stockBars = [];
    barSeq = 1;
    for (const pid of PROFILE_IDS) {
      openNewStockBar(pid, false);
    }
    activeBarUid = stockBars[0]?.uid || null;
  };

  function openNewStockBar(perfil, selectIt = true) {
    if (!PROFILE_IDS.includes(perfil)) return null;
    const countForPerfil = stockBars.filter((b) => b.perfil === perfil).length + 1;
    const bar = {
      uid: `STK-${String(barSeq++).padStart(3, '0')}`,
      perfil,
      barNumber: countForPerfil,
      originalLength: STOCK_BAR_LENGTH,
      remainingLength: STOCK_BAR_LENGTH,
      cuts: [],
      kerfTotal: 0,
    };
    stockBars.push(bar);
    if (selectIt) activeBarUid = bar.uid;
    return bar;
  }

  initInitialStock();

  const getActiveStageId = () => {
    for (const st of [1, 2, 3, 4]) {
      const hasPending = bars.some((b) => b.etapa === st && !installedTubeMap.has(b.id));
      if (hasPending) return st;
    }
    return 5;
  };

  const getAvailableStockBars = (perfil) =>
    stockBars.filter((b) => b.perfil === perfil && b.remainingLength >= 0.08);

  const ensureActiveBarForPerfil = (perfil) => {
    const existing = stockBars.find((b) => b.uid === activeBarUid && b.perfil === perfil && b.remainingLength >= 0.08);
    if (existing) return existing;
    const avail = getAvailableStockBars(perfil);
    if (avail.length > 0) {
      activeBarUid = avail[0].uid;
      return avail[0];
    }
    const fresh = openNewStockBar(perfil, true);
    return fresh;
  };

  const cutFromBar = ({ barUid, cutLength, targetHintLabel = '' }) => {
    const bar = stockBars.find((b) => b.uid === barUid);
    if (!bar) return { ok: false, reason: 'BAR_NOT_FOUND' };

    const L = Number(Number(cutLength).toFixed(3));
    if (!Number.isFinite(L) || L < 0.08 || L > STOCK_BAR_LENGTH + 0.001) {
      return { ok: false, reason: 'INVALID_LENGTH' };
    }

    const isExactRemaining = Math.abs(bar.remainingLength - L) <= 0.004;
    const kerfNeeded = isExactRemaining ? 0 : SAW_KERF;
    if (L + kerfNeeded > bar.remainingLength + 1e-6) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_BAR_LENGTH',
        remaining: bar.remainingLength,
        requested: L,
      };
    }

    const finalCutLen = isExactRemaining ? Number(bar.remainingLength.toFixed(3)) : L;
    bar.remainingLength = Math.max(0, Number((bar.remainingLength - finalCutLen - kerfNeeded).toFixed(4)));
    bar.kerfTotal = Number((bar.kerfTotal + kerfNeeded).toFixed(4));

    const cut = {
      cutId: `CUT-${String(cutSeq++).padStart(4, '0')}`,
      perfil: bar.perfil,
      length: finalCutLen,
      sourceBarUid: bar.uid,
      sourceBarNumber: bar.barNumber,
      kerfUsed: kerfNeeded,
      label: targetHintLabel,
      assignedBarId: null,
    };
    bar.cuts.push({ cutId: cut.cutId, length: finalCutLen, kerfUsed: kerfNeeded });
    cutPieces.push(cut);
    cutMap.set(cut.cutId, cut);
    selectedCutId = cut.cutId;

    return { ok: true, cut, bar };
  };

  const smartCutLength = ({ perfil, cutLength, quantity = 1, targetHintLabel = '', preferBarUid = null }) => {
    const L = Number(Number(cutLength).toFixed(3));
    if (!Number.isFinite(L) || L < 0.08 || L > STOCK_BAR_LENGTH + 0.001) {
      return { ok: false, reason: 'INVALID_LENGTH', cuts: [], barsOpened: 0 };
    }

    const created = [];
    let barsOpened = 0;

    for (let i = 0; i < quantity; i++) {
      let chosen = null;

      if (i === 0 && preferBarUid) {
        const pref = stockBars.find((b) => b.uid === preferBarUid && b.perfil === perfil);
        if (pref) {
          const isExact = Math.abs(pref.remainingLength - L) <= 0.004;
          const need = isExact ? L : L + SAW_KERF;
          if (pref.remainingLength + 1e-6 >= need) chosen = pref;
        }
      }

      if (!chosen) {
        // Best Fit: buscar el retazo más ajustado que permita sacar la medida
        const candidates = stockBars
          .filter((b) => b.perfil === perfil)
          .filter((b) => {
            const isExact = Math.abs(b.remainingLength - L) <= 0.004;
            const need = isExact ? L : L + SAW_KERF;
            return b.remainingLength + 1e-6 >= need;
          })
          .sort((a, b) => a.remainingLength - b.remainingLength);
        chosen = candidates[0] || null;
      }

      if (!chosen) {
        chosen = openNewStockBar(perfil, true);
        barsOpened++;
      }

      const res = cutFromBar({ barUid: chosen.uid, cutLength: L, targetHintLabel });
      if (!res.ok) break;
      created.push(res.cut);
      activeBarUid = chosen.uid;
    }

    return { ok: created.length > 0, cuts: created, barsOpened };
  };

  const validateTubeDrop = ({ targetBarId, cutId }) => {
    const targetBar = barMap.get(targetBarId);
    const cut = cutMap.get(cutId);
    if (!targetBar || !cut) {
      return { ok: false, reason: 'NOT_FOUND' };
    }
    if (installedTubeMap.has(targetBarId)) {
      return { ok: false, reason: 'ALREADY_INSTALLED', targetBar };
    }
    if (cut.assignedBarId) {
      return { ok: false, reason: 'CUT_ALREADY_USED', cut };
    }
    if (targetBar.perfil !== cut.perfil) {
      return {
        ok: false,
        reason: 'WRONG_PROFILE',
        expectedPerfil: targetBar.perfil,
        cutPerfil: cut.perfil,
        targetBar,
      };
    }

    const diff = cut.length - targetBar.length;
    if (diff < -FIT_TOLERANCE) {
      return {
        ok: false,
        reason: 'TOO_SHORT',
        cutLength: cut.length,
        targetLength: targetBar.length,
        missingCm: Number((Math.abs(diff) * 100).toFixed(1)),
        targetBar,
      };
    }
    if (diff > FIT_TOLERANCE) {
      return {
        ok: false,
        reason: 'TOO_LONG',
        cutLength: cut.length,
        targetLength: targetBar.length,
        excessCm: Number((diff * 100).toFixed(1)),
        targetBar,
      };
    }

    const activeStage = getActiveStageId();
    if (guidedMode && targetBar.etapa > activeStage) {
      return {
        ok: false,
        reason: 'STAGE_LOCKED',
        requiredStageId: activeStage,
        targetStageId: targetBar.etapa,
        targetBar,
      };
    }

    return { ok: true, targetBar, cut };
  };

  const installTube = ({ targetBarId, cutId }) => {
    const check = validateTubeDrop({ targetBarId, cutId });
    if (!check.ok) return check;

    check.cut.assignedBarId = targetBarId;
    installedTubeMap.set(targetBarId, cutId);
    undoStack.push({ type: 'tube', targetBarId, cutId });

    // Seleccionar automáticamente otra pieza cortada del mismo perfil/medida si queda alguna
    if (selectedCutId === cutId) {
      const sibling = cutPieces.find(
        (c) => !c.assignedBarId && c.perfil === check.cut.perfil && Math.abs(c.length - check.cut.length) <= 0.005
      );
      const anyAvail = cutPieces.find((c) => !c.assignedBarId);
      selectedCutId = sibling ? sibling.cutId : anyAvail ? anyAvail.cutId : null;
    }

    return { ok: true, targetBar: check.targetBar, cut: check.cut };
  };

  const uninstallTube = (targetBarId) => {
    const cutId = installedTubeMap.get(targetBarId);
    if (!cutId) return { ok: false, reason: 'NOT_INSTALLED' };
    const cut = cutMap.get(cutId);
    if (cut) cut.assignedBarId = null;
    installedTubeMap.delete(targetBarId);
    undoStack = undoStack.filter((u) => !(u.type === 'tube' && u.targetBarId === targetBarId));
    selectedCutId = cutId;
    return { ok: true, targetBarId, cutId };
  };

  const toggleFinishPiece = (pieceId, forceState = null) => {
    const fp = finishMap.get(pieceId);
    if (!fp) return { ok: false, reason: 'NOT_FOUND' };
    const activeStage = getActiveStageId();
    const shouldInstall = forceState !== null ? forceState : !installedFinishIds.has(pieceId);

    if (shouldInstall && guidedMode && activeStage < 5) {
      return { ok: false, reason: 'STAGE_LOCKED', requiredStageId: activeStage };
    }
    if (shouldInstall) {
      if (!installedFinishIds.has(pieceId)) {
        installedFinishIds.add(pieceId);
        undoStack.push({ type: 'finish', pieceId });
      }
    } else {
      installedFinishIds.delete(pieceId);
      undoStack = undoStack.filter((u) => !(u.type === 'finish' && u.pieceId === pieceId));
    }
    return { ok: true, pieceId, installed: shouldInstall };
  };

  const undo = () => {
    while (undoStack.length > 0) {
      const act = undoStack.pop();
      if (act.type === 'tube' && installedTubeMap.has(act.targetBarId)) {
        const cut = cutMap.get(act.cutId);
        if (cut) cut.assignedBarId = null;
        installedTubeMap.delete(act.targetBarId);
        selectedCutId = act.cutId;
        return act;
      }
      if (act.type === 'finish' && installedFinishIds.has(act.pieceId)) {
        installedFinishIds.delete(act.pieceId);
        return act;
      }
    }
    return null;
  };

  const resetWorkshop = () => {
    installedTubeMap.clear();
    installedFinishIds.clear();
    cutPieces = [];
    cutMap.clear();
    undoStack = [];
    cutSeq = 1;
    selectedCutId = null;
    initInitialStock();
  };

  const autoMountReadyCuts = () => {
    const installedBarIds = [];
    let progressMade = true;
    while (progressMade) {
      progressMade = false;
      const freeCuts = cutPieces.filter((c) => !c.assignedBarId);
      for (const cut of freeCuts) {
        const candidate = bars.find((b) => {
          if (installedTubeMap.has(b.id)) return false;
          const res = validateTubeDrop({ targetBarId: b.id, cutId: cut.cutId });
          return res.ok;
        });
        if (candidate) {
          const res = installTube({ targetBarId: candidate.id, cutId: cut.cutId });
          if (res.ok) {
            installedBarIds.push(candidate.id);
            progressMade = true;
          }
        }
      }
    }
    return { installedCount: installedBarIds.length, installedBarIds };
  };

  const autoCutAndMountStage = () => {
    const st = getActiveStageId();
    const installedBarIds = [];
    const installedFinishIdsAdded = [];

    if (st <= 4) {
      const pendingBars = bars.filter((b) => b.etapa === st && !installedTubeMap.has(b.id));
      for (const target of pendingBars) {
        let matchingCut = cutPieces.find(
          (c) =>
            !c.assignedBarId &&
            c.perfil === target.perfil &&
            Math.abs(c.length - target.length) <= FIT_TOLERANCE
        );
        if (!matchingCut) {
          const cutRes = smartCutLength({
            perfil: target.perfil,
            cutLength: target.length,
            quantity: 1,
            targetHintLabel: target.label,
          });
          matchingCut = cutRes.cuts[0];
        }
        if (matchingCut) {
          const instRes = installTube({ targetBarId: target.id, cutId: matchingCut.cutId });
          if (instRes.ok) installedBarIds.push(target.id);
        }
      }
    } else {
      for (const fp of finishList) {
        if (!installedFinishIds.has(fp.id)) {
          installedFinishIds.add(fp.id);
          undoStack.push({ type: 'finish', pieceId: fp.id });
          installedFinishIdsAdded.push(fp.id);
        }
      }
    }

    return { stageId: st, installedBarIds, installedFinishIds: installedFinishIdsAdded };
  };

  const cutAndInstallTargetBar = (targetBarId) => {
    const targetBar = barMap.get(targetBarId);
    if (!targetBar) return { ok: false, reason: 'NOT_FOUND' };
    if (installedTubeMap.has(targetBarId)) {
      return { ok: false, reason: 'ALREADY_INSTALLED', targetBar };
    }
    const activeStage = getActiveStageId();
    if (guidedMode && targetBar.etapa > activeStage) {
      return {
        ok: false,
        reason: 'STAGE_LOCKED',
        requiredStageId: activeStage,
        targetStageId: targetBar.etapa,
        targetBar,
      };
    }

    let matchingCut = cutPieces.find(
      (c) =>
        !c.assignedBarId &&
        c.perfil === targetBar.perfil &&
        Math.abs(c.length - targetBar.length) <= FIT_TOLERANCE
    );
    let reusedCut = Boolean(matchingCut);
    let barsOpened = 0;

    if (!matchingCut) {
      const cutRes = smartCutLength({
        perfil: targetBar.perfil,
        cutLength: targetBar.length,
        quantity: 1,
        targetHintLabel: targetBar.label,
      });
      if (!cutRes.ok || !cutRes.cuts.length) {
        return { ok: false, reason: cutRes.reason || 'CUT_FAILED', targetBar };
      }
      matchingCut = cutRes.cuts[0];
      barsOpened = cutRes.barsOpened || 0;
    }

    const instRes = installTube({ targetBarId, cutId: matchingCut.cutId });
    if (!instRes.ok) return instRes;

    activePerfil = targetBar.perfil;
    return {
      ok: true,
      targetBar,
      cut: matchingCut,
      reusedCut,
      barsOpened,
      sourceBarNumber: matchingCut.sourceBarNumber,
    };
  };

  const installNextPendingElement = () => {
    const st = getActiveStageId();
    if (st <= 4) {
      const nextBar = bars.find((b) => b.etapa === st && !installedTubeMap.has(b.id));
      if (nextBar) {
        const res = cutAndInstallTargetBar(nextBar.id);
        if (!res.ok) return res;
        return { ...res, type: 'tube', stageId: st };
      }
    }
    const nextFinish = finishList.find((fp) => !installedFinishIds.has(fp.id));
    if (nextFinish) {
      const fRes = toggleFinishPiece(nextFinish.id, true);
      if (!fRes.ok) return fRes;
      return { ok: true, type: 'finish', stageId: 5, piece: nextFinish };
    }
    return { ok: false, type: 'complete', reason: 'ALL_COMPLETE' };
  };

  const getPendingLengthSummary = (perfil) => {
    const activeStage = getActiveStageId();
    let pending = bars.filter(
      (b) => b.perfil === perfil && !installedTubeMap.has(b.id) && (!guidedMode || b.etapa <= activeStage)
    );
    if (pending.length === 0) {
      pending = bars.filter((b) => b.perfil === perfil && !installedTubeMap.has(b.id));
    }

    const groups = new Map();
    for (const b of pending) {
      const key = b.length.toFixed(2);
      if (!groups.has(key)) {
        groups.set(key, {
          length: Number(key),
          exactLength: b.length,
          count: 0,
          sampleLabel: b.label,
          etapa: b.etapa,
          capa: b.capa,
        });
      }
      groups.get(key).count += 1;
    }
    return [...groups.values()].sort((a, b) => b.count - a.count || b.length - a.length);
  };

  const getCutGroups = () => {
    const groups = new Map();
    for (const c of cutPieces) {
      if (c.assignedBarId) continue;
      const key = `${c.perfil}|${c.length.toFixed(2)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          perfil: c.perfil,
          length: c.length,
          cutIds: [],
          label: c.label,
        });
      }
      groups.get(key).cutIds.push(c.cutId);
    }
    return [...groups.values()];
  };

  const getWorkshopStats = () => {
    const totalTubes = bars.length;
    const mountedTubes = installedTubeMap.size;
    const pct = totalTubes > 0 ? Math.round((mountedTubes / totalTubes) * 100) : 100;
    const activeStage = getActiveStageId();

    const barsUsed = stockBars.filter((b) => b.cuts.length > 0);
    const barsByProfile = {};
    for (const pid of PROFILE_IDS) {
      barsByProfile[pid] = barsUsed.filter((b) => b.perfil === pid).length;
    }

    let reusableRemnantsCount = 0;
    let reusableMeters = 0;
    let scrapMeters = 0;
    for (const b of barsUsed) {
      if (b.remainingLength >= 0.3) {
        reusableRemnantsCount++;
        reusableMeters += b.remainingLength;
      } else {
        scrapMeters += b.remainingLength;
      }
    }

    return {
      totalTubes,
      mountedTubes,
      pct,
      activeStageId: activeStage,
      isSteelComplete: mountedTubes >= totalTubes,
      totalBarsUsed: barsUsed.length,
      barsByProfile,
      reusableRemnantsCount,
      reusableMeters: Number(reusableMeters.toFixed(2)),
      scrapMeters: Number(scrapMeters.toFixed(2)),
      unassignedCutsCount: cutPieces.filter((c) => !c.assignedBarId).length,
      finishCount: installedFinishIds.size,
      totalFinishCount: finishList.length,
    };
  };

  const getLastInstalledEntry = () => {
    for (let i = undoStack.length - 1; i >= 0; i--) {
      const act = undoStack[i];
      if (act.type === 'tube' && installedTubeMap.has(act.targetBarId)) {
        const targetBar = barMap.get(act.targetBarId);
        const cut = cutMap.get(act.cutId);
        if (!targetBar) continue;
        const sourceBar = stockBars.find((sb) => sb.uid === cut?.sourceBarUid);
        const cutIndexInBar = sourceBar ? sourceBar.cuts.findIndex((c) => c.cutId === cut?.cutId) : 0;
        return {
          type: 'tube',
          targetBar,
          cut,
          sourceBarNumber: cut?.sourceBarNumber ?? 1,
          fromRemnant: cutIndexInBar > 0,
        };
      }
      if (act.type === 'finish' && installedFinishIds.has(act.pieceId)) {
        const piece = finishMap.get(act.pieceId);
        if (!piece) continue;
        return { type: 'finish', piece };
      }
    }
    return null;
  };

  const syncWithBars = (newBarras3D, newFinishPieces = finishList) => {
    bars = [...newBarras3D];
    barMap = new Map(bars.map((b) => [b.id, b]));
    finishList = [...newFinishPieces];
    finishMap = new Map(finishList.map((f) => [f.id, f]));
    // Al cambiar geometría paramétrica, mantener solo tubos instalados cuyos IDs sigan coincidiendo en largo
    for (const [barId, cutId] of [...installedTubeMap.entries()]) {
      const b = barMap.get(barId);
      const c = cutMap.get(cutId);
      if (!b || !c || b.perfil !== c.perfil || Math.abs(b.length - c.length) > FIT_TOLERANCE) {
        if (c) c.assignedBarId = null;
        installedTubeMap.delete(barId);
      }
    }
    undoStack = undoStack.filter((u) => u.type !== 'tube' || installedTubeMap.has(u.targetBarId));
  };

  return {
    installedTubeMap,
    installedFinishIds,
    get bars() {
      return bars;
    },
    get stockBars() {
      return stockBars;
    },
    get cutPieces() {
      return cutPieces;
    },
    get finishPieces() {
      return finishList;
    },
    get guidedMode() {
      return guidedMode;
    },
    setGuidedMode(v) {
      guidedMode = Boolean(v);
    },
    get activePerfil() {
      return activePerfil;
    },
    setActivePerfil(perfil) {
      if (PROFILE_IDS.includes(perfil)) {
        activePerfil = perfil;
        ensureActiveBarForPerfil(perfil);
      }
    },
    get activeBarUid() {
      return activeBarUid;
    },
    setActiveBarUid(uid) {
      if (stockBars.some((b) => b.uid === uid)) activeBarUid = uid;
    },
    get selectedCutId() {
      return selectedCutId;
    },
    setSelectedCutId(cutId) {
      selectedCutId = cutId && cutMap.has(cutId) ? cutId : null;
    },
    getCutById(cutId) {
      return cutMap.get(cutId) || null;
    },
    getBarById(barId) {
      return barMap.get(barId) || null;
    },
    getActiveStageId,
    getAvailableStockBars,
    ensureActiveBarForPerfil,
    openNewStockBar,
    cutFromBar,
    smartCutLength,
    validateTubeDrop,
    installTube,
    uninstallTube,
    toggleFinishPiece,
    undo,
    resetWorkshop,
    autoMountReadyCuts,
    autoCutAndMountStage,
    cutAndInstallTargetBar,
    installNextPendingElement,
    getPendingLengthSummary,
    getCutGroups,
    getWorkshopStats,
    getLastInstalledEntry,
    syncWithBars,
  };
}
