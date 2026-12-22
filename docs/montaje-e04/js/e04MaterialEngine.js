/**
 * Motor exacto de cómputo de materiales para obra real en barras comerciales de 6.00 m:
 * - Suma real por color y calibre (`byColor` con sub-desglose por zona)
 * - Consolidado de compra por calibre (`profiles`) compartiendo retazos entre capas del mismo tubo (ej. Naranja + Verde en 80×40×2.0 mm)
 * - Empaque First Fit Decreasing (FFD) con descuento exacto de disco de corte (kerf = 5 mm) y retazos reales
 * - Checksum matemático automático (`audit`) y pedido recomendado con contingencia de obra (+5%, mín. 1 barra)
 */

export const BAR_LENGTH = 6.0;
export const KERF = 0.005; // 5 mm de pérdida por disco en cada corte físico real

export const PROFILE_CATALOG = {
  '100x100x2.25': {
    id: '100x100x2.25',
    name: 'Tubo 100×100×2.25 mm',
    shortName: '100×100×2.25',
    kgPerMeter: 6.85,
    colorHex: '#1D4ED8',
    usage: 'Anillo perimetral (+3.13 m), cumbrera principal (8.90 m), 4 limahoyas y viga canal C3–C4 (Azul)',
  },
  '80x40x2.0': {
    id: '80x40x2.0',
    name: 'Tubo 80×40×2.0 mm (de canto)',
    shortName: '80×40×2.0',
    kgPerMeter: 3.58,
    colorHex: '#EA580C',
    secondaryColorHex: '#059669',
    usage: 'Cerchas s/ columnas, ménsulas 0.60 m y cruces X (Naranja) + correas horizontales @ ≤0.85 m y rieles de canal (Verde)',
  },
};

export const COLOR_GROUPS = {
  azul: {
    capa: 'azul',
    name: 'Azul · Perímetro, Cumbrera y Limahoyas',
    shortName: 'Azul (Perímetro + Cumbrera + Limahoyas)',
    perfil: '100x100x2.25',
    profileName: '100×100×2.25 mm',
    colorHex: '#1D4ED8',
  },
  naranja: {
    capa: 'naranja',
    name: 'Naranja · Cerchas s/ Columnas, Ménsulas y Cruces X',
    shortName: 'Naranja (Cerchas + Ménsulas 0.60 m + X)',
    perfil: '80x40x2.0',
    profileName: '80×40×2.0 mm (canto)',
    colorHex: '#EA580C',
  },
  verde: {
    capa: 'verde',
    name: 'Verde · Correas Horizontales y Rieles de Canal',
    shortName: 'Verde (Correas @ ≤0.85 m + Soporte Canal)',
    perfil: '80x40x2.0',
    profileName: '80×40×2.0 mm (canto)',
    colorHex: '#059669',
  },
};

const PROFILE_ORDER = ['100x100x2.25', '80x40x2.0'];
const COLOR_ORDER = ['azul', 'naranja', 'verde'];

function classifyZone(bar) {
  const lbl = String(bar.label || '');
  if (bar.capa === 'azul') {
    if (lbl.includes('Anillo')) return 'Anillo Perimetral (+3.08/+3.13 m)';
    if (lbl.includes('Cumbrera Principal')) return 'Cumbrera Principal E-W (8.90 m)';
    if (lbl.includes('Limahoya')) return '4 Limahoyas (Punto Triple 7.55 m)';
    if (lbl.includes('Canal')) return 'Viga de Canal Eje C (C3–C4)';
    return 'Estructura Principal Azul';
  }
  if (bar.capa === 'naranja') {
    if (lbl.includes('Ménsula')) return 'Ménsulas / Canes de Alero (0.60 m)';
    if (lbl.includes('C1-') || lbl.includes('Holandés C1') || lbl.includes('Tornapunta') || lbl.includes('Puntal Apoyo Eje')) {
      return 'Triángulos y Marcos C1 (Ejes A–D)';
    }
    if (lbl.includes('Limatesa Holandesa')) return 'Limatesas Holandesas C1';
    if (lbl.includes('Cruz X')) return 'Cruces de Arriostramiento X (B–C y C–D)';
    if (lbl.includes('C2') || lbl.includes('C3')) return 'Triángulos y Cumbreras C2 / C3';
    if (lbl.includes('Porche') || lbl.includes('C4') || lbl.includes('Limatesa Frontal')) return 'Marco y Limatesas Porche C4';
    return 'Perfilería Naranja';
  }
  if (bar.capa === 'verde') {
    if (lbl.includes('Riel')) return 'Rieles Paralelos Soporte de Canales';
    if (lbl.includes('C1 Posterior') || lbl.includes('Holandés')) return 'Correas Horizontales C1 y Holandeses';
    if (lbl.includes('C1 Delantero')) return 'Correas Horizontales C1 Delantero';
    if (lbl.includes('C2') || lbl.includes('C3')) return 'Correas Horizontales Naves C2 / C3';
    if (lbl.includes('Porche') || lbl.includes('Faldón')) return 'Correas Horizontales Porche C4';
    return 'Correas Horizontales Lámina Directa';
  }
  return 'Otros';
}

/**
 * Divide una barra > 6.00 m en segmentos comerciales <= 6.00 m evitando puntas cortas
 * y evitando empalmes al centro de la luz (50/50): si el sobrante < 0.92 m (ej. Limahoya
 * C2 Oeste 6.12 m), corta cerca del apoyo/alero dejando 5.20 m + 0.92 m.
 */
function splitIntoCommercialSegments(bar, rawLength) {
  if (rawLength <= BAR_LENGTH + 1e-6) {
    return [
      {
        id: bar.id,
        label: bar.label,
        zone: classifyZone(bar),
        capa: bar.capa,
        colorHex: bar.colorHex,
        len: Math.min(rawLength, BAR_LENGTH),
        spliced: false,
      },
    ];
  }
  const parts = [];
  const totalParts = Math.ceil(rawLength / BAR_LENGTH);
  const remainder = rawLength % BAR_LENGTH;
  const NEAR_SUPPORT_TAIL = 0.92;
  const useNearSupportSplit = totalParts > 1 && remainder > 1e-4 && remainder < NEAR_SUPPORT_TAIL;

  let rem = rawLength;
  for (let partIdx = 1; partIdx <= totalParts && rem > 1e-4; partIdx++) {
    let segLen;
    if (useNearSupportSplit) {
      if (partIdx === totalParts - 1) segLen = rem - NEAR_SUPPORT_TAIL;
      else if (partIdx === totalParts) segLen = rem;
      else segLen = BAR_LENGTH;
    } else {
      segLen = rem > BAR_LENGTH + 1e-4 ? BAR_LENGTH : rem;
    }
    parts.push({
      id: `${bar.id}-p${partIdx}`,
      label: `${bar.label} (empalme ${partIdx}/${totalParts})`,
      zone: classifyZone(bar),
      capa: bar.capa,
      colorHex: bar.colorHex,
      len: Number(segLen.toFixed(4)),
      spliced: true,
    });
    rem -= segLen;
  }
  return parts;
}

/**
 * Empaque First Fit Decreasing (FFD) en barras de 6.00 m con contabilidad exacta de disco (5 mm) y retazo físico.
 * Regla física real de sierra:
 * - Si una barra lleva N cortes y deja un retazo útil (> 0.005 m), se realizaron N cortes físicos de 5 mm.
 * - Si los cortes consumen exactamente 6.000 m (± 5 mm), se realizaron N - 1 cortes físicos entre piezas.
 */
function packProfileFFD(segments, profileMeta) {
  const sorted = [...segments].sort((a, b) => b.len - a.len);
  const bars = [];

  for (const seg of sorted) {
    let placed = false;
    for (const bar of bars) {
      const nextPiecesLen = bar.piecesLength + seg.len;
      const kerfBetween = bar.cuts.length * KERF;
      // En una barra multi-corte, al menos hay (cuts - 1) separaciones entre piezas; la pieza actual cabe si:
      if (nextPiecesLen + kerfBetween <= BAR_LENGTH + 1e-6) {
        bar.cuts.push(seg);
        bar.piecesLength = nextPiecesLen;
        placed = true;
        break;
      }
    }
    if (!placed) {
      bars.push({
        barNumber: bars.length + 1,
        profileId: profileMeta.id,
        profileShort: profileMeta.shortName,
        cuts: [seg],
        piecesLength: seg.len,
        kerfLength: 0,
        waste: 0,
      });
    }
  }

  let totalKerfRaw = 0;
  let totalRemnantRaw = 0;
  for (const bar of bars) {
    const residualBeforeLastCut = BAR_LENGTH - bar.piecesLength - Math.max(0, bar.cuts.length - 1) * KERF;
    const cutsWithTail = residualBeforeLastCut > KERF + 1e-5 ? bar.cuts.length : Math.max(0, bar.cuts.length - 1);
    const barKerf = cutsWithTail * KERF;
    const barRemnant = Math.max(0, BAR_LENGTH - bar.piecesLength - barKerf);

    bar.kerfLength = Number(barKerf.toFixed(4));
    bar.waste = Number(barRemnant.toFixed(4));
    totalKerfRaw += barKerf;
    totalRemnantRaw += barRemnant;

    bar.summaryLine = `Barra #${bar.barNumber} [${profileMeta.shortName}]: ${bar.cuts
      .map((c) => `${c.len.toFixed(2)} m`)
      .join(' + ')} | Disco: ${barKerf.toFixed(3)} m | Sobrante: ${barRemnant.toFixed(3)} m`;
  }

  const netMetersRaw = segments.reduce((acc, s) => acc + s.len, 0);
  const netMeters = Number(netMetersRaw.toFixed(2));
  const barsToBuy = bars.length;
  const recommendedOrderBars = barsToBuy + Math.max(1, Math.ceil(barsToBuy * 0.05));
  const boughtMeters = Number((barsToBuy * BAR_LENGTH).toFixed(2));
  const totalKerfMeters = Number(totalKerfRaw.toFixed(3));
  const remnantMeters = Number(totalRemnantRaw.toFixed(2));
  const wasteMeters = Number(Math.max(0, boughtMeters - netMetersRaw).toFixed(2));
  const wastePct = boughtMeters > 0 ? Number(((wasteMeters / boughtMeters) * 100).toFixed(1)) : 0;
  const exactBarsDecimal = Number((netMetersRaw / BAR_LENGTH).toFixed(2));

  const netWeightKg = Number((netMetersRaw * profileMeta.kgPerMeter).toFixed(1));
  const boughtWeightKg = Number((boughtMeters * profileMeta.kgPerMeter).toFixed(1));
  const recommendedWeightKg = Number((recommendedOrderBars * BAR_LENGTH * profileMeta.kgPerMeter).toFixed(1));

  const layerBreakdownMap = new Map();
  for (const seg of segments) {
    const key = `${seg.capa}|${seg.colorHex}`;
    if (!layerBreakdownMap.has(key)) {
      layerBreakdownMap.set(key, { capa: seg.capa, colorHex: seg.colorHex, pieces: 0, metersRaw: 0 });
    }
    const entry = layerBreakdownMap.get(key);
    entry.pieces += 1;
    entry.metersRaw += seg.len;
  }

  return {
    profile: profileMeta,
    pieceCount: segments.length,
    netMetersRaw,
    netMeters,
    exactBarsDecimal,
    barsToBuy,
    recommendedOrderBars,
    boughtMeters,
    totalKerfMeters,
    remnantMeters,
    wasteMeters,
    wastePct,
    netWeightKg,
    boughtWeightKg,
    recommendedWeightKg,
    cutPlan: bars,
    layerBreakdown: [...layerBreakdownMap.values()].map((x) => ({
      capa: x.capa,
      colorHex: x.colorHex,
      pieces: x.pieces,
      meters: Number(x.metersRaw.toFixed(2)),
    })),
  };
}

/**
 * Calcula el reporte completo por color/calibre (`byColor`), consolidado real FFD por calibre (`profiles`),
 * pedido recomendado de obra, auditoría matemática (`audit`), accesorios (+3%) y áreas reales de cubierta.
 */
export function computeMaterialReport(
  barras3D,
  { slope = 0.3866, projectedAreaM2 = 164.0, exactInclinedAreaM2 = null } = {}
) {
  const profileBuckets = new Map();
  for (const pid of PROFILE_ORDER) profileBuckets.set(pid, []);

  const colorBuckets = new Map();
  for (const cid of COLOR_ORDER) colorBuckets.set(cid, []);

  let rawSegmentCount = 0;
  for (const bar of barras3D) {
    const [x1, y1, z1] = bar.p1;
    const [x2, y2, z2] = bar.p2;
    const L = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    if (L < 0.01) continue;
    rawSegmentCount++;

    const segs = splitIntoCommercialSegments(bar, L);
    if (profileBuckets.has(bar.perfil)) {
      profileBuckets.get(bar.perfil).push(...segs);
    }
    if (colorBuckets.has(bar.capa)) {
      colorBuckets.get(bar.capa).push(...segs);
    }
  }

  // 1. Suma exacta por color y calibre (con sub-desglose por zona y barras si se comprara por separado)
  const byColor = COLOR_ORDER.map((cid) => {
    const meta = COLOR_GROUPS[cid];
    const profMeta = PROFILE_CATALOG[meta.perfil];
    const segs = colorBuckets.get(cid);
    const netMetersRaw = segs.reduce((s, x) => s + x.len, 0);
    const separatePack = packProfileFFD(segs, profMeta);

    const zonesMap = new Map();
    for (const s of segs) {
      if (!zonesMap.has(s.zone)) zonesMap.set(s.zone, { zone: s.zone, pieces: 0, metersRaw: 0 });
      const z = zonesMap.get(s.zone);
      z.pieces += 1;
      z.metersRaw += s.len;
    }

    return {
      ...meta,
      kgPerMeter: profMeta.kgPerMeter,
      pieceCount: segs.length,
      netMetersRaw,
      netMeters: Number(netMetersRaw.toFixed(2)),
      exactBarsDecimal: Number((netMetersRaw / BAR_LENGTH).toFixed(2)),
      separateFfdBars: separatePack.barsToBuy,
      netWeightKg: Number((netMetersRaw * profMeta.kgPerMeter).toFixed(1)),
      zones: [...zonesMap.values()].map((z) => ({
        zone: z.zone,
        pieces: z.pieces,
        meters: Number(z.metersRaw.toFixed(2)),
      })),
    };
  });

  // 2. Consolidado real de compra por calibre (aprovechando retazos entre colores del mismo perfil)
  const profiles = PROFILE_ORDER.map((pid) => {
    const pack = packProfileFFD(profileBuckets.get(pid), PROFILE_CATALOG[pid]);
    const matchingColors = byColor.filter((c) => c.perfil === pid);
    const separateBarsSum = matchingColors.reduce((s, c) => s + c.separateFfdBars, 0);
    const combinedSavingsBars = Math.max(0, separateBarsSum - pack.barsToBuy);
    return {
      ...pack,
      colorNames: matchingColors.map((c) => c.capa),
      separateBarsSum,
      combinedSavingsBars,
    };
  });

  const totalPieces = profiles.reduce((s, p) => s + p.pieceCount, 0);
  const totalNetMetersRaw = profiles.reduce((s, p) => s + p.netMetersRaw, 0);
  const totalNetMeters = Number(totalNetMetersRaw.toFixed(2));
  const totalBars = profiles.reduce((s, p) => s + p.barsToBuy, 0);
  const totalRecommendedBars = profiles.reduce((s, p) => s + p.recommendedOrderBars, 0);
  const totalBoughtMeters = Number(profiles.reduce((s, p) => s + p.boughtMeters, 0).toFixed(2));
  const totalKerfMeters = Number(profiles.reduce((s, p) => s + p.totalKerfMeters, 0).toFixed(3));
  const totalRemnantMeters = Number(profiles.reduce((s, p) => s + p.remnantMeters, 0).toFixed(2));
  const totalWasteMeters = Number((totalBoughtMeters - totalNetMetersRaw).toFixed(2));
  const totalWastePct = totalBoughtMeters > 0 ? Number(((totalWasteMeters / totalBoughtMeters) * 100).toFixed(1)) : 0;

  const netSteelKg = Number(profiles.reduce((s, p) => s + p.netWeightKg, 0).toFixed(1));
  const boughtSteelBaseKg = Number(profiles.reduce((s, p) => s + p.boughtWeightKg, 0).toFixed(1));
  const accessoriesKg = Number((boughtSteelBaseKg * 0.03).toFixed(1)); // +3% placas base 3/8", cartelas y soldadura
  const totalSteelKg = Number((boughtSteelBaseKg + accessoriesKg).toFixed(1));
  const recommendedBaseKg = profiles.reduce((s, p) => s + p.recommendedWeightKg, 0);
  const recommendedSteelKg = Number((recommendedBaseKg + accessoriesKg).toFixed(1));

  // 3. Auditoría matemática (Checksum cruzado color vs calibre y balance de barra)
  const sumByColorMetersRaw = byColor.reduce((s, c) => s + c.netMetersRaw, 0);
  const sumByColorPieces = byColor.reduce((s, c) => s + c.pieceCount, 0);
  const metersDiff = Number(Math.abs(sumByColorMetersRaw - totalNetMetersRaw).toFixed(4));
  const balanceDiff = Number(
    Math.abs(totalBoughtMeters - (totalNetMetersRaw + totalKerfMeters + totalRemnantMeters)).toFixed(3)
  );
  const auditPassed =
    metersDiff < 0.03 &&
    sumByColorPieces === totalPieces &&
    balanceDiff < 0.05;

  const slopeFactor = Math.hypot(1, slope);
  const inclinedAreaM2 =
    typeof exactInclinedAreaM2 === 'number' && exactInclinedAreaM2 > 0
      ? Number(exactInclinedAreaM2.toFixed(1))
      : Number((projectedAreaM2 * slopeFactor).toFixed(1));
  const purchaseAreaM2 = Number((inclinedAreaM2 * 1.08).toFixed(1)); // +8% desperdicio cortes 45°

  return {
    barLengthM: BAR_LENGTH,
    kerfM: KERF,
    rawElementCount: rawSegmentCount,
    byColor,
    profiles,
    totals: {
      totalPieces,
      totalNetMeters,
      totalBars,
      totalRecommendedBars,
      totalBoughtMeters,
      totalKerfMeters,
      totalRemnantMeters,
      totalWasteMeters,
      totalWastePct,
      netSteelKg,
      boughtSteelBaseKg,
      accessoriesKg,
      totalSteelKg,
      recommendedSteelKg,
    },
    audit: {
      sumByColorMeters: Number(sumByColorMetersRaw.toFixed(2)),
      sumByProfileMeters: totalNetMeters,
      metersDiff,
      sumByColorPieces,
      sumByProfilePieces: totalPieces,
      balanceDiff,
      passed: auditPassed,
    },
    areas: {
      projectedAreaM2: Number(projectedAreaM2.toFixed(1)),
      slopeFactor: Number(slopeFactor.toFixed(4)),
      inclinedAreaM2,
      purchaseAreaM2,
    },
  };
}

/**
 * Genera el archivo CSV auditado de cómputo por color, consolidado por calibre y lista de cortes barra por barra.
 */
export function generateCutListCsv(report) {
  const lines = [
    '1. SUMA TOTAL POR COLOR Y CALIBRE;Calibre;Tubos;Metros Netos (m);Barras Teóricas (6m);Barras FFD Separado;Peso Neto (kg)',
  ];
  for (const c of report.byColor) {
    lines.push(
      `"${c.name}";"${c.profileName}";${c.pieceCount};${c.netMeters};${c.exactBarsDecimal};${c.separateFfdBars};${c.netWeightKg}`
    );
    for (const z of c.zones) {
      lines.push(`"  - ${z.zone}";"${c.profileName}";${z.pieces};${z.meters};-;-;-`);
    }
  }

  lines.push('');
  lines.push(
    '2. CONSOLIDADO REAL DE COMPRA POR CALIBRE;Tubos;Metros Netos;Barras FFD Min (6.00m);Pedido Obra (+5% min +1);Ahorro Consolidar;Disco Kerf (m);Retazos (m);Desperdicio (%);Peso FFD (kg)'
  );
  for (const p of report.profiles) {
    lines.push(
      `"${p.profile.name}";${p.pieceCount};${p.netMeters};${p.barsToBuy};${p.recommendedOrderBars};${p.combinedSavingsBars};${p.totalKerfMeters};${p.remnantMeters};${p.wastePct}%;${p.boughtWeightKg}`
    );
  }
  lines.push(
    `"Accesorios (+3% placas 3/8, cartelas, soldadura)";-;-;-;-;-;-;-;-;${report.totals.accessoriesKg}`
  );
  lines.push(
    `"TOTAL ACERO ESTRUCTURAL";${report.totals.totalPieces};${report.totals.totalNetMeters};${report.totals.totalBars};${report.totals.totalRecommendedBars};-;${report.totals.totalKerfMeters};${report.totals.totalRemnantMeters};${report.totals.totalWastePct}%;${report.totals.totalSteelKg}`
  );
  lines.push(
    `"AUDITORIA CHECKSUM";Piezas=${report.audit.sumByColorPieces}/${report.audit.sumByProfilePieces};Metros=${report.audit.sumByColorMeters}/${report.audit.sumByProfileMeters};Diff=${report.audit.metersDiff}m;BalanceDiff=${report.audit.balanceDiff}m;OK=${report.audit.passed};-;-;-;-`
  );
  lines.push(
    `"AREA CUBIERTA LAMINA DIRECTA";Planta=${report.areas.projectedAreaM2}m2;Inclinada3D=${report.areas.inclinedAreaM2}m2;Compra(+8%)=${report.areas.purchaseAreaM2}m2;-;-;-;-;-;-`
  );

  lines.push('');
  lines.push('3. PLAN DE CORTES BARRA POR BARRA;Barra #;Largo Comercial (m);Cortes (m);Desglose de Piezas;Disco Kerf (m);Sobrante (m)');
  for (const p of report.profiles) {
    for (const bar of p.cutPlan) {
      const cutsStr = bar.cuts.map((c) => c.len.toFixed(3)).join(' + ');
      const labelsStr = bar.cuts.map((c) => `${c.label} (${c.len.toFixed(2)}m)`).join(' | ');
      lines.push(
        `"${p.profile.name}";${bar.barNumber};${BAR_LENGTH.toFixed(2)};"${cutsStr}";"${labelsStr}";${bar.kerfLength.toFixed(3)};${bar.waste.toFixed(3)}`
      );
    }
  }

  return '\uFEFF' + lines.join('\r\n');
}
