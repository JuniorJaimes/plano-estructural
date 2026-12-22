import * as THREE from 'three';

/**
 * Coordenadas reales del proyecto extraídas de los planos E-01, E-02, E-04, E-05 y A-01:
 *   X (Oeste -> Este): A = 0.00, B = 3.43 (B5 porche = 3.50), C = 6.87, D = 10.30
 *   Z (Atrás -> Frente): 1 = 0.00 (ATRÁS), 2 = 3.88, 3 = 7.76, 4 = 11.65, 5 = 14.40 (FRENTE)
 *   Y (Altura): 0.00 = desplante, 3.00 = nivel de vigas corona
 */
export const GRID = {
  X: { A: 0.0, B: 3.43, B5: 3.5, C: 6.87, D: 10.3 },
  Z: { 1: 0.0, 2: 3.88, 3: 7.76, 4: 11.65, 5: 14.4 },
  Y_WALL: 3.0,
  SLOPE: 0.58,
  EAVE: 0.75,
};

const CENTER_X = 5.15;
const CENTER_Z = 7.2;

function createCorrugatedTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b2938';
  ctx.fillRect(0, 0, 256, 256);

  // Acanalado vertical de lámina tipo teja
  const ribs = 16;
  const ribW = 256 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0.0, '#621925');
    grad.addColorStop(0.28, '#9b3243');
    grad.addColorStop(0.5, '#b44153');
    grad.addColorStop(0.72, '#8b2938');
    grad.addColorStop(1.0, '#5a1621');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, 256);
  }

  // Traslapes horizontales de teja
  const steps = 6;
  const stepH = 256 / steps;
  for (let j = 0; j < steps; j++) {
    const y = j * stepH;
    ctx.fillStyle = 'rgba(20, 4, 8, 0.34)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255, 200, 205, 0.12)';
    ctx.fillRect(0, y + 4, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSidingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ede2c6';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(130, 115, 85, 0.25)';
    ctx.fillRect(0, y, 128, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials() {
  const tileTex = createCorrugatedTileTexture();
  const sidingTex = createSidingTexture();

  const tileMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.56,
    metalness: 0.14,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
  });

  const ridgeCapMat = new THREE.MeshStandardMaterial({
    color: 0x7b202e,
    roughness: 0.45,
    metalness: 0.2,
  });

  const steelTrussMat = new THREE.MeshStandardMaterial({
    color: 0x4b5868,
    roughness: 0.38,
    metalness: 0.72,
  });

  const steelRidgeMat = new THREE.MeshStandardMaterial({
    color: 0x354354,
    roughness: 0.34,
    metalness: 0.78,
  });

  const hipMat = new THREE.MeshStandardMaterial({
    color: 0x2f5f7a,
    roughness: 0.35,
    metalness: 0.72,
  });

  const valleyMat = new THREE.MeshStandardMaterial({
    color: 0xb85d19,
    roughness: 0.35,
    metalness: 0.65,
  });

  const purlinMat = new THREE.MeshStandardMaterial({
    color: 0x738294,
    roughness: 0.42,
    metalness: 0.68,
  });

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc2c5c8,
    roughness: 0.85,
    metalness: 0.05,
  });

  const footingMat = new THREE.MeshStandardMaterial({
    color: 0x9aa0a6,
    roughness: 0.9,
    metalness: 0.05,
  });

  const gableMat = new THREE.MeshStandardMaterial({
    map: sidingTex,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const fasciaMat = new THREE.MeshStandardMaterial({
    color: 0x9b5a2e,
    roughness: 0.68,
    metalness: 0.06,
  });

  const louverMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde0,
    roughness: 0.5,
    metalness: 0.3,
  });

  return {
    tileMat,
    ridgeCapMat,
    steelTrussMat,
    steelRidgeMat,
    hipMat,
    valleyMat,
    purlinMat,
    concreteMat,
    footingMat,
    gableMat,
    fasciaMat,
    louverMat,
  };
}

function makeBeam(p1, p2, width, height, material) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.005) return new THREE.Group();

  const geom = new THREE.BoxGeometry(width, height, len);
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(mid);
  mesh.lookAt(b);
  return mesh;
}

function makeTruss({
  pLeft,
  pRight,
  pPeak,
  chordSize = 0.08,
  webSize = 0.05,
  subdivisions = 4,
  material,
}) {
  const group = new THREE.Group();
  const L = new THREE.Vector3(...pLeft);
  const R = new THREE.Vector3(...pRight);
  const P = new THREE.Vector3(...pPeak);

  // Cordón inferior y dos cordones superiores inclinados
  group.add(makeBeam(pLeft, pRight, chordSize, chordSize, material));
  group.add(makeBeam(pLeft, pPeak, chordSize, chordSize, material));
  group.add(makeBeam(pRight, pPeak, chordSize, chordSize, material));

  // Pendolón central (si la cumbrera cae dentro del claro)
  const baseMid = new THREE.Vector3().lerpVectors(L, R, 0.5);
  const projT = Math.max(0.15, Math.min(0.85, (P.x === L.x && P.z === L.z) ? 0.5 : baseMid.distanceTo(L) / L.distanceTo(R)));
  const botCenter = new THREE.Vector3().lerpVectors(L, R, 0.5);
  // Proyectar P sobre el segmento L-R en XZ
  const lr = new THREE.Vector3().subVectors(R, L);
  const lrLen2 = lr.x * lr.x + lr.z * lr.z;
  let tPeak = 0.5;
  if (lrLen2 > 0.001) {
    tPeak = ((P.x - L.x) * lr.x + (P.z - L.z) * lr.z) / lrLen2;
    tPeak = Math.max(0.15, Math.min(0.85, tPeak));
  }
  const kingBottom = new THREE.Vector3().lerpVectors(L, R, tPeak);
  group.add(makeBeam(kingBottom.toArray(), pPeak, webSize, webSize, material));

  // Montantes y diagonales en ambos faldones (celosía tipo Pratt/Howe)
  for (let side = 0; side < 2; side++) {
    const startB = side === 0 ? L : R;
    const endB = kingBottom;
    for (let i = 1; i < subdivisions; i++) {
      const f = i / subdivisions;
      const bPt = new THREE.Vector3().lerpVectors(startB, endB, f);
      const tPt = new THREE.Vector3().lerpVectors(startB, P, f);
      group.add(makeBeam(bPt.toArray(), tPt.toArray(), webSize, webSize, material));

      const prevF = (i - 1) / subdivisions;
      const prevB = new THREE.Vector3().lerpVectors(startB, endB, prevF);
      const nextT = new THREE.Vector3().lerpVectors(startB, P, f);
      if (i > 1) {
        group.add(makeBeam(prevB.toArray(), nextT.toArray(), webSize * 0.85, webSize * 0.85, material));
      } else {
        const b1 = new THREE.Vector3().lerpVectors(startB, endB, 1 / subdivisions);
        const t2 = new THREE.Vector3().lerpVectors(startB, P, 2 / subdivisions);
        if (subdivisions >= 2) {
          group.add(makeBeam(b1.toArray(), t2.toArray(), webSize * 0.85, webSize * 0.85, material));
        }
      }
    }
    // Última diagonal hacia el pendolón central
    const lastB = new THREE.Vector3().lerpVectors(startB, endB, (subdivisions - 1) / subdivisions);
    group.add(makeBeam(lastB.toArray(), pPeak, webSize * 0.85, webSize * 0.85, material));
  }

  // Silenciar variable sin usar
  void projT;
  void botCenter;

  return group;
}

/**
 * Construye un paño inclinado de cubierta triangulado exactamente según un polígono XZ
 * y su ecuación de plano heightFn(x, z), con espesor real y UV alineado a la pendiente.
 */
function makeSlopedRoofPanel(polyXZ, heightFn, thickness, material, uvScale = 0.55) {
  if (polyXZ.length < 3) return new THREE.Group();

  // Triangulación en abanico desde el centroide (válido para todos los polígonos convexos del techo)
  const topVerts = [];
  const botVerts = [];
  const uvs = [];
  const indices = [];

  let cx = 0;
  let cz = 0;
  for (const [x, z] of polyXZ) {
    cx += x;
    cz += z;
  }
  cx /= polyXZ.length;
  cz /= polyXZ.length;

  // Calcular normal aproximada del plano para desplazar cara inferior
  const p0 = new THREE.Vector3(polyXZ[0][0], heightFn(polyXZ[0][0], polyXZ[0][1]), polyXZ[0][1]);
  const p1 = new THREE.Vector3(polyXZ[1][0], heightFn(polyXZ[1][0], polyXZ[1][1]), polyXZ[1][1]);
  const p2 = new THREE.Vector3(polyXZ[2][0], heightFn(polyXZ[2][0], polyXZ[2][1]), polyXZ[2][1]);
  const v1 = new THREE.Vector3().subVectors(p1, p0);
  const v2 = new THREE.Vector3().subVectors(p2, p0);
  const n = new THREE.Vector3().crossVectors(v1, v2).normalize();
  if (n.y < 0) n.negate();

  const pts = [[cx, cz], ...polyXZ];
  const count = pts.length;

  for (let i = 0; i < count; i++) {
    const [x, z] = pts[i];
    const y = heightFn(x, z);
    topVerts.push(x, y, z);
    botVerts.push(x - n.x * thickness, y - n.y * thickness, z - n.z * thickness);
    uvs.push(x * uvScale, z * uvScale);
  }

  const allPos = [...topVerts, ...botVerts];
  const allUvs = [...uvs, ...uvs];

  // Cara superior
  for (let i = 1; i < count; i++) {
    const next = i + 1 < count ? i + 1 : 1;
    indices.push(0, i, next);
  }
  // Cara inferior
  for (let i = 1; i < count; i++) {
    const next = i + 1 < count ? i + 1 : 1;
    indices.push(count, count + next, count + i);
  }
  // Bordes laterales
  for (let i = 1; i < count; i++) {
    const next = i + 1 < count ? i + 1 : 1;
    indices.push(i, count + i, next);
    indices.push(next, count + i, count + next);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(allUvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeGableWall({ pLeft, pRight, pPeak, thickness = 0.14, mats, hasLouvers = false }) {
  const group = new THREE.Group();
  const L = new THREE.Vector3(...pLeft);
  const R = new THREE.Vector3(...pRight);
  const P = new THREE.Vector3(...pPeak);

  const dir = new THREE.Vector3().subVectors(R, L);
  const width = dir.length();
  const unitX = dir.clone().normalize();
  const unitZ = new THREE.Vector3(-unitX.z, 0, unitX.x).normalize();

  const peakRelX = new THREE.Vector3().subVectors(P, L).dot(unitX);
  const peakH = P.y - L.y;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(width, 0);
  shape.lineTo(peakRelX, peakH);
  shape.closePath();

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  extrudeGeom.translate(0, 0, -thickness * 0.5);

  const basis = new THREE.Matrix4().makeBasis(unitX, new THREE.Vector3(0, 1, 0), unitZ);
  extrudeGeom.applyMatrix4(basis);
  extrudeGeom.translate(L.x, L.y, L.z);

  const wallMesh = new THREE.Mesh(extrudeGeom, mats.gableMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);

  if (hasLouvers) {
    // Dos celosías de ventilación características del hastial frontal (ver casa-techo-separada.jpeg)
    for (const side of [-1, 1]) {
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.48, thickness + 0.06),
        mats.louverMat
      );
      const localX = peakRelX + side * 0.34;
      const localY = peakH * 0.42;
      const worldPos = L.clone()
        .addScaledVector(unitX, localX)
        .add(new THREE.Vector3(0, localY, 0));
      louver.position.copy(worldPos);
      louver.quaternion.setFromRotationMatrix(basis);
      group.add(louver);
    }
  }

  return group;
}

/**
 * Crea las líneas de ejes A–D y 1–5 en el piso + etiquetas flotantes de referencia.
 */
export function createAxesOverlay() {
  const group = new THREE.Group();
  group.name = 'ejes-referencia';

  const lineMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
  });

  const makeAxisLine = (x1, z1, x2, z2) => {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, 0.02, z1),
      new THREE.Vector3(x2, 0.02, z2),
    ]);
    return new THREE.Line(geom, lineMat);
  };

  const makeLabelSprite = (text, bgColor = '#0f172a', borderColor = '#38bdf8', textColor = '#f8fafc', scale = 1.15) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(12, 20, 232, 88, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 44px system-ui, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(scale * 1.9, scale * 0.95, 1);
    return sprite;
  };

  const xEntries = [
    ['A', GRID.X.A],
    ['B', GRID.X.B],
    ['C', GRID.X.C],
    ['D', GRID.X.D],
  ];
  for (const [label, x] of xEntries) {
    group.add(makeAxisLine(x, -1.8, x, 16.0));
    const sBack = makeLabelSprite(`EJE ${label}`);
    sBack.position.set(x, 0.4, -2.2);
    group.add(sBack);
    const sFront = makeLabelSprite(`EJE ${label}`);
    sFront.position.set(x, 0.4, 16.4);
    group.add(sFront);
  }

  const zEntries = [
    ['1 (ATRÁS)', GRID.Z[1], '#1e1b4b', '#f59e0b'],
    ['2', GRID.Z[2], '#0f172a', '#38bdf8'],
    ['3', GRID.Z[3], '#0f172a', '#38bdf8'],
    ['4', GRID.Z[4], '#0f172a', '#38bdf8'],
    ['5 (FRENTE)', GRID.Z[5], '#0f172a', '#34d399'],
  ];
  for (const [label, z, bg, border] of zEntries) {
    group.add(makeAxisLine(-1.8, z, 12.1, z));
    const sLeft = makeLabelSprite(label, bg, border, '#f8fafc', label.length > 2 ? 1.4 : 1.05);
    sLeft.position.set(-2.5, 0.4, z);
    group.add(sLeft);
  }

  return group;
}

/**
 * Ecuaciones exactas de los 4 cuerpos del techo para que planos, cumbreras,
 * limatesas, limahoyas, cerchas y correas coincidan con precisión geométrica.
 */
export const ROOF_PLANES = {
  // Cuerpo 1: Nave Principal Posterior (Cumbrera E-W en z = 3.88, Y = 5.20)
  Y1_RIDGE: 5.2,
  Z1_RIDGE: 3.88,
  X1_GABLE_W: 0.85,
  X1_GABLE_E: 9.45,
  h1Rear: (x, z) => 5.2 - 0.58 * (3.88 - z),
  h1Front: (x, z) => 5.2 - 0.58 * (z - 3.88),
  h1WestSkirt: (x, z) => 5.2 - 0.58 * (3.88 - x),
  h1EastSkirt: (x, z) => 5.2 - 0.58 * (x - 6.42),

  // Cuerpo 2: Nave Frontal Izquierda (Cumbrera N-S en x = 3.10, Y = 5.20)
  X2_RIDGE: 3.1,
  Y2_RIDGE: 5.2,
  h2West: (x, z) => 5.2 - 0.58 * (3.1 - x),
  h2East: (x, z) => 5.2 - 0.58 * (x - 3.1),

  // Cuerpo 3: Hastial Menor Derecho (Cumbrera N-S en x = 8.80, Y = 4.35)
  X3_RIDGE: 8.8,
  Y3_RIDGE: 4.35,
  Z3_VALLEY_APEX: 5.345, // 3.88 + (5.20 - 4.35) / 0.58
  h3West: (x, z) => 4.35 - 0.58 * (8.8 - x),
  h3East: (x, z) => 4.35 - 0.58 * (x - 8.8),

  // Cuerpo 4: Porche Frontal Escalonado (Cumbrera N-S en x = 2.90, Y = 4.72 + faldón de entrada)
  X4_RIDGE: 2.9,
  Y4_RIDGE: 4.72,
  Z4_GABLE: 12.15,
  h4West: (x, z) => 4.72 - 0.58 * (2.9 - x),
  h4East: (x, z) => 4.72 - 0.58 * (x - 2.9),
  // Faldón delantero del porche (baja de z = 13.65 hacia alero frontal z = 15.15)
  h4PorchFront: (x, z) => 3.52 - 0.58 * (z - 13.65),
  h4PorchWest: (x, z) => 3.52 - 0.58 * (0.75 - x),
  h4PorchEast: (x, z) => 3.52 - 0.58 * (x - 4.75),
};

/**
 * Construye todas las piezas individuales del sistema estructural del techo y la base.
 * Cada pieza incluye metadatos de fase, capa y vector de separación (vista explosionada).
 */
export function buildRoofAssembly() {
  const mats = createMaterials();
  const pieces = [];

  const register = ({ id, phaseId, name, layer, group, explodeOffset, meta = {} }) => {
    group.name = id;
    const basePos = group.position.clone();
    group.userData.pieceId = id;
    group.userData.phaseId = phaseId;
    group.userData.layer = layer;
    group.userData.basePos = basePos;
    group.userData.explodeOffset = new THREE.Vector3(...explodeOffset);

    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.pieceId = id;
        child.userData.layer = layer;
      }
    });

    pieces.push({
      id,
      phaseId,
      name,
      layer,
      group,
      basePos,
      explodeOffset: group.userData.explodeOffset,
      meta,
    });
  };

  const radialExplode = (cx, cz, yLift, scale = 0.22) => [
    (cx - CENTER_X) * scale,
    yLift,
    (cz - CENTER_Z) * scale,
  ];

  // =========================================================================
  // FASE 0: BASE ESTRUCTURAL (Cimentación, 18 Columnas C1 y Vigas Corona)
  // =========================================================================
  const colPositions = [
    // Eje 1 (Atrás)
    [0.0, 0.0, 'A1'], [3.43, 0.0, 'B1'], [6.87, 0.0, 'C1'], [10.3, 0.0, 'D1'],
    // Eje 2
    [0.0, 3.88, 'A2'], [3.43, 3.88, 'B2'], [6.87, 3.88, 'C2'], [10.3, 3.88, 'D2'],
    // Eje 3
    [0.0, 7.76, 'A3'], [3.43, 7.76, 'B3'], [6.87, 7.76, 'C3'], [10.3, 7.76, 'D3'],
    // Eje 4
    [0.0, 11.65, 'A4'], [3.43, 11.65, 'B4'], [6.87, 11.65, 'C4'], [10.3, 11.65, 'D4'],
    // Eje 5 (Porche)
    [0.0, 14.4, 'A5'], [3.5, 14.4, 'B5'],
  ];

  const baseGroup = new THREE.Group();
  // Losa / nivel de desplante tenue
  const slabGeom = new THREE.BoxGeometry(10.55, 0.14, 11.9);
  const slabMesh = new THREE.Mesh(slabGeom, mats.footingMat);
  slabMesh.position.set(5.15, -0.07, 5.825);
  slabMesh.receiveShadow = true;
  baseGroup.add(slabMesh);

  const porchSlab = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.14, 2.95), mats.footingMat);
  porchSlab.position.set(1.75, -0.07, 13.025);
  porchSlab.receiveShadow = true;
  baseGroup.add(porchSlab);

  // Vigas de cimentación (eje Y = 0.12)
  const zLines = [0.0, 3.88, 7.76, 11.65];
  for (const z of zLines) {
    baseGroup.add(makeBeam([0, 0.12, z], [10.3, 0.12, z], 0.25, 0.24, mats.footingMat));
  }
  baseGroup.add(makeBeam([0, 0.12, 14.4], [3.5, 0.12, 14.4], 0.25, 0.24, mats.footingMat));
  for (const x of [0, 3.43, 6.87, 10.3]) {
    baseGroup.add(makeBeam([x, 0.12, 0], [x, 0.12, 11.65], 0.25, 0.24, mats.footingMat));
  }
  baseGroup.add(makeBeam([0, 0.12, 11.65], [0, 0.12, 14.4], 0.25, 0.24, mats.footingMat));
  baseGroup.add(makeBeam([3.5, 0.12, 11.65], [3.5, 0.12, 14.4], 0.25, 0.24, mats.footingMat));

  // 18 Columnas C1 (25x25 cm, H = 3.00 m)
  const colGeom = new THREE.BoxGeometry(0.25, 3.0, 0.25);
  for (const [cx, cz] of colPositions) {
    const col = new THREE.Mesh(colGeom, mats.concreteMat);
    col.position.set(cx, 1.5, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    baseGroup.add(col);
  }

  // Vigas corona / cerramiento a H = 3.00 m (sirven de apoyo directo al techo)
  for (const z of zLines) {
    baseGroup.add(makeBeam([0, 2.9, z], [10.3, 2.9, z], 0.24, 0.2, mats.concreteMat));
  }
  baseGroup.add(makeBeam([0, 2.9, 14.4], [3.5, 2.9, 14.4], 0.24, 0.2, mats.concreteMat));
  for (const x of [0, 3.43, 6.87, 10.3]) {
    baseGroup.add(makeBeam([x, 2.9, 0], [x, 2.9, 11.65], 0.24, 0.2, mats.concreteMat));
  }
  baseGroup.add(makeBeam([0, 2.9, 11.65], [0, 2.9, 14.4], 0.24, 0.2, mats.concreteMat));
  baseGroup.add(makeBeam([3.5, 2.9, 11.65], [3.5, 2.9, 14.4], 0.24, 0.2, mats.concreteMat));

  register({
    id: 'base-estructura',
    phaseId: 0,
    name: 'Cimentación, 18 Columnas C1 (25×25 cm) y Vigas Corona (H = 3.00 m)',
    layer: 'base',
    group: baseGroup,
    explodeOffset: [0, -0.8, 0],
    meta: { axes: 'A–D × 1–5' },
  });

  // =========================================================================
  // FASE 1: CERCHAS MAESTRAS POSTERIORES (Nave Principal Atrás, Eje 1–3)
  // Se colocan una a una desde el hastial Oeste (x=0.85) hacia el Este (x=9.45)
  // =========================================================================
  const mainTrussXs = [
    { id: 'cercha-1-x085', x: 0.85, label: 'Cercha Maestra M1 (Hastial Posterior Oeste, x = 0.85 m)' },
    { id: 'cercha-1-x215', x: 2.15, label: 'Cercha Maestra M2 (Tramo A–B, x = 2.15 m)' },
    { id: 'cercha-1-x343', x: 3.43, label: 'Cercha Maestra M3 (Sobre Eje B, x = 3.43 m)' },
    { id: 'cercha-1-x515', x: 5.15, label: 'Cercha Maestra M4 (Tramo B–C Central, x = 5.15 m)' },
    { id: 'cercha-1-x687', x: 6.87, label: 'Cercha Maestra M5 (Sobre Eje C, x = 6.87 m)' },
    { id: 'cercha-1-x815', x: 8.15, label: 'Cercha Maestra M6 (Tramo C–D, x = 8.15 m)' },
    { id: 'cercha-1-x945', x: 9.45, label: 'Cercha Maestra M7 (Hastial Posterior Este, x = 9.45 m)' },
  ];

  for (const t of mainTrussXs) {
    // Cordón inferior sobre vigas de Eje 1 (z=0.00) a Eje 3 (z=7.76), con cola trasera al alero z=-0.75
    const g = makeTruss({
      pLeft: [t.x, 3.04, 0.0],
      pRight: [t.x, 3.04, 7.76],
      pPeak: [t.x, 5.2, 3.88],
      subdivisions: 4,
      material: mats.steelTrussMat,
    });
    // Prolongación de par trasero hasta el alero z = -0.75
    g.add(makeBeam([t.x, 5.2, 3.88], [t.x, ROOF_PLANES.h1Rear(t.x, -0.75), -0.75], 0.075, 0.075, mats.steelTrussMat));
    // Tornapunta del alero trasero al muro Eje 1
    g.add(makeBeam([t.x, 2.95, 0.0], [t.x, ROOF_PLANES.h1Rear(t.x, -0.75), -0.75], 0.055, 0.055, mats.steelTrussMat));

    // En extremos C–D (sin limahoya de Cuerpo 2), extender el par delantero hacia el alero z = 8.51
    if (t.x >= 6.87) {
      g.add(makeBeam([t.x, 5.2, 3.88], [t.x, ROOF_PLANES.h1Front(t.x, 8.51), 8.51], 0.075, 0.075, mats.steelTrussMat));
    }

    register({
      id: t.id,
      phaseId: 1,
      name: t.label,
      layer: 'cerchas',
      group: g,
      explodeOffset: [0, 1.35, -1.1],
      meta: { x: t.x },
    });
  }

  // =========================================================================
  // FASE 2: CUMBRERA PRINCIPAL POSTERIOR Y ARRIOSTRAMIENTO (Eje 2, ATRÁS)
  // =========================================================================
  {
    const g = new THREE.Group();
    g.add(makeBeam([0.85, 5.2, 3.88], [9.45, 5.2, 3.88], 0.11, 0.14, mats.steelRidgeMat));
    // Arriostramiento longitudinal inferior en centro (Eje 2) para rigidez antes de abrir el resto
    g.add(makeBeam([0.85, 3.06, 3.88], [9.45, 3.06, 3.88], 0.07, 0.07, mats.steelRidgeMat));
    // Tirantes de Eje 1 a Eje 2 en extremos
    g.add(makeBeam([0.85, 4.15, 2.0], [3.43, 4.15, 2.0], 0.05, 0.05, mats.steelTrussMat));
    g.add(makeBeam([6.87, 4.15, 2.0], [9.45, 4.15, 2.0], 0.05, 0.05, mats.steelTrussMat));

    register({
      id: 'cumbrera-principal',
      phaseId: 2,
      name: 'Cumbrera Principal E–W (z = 3.88 m, Y = 5.20 m) y Arriostramiento Posterior',
      layer: 'cumbreras',
      group: g,
      explodeOffset: [0, 2.25, -1.2],
    });
  }

  // =========================================================================
  // FASE 3: LIMATEZAS Y FALDONES DE EXTREMOS OESTE Y ESTE (CUERPO 1)
  // =========================================================================
  const hipConfigs = [
    {
      id: 'limatesa-no',
      name: 'Limatesa Posterior Oeste (Esquina A-1: (-0.75,-0.75) → (0.85,0.85)) y Pares de Faldón',
      pOuter: [-0.75, ROOF_PLANES.h1Rear(-0.75, -0.75), -0.75],
      pInner: [0.85, ROOF_PLANES.h1Rear(0.85, 0.85), 0.85],
      ribs: [
        [[0.85, 3.53, 0.85], [0.85, 3.53, 3.88]],
        [[-0.75, ROOF_PLANES.h1WestSkirt(-0.75, 2.0), 2.0], [0.85, ROOF_PLANES.h1WestSkirt(0.85, 2.0), 2.0]],
        [[-0.75, ROOF_PLANES.h1WestSkirt(-0.75, 3.88), 3.88], [0.85, ROOF_PLANES.h1WestSkirt(0.85, 3.88), 3.88]],
      ],
      explode: [-1.4, 1.6, -1.2],
    },
    {
      id: 'limatesa-so',
      name: 'Limatesa Frontal Oeste (Alero Oeste: (-0.75, 8.51) → (0.85, 6.91)) y Vigas de Faldón',
      pOuter: [-0.75, ROOF_PLANES.h1Front(-0.75, 8.51), 8.51],
      pInner: [0.85, ROOF_PLANES.h1Front(0.85, 6.91), 6.91],
      ribs: [
        [[0.85, 3.53, 3.88], [0.85, 3.53, 6.91]],
        [[-0.75, ROOF_PLANES.h1WestSkirt(-0.75, 5.6), 5.6], [0.85, ROOF_PLANES.h1WestSkirt(0.85, 5.6), 5.6]],
        [[-0.75, ROOF_PLANES.h1WestSkirt(-0.75, 7.1), 7.1], [0.85, ROOF_PLANES.h1WestSkirt(0.85, 7.1), 7.1]],
      ],
      explode: [-1.4, 1.6, 0.1],
    },
    {
      id: 'limatesa-ne',
      name: 'Limatesa Posterior Este (Esquina D-1: (11.05,-0.75) → (9.45,0.85)) y Pares de Faldón',
      pOuter: [11.05, ROOF_PLANES.h1Rear(11.05, -0.75), -0.75],
      pInner: [9.45, ROOF_PLANES.h1Rear(9.45, 0.85), 0.85],
      ribs: [
        [[9.45, 3.53, 0.85], [9.45, 3.53, 3.88]],
        [[11.05, ROOF_PLANES.h1EastSkirt(11.05, 2.0), 2.0], [9.45, ROOF_PLANES.h1EastSkirt(9.45, 2.0), 2.0]],
        [[11.05, ROOF_PLANES.h1EastSkirt(11.05, 3.88), 3.88], [9.45, ROOF_PLANES.h1EastSkirt(9.45, 3.88), 3.88]],
      ],
      explode: [1.4, 1.6, -1.2],
    },
    {
      id: 'limatesa-se',
      name: 'Limatesa Frontal Este (Esquina D-3: (11.05, 8.51) → (9.45, 6.91)) y Pares de Faldón',
      pOuter: [11.05, ROOF_PLANES.h1Front(11.05, 8.51), 8.51],
      pInner: [9.45, ROOF_PLANES.h1Front(9.45, 6.91), 6.91],
      ribs: [
        [[9.45, 3.53, 3.88], [9.45, 3.53, 6.91]],
        [[11.05, ROOF_PLANES.h1EastSkirt(11.05, 5.6), 5.6], [9.45, ROOF_PLANES.h1EastSkirt(9.45, 5.6), 5.6]],
        [[11.05, ROOF_PLANES.h1EastSkirt(11.05, 7.1), 7.1], [9.45, ROOF_PLANES.h1EastSkirt(9.45, 7.1), 7.1]],
      ],
      explode: [1.4, 1.6, 0.1],
    },
  ];

  for (const hc of hipConfigs) {
    const g = new THREE.Group();
    g.add(makeBeam(hc.pOuter, hc.pInner, 0.1, 0.12, mats.hipMat));
    for (const [r1, r2] of hc.ribs) {
      g.add(makeBeam(r1, r2, 0.075, 0.085, mats.steelTrussMat));
    }
    register({
      id: hc.id,
      phaseId: 3,
      name: hc.name,
      layer: 'limatesas',
      group: g,
      explodeOffset: hc.explode,
    });
  }

  // =========================================================================
  // FASE 4: LIMAHOYAS PRINCIPALES (Valles Estructurales a 45° desde Cumbrera)
  // =========================================================================
  {
    const g = new THREE.Group();
    // Limahoya Oeste de Cuerpo 2: (3.10, 5.20, 3.88) -> (-0.75, 2.97, 7.73)
    g.add(makeBeam([3.1, 5.2, 3.88], [-0.75, ROOF_PLANES.h2West(-0.75, 7.73), 7.73], 0.11, 0.13, mats.valleyMat));
    register({
      id: 'limahoya-c2-oeste',
      phaseId: 4,
      name: 'Limahoya Principal Izquierda (Valle a 45° de Cumbrera z = 3.88 hacia Alero Oeste)',
      layer: 'limahoyas',
      group: g,
      explodeOffset: [-0.8, 2.1, 0.1],
    });
  }

  {
    const g = new THREE.Group();
    // Limahoya Este de Cuerpo 2: (3.10, 5.20, 3.88) -> (6.95, 2.97, 7.73)
    g.add(makeBeam([3.1, 5.2, 3.88], [6.95, ROOF_PLANES.h2East(6.95, 7.73), 7.73], 0.11, 0.13, mats.valleyMat));
    register({
      id: 'limahoya-c2-este',
      phaseId: 4,
      name: 'Limahoya Principal Derecha (Valle a 45° de Cumbrera z = 3.88 hacia Eje C-3)',
      layer: 'limahoyas',
      group: g,
      explodeOffset: [0.4, 2.1, 0.1],
    });
  }

  // =========================================================================
  // FASE 5: NAVE FRONTAL IZQUIERDA (Cuerpo 2, Ejes 2 -> 4, Cumbrera N-S)
  // =========================================================================
  const c2Trusses = [
    { id: 'cercha-2-z560', z: 5.6, xMin: 1.38, xMax: 4.82, label: 'Cercha Secundaria C2-1 (Recortada entre limahoyas, z = 5.60 m)' },
    { id: 'cercha-2-z740', z: 7.4, xMin: -0.42, xMax: 6.62, label: 'Cercha Secundaria C2-2 (Eje 3, ancho completo A–C, z = 7.40 m)' },
    { id: 'cercha-2-z860', z: 8.6, xMin: -0.75, xMax: 6.95, label: 'Cercha Secundaria C2-3 (Tramo Eje 3–4, z = 8.60 m)' },
    { id: 'cercha-2-z980', z: 9.8, xMin: -0.75, xMax: 6.95, label: 'Cercha Secundaria C2-4 (Hastial frontal de Cuerpo 2, z = 9.80 m)' },
  ];

  for (const t of c2Trusses) {
    const yL = Math.max(3.04, ROOF_PLANES.h2West(t.xMin, t.z));
    const yR = Math.max(3.04, ROOF_PLANES.h2East(t.xMax, t.z));
    const g = makeTruss({
      pLeft: [t.xMin, yL, t.z],
      pRight: [t.xMax, yR, t.z],
      pPeak: [3.1, 5.2, t.z],
      subdivisions: t.z < 6.5 ? 2 : 4,
      material: mats.steelTrussMat,
    });
    register({
      id: t.id,
      phaseId: 5,
      name: t.label,
      layer: 'cerchas',
      group: g,
      explodeOffset: radialExplode(3.1, t.z, 1.5),
    });
  }

  {
    const g = new THREE.Group();
    g.add(makeBeam([3.1, 5.2, 3.88], [3.1, 5.2, 9.8], 0.11, 0.14, mats.steelRidgeMat));
    register({
      id: 'cumbrera-cuerpo2',
      phaseId: 5,
      name: 'Cumbrera Longitudinal N–S de Cuerpo 2 (x = 3.10 m, z = 3.88 → 9.80 m)',
      layer: 'cumbreras',
      group: g,
      explodeOffset: [-0.4, 2.35, 0.4],
    });
  }

  // =========================================================================
  // FASE 6: HASTIAL MENOR DERECHO (Cuerpo 3, Ejes 3 -> 4, Zona C–D)
  // =========================================================================
  {
    const g = new THREE.Group();
    // Limahoyas de Cuerpo 3 desde el ápice (8.80, 4.35, 5.345) hacia sus dos aleros laterales
    g.add(makeBeam([8.8, 4.35, 5.345], [6.95, ROOF_PLANES.h3West(6.95, 7.195), 7.195], 0.095, 0.11, mats.valleyMat));
    g.add(makeBeam([8.8, 4.35, 5.345], [10.65, ROOF_PLANES.h3East(10.65, 7.195), 7.195], 0.095, 0.11, mats.valleyMat));
    register({
      id: 'limahoyas-cuerpo3',
      phaseId: 6,
      name: 'Limahoyas del Hastial Derecho (Valles C3 desde z = 5.35 m hacia C y D)',
      layer: 'limahoyas',
      group: g,
      explodeOffset: [1.1, 1.8, 0.2],
    });
  }

  const c3Trusses = [
    { id: 'cercha-3-z776', z: 7.76, label: 'Cercha C3-1 (Sobre Eje 3, Zona C–D, z = 7.76 m)' },
    { id: 'cercha-3-z960', z: 9.6, label: 'Cercha C3-2 (Tramo intermedio C–D, z = 9.60 m)' },
    { id: 'cercha-3-z1140', z: 11.4, label: 'Cercha C3-3 (Hastial Frontal Derecho, z = 11.40 m)' },
  ];
  for (const t of c3Trusses) {
    const g = makeTruss({
      pLeft: [6.95, 3.04, t.z],
      pRight: [10.65, 3.04, t.z],
      pPeak: [8.8, 4.35, t.z],
      subdivisions: 3,
      material: mats.steelTrussMat,
    });
    register({
      id: t.id,
      phaseId: 6,
      name: t.label,
      layer: 'cerchas',
      group: g,
      explodeOffset: radialExplode(8.8, t.z, 1.4),
    });
  }

  {
    const g = new THREE.Group();
    g.add(makeBeam([8.8, 4.35, 5.345], [8.8, 4.35, 11.4], 0.095, 0.12, mats.steelRidgeMat));
    register({
      id: 'cumbrera-cuerpo3',
      phaseId: 6,
      name: 'Cumbrera de Hastial Menor Derecho (x = 8.80 m, Y = 4.35 m, z = 5.35 → 11.40 m)',
      layer: 'cumbreras',
      group: g,
      explodeOffset: [1.1, 2.2, 0.6],
    });
  }

  // =========================================================================
  // FASE 7: PORCHE ESCALONADO Y LIMATESAS FRONTALES (Cuerpo 4, Ejes 4 -> 5)
  // =========================================================================
  const c4Trusses = [
    { id: 'cercha-4-z980', z: 9.8, label: 'Cercha C4-1 (Arranque Escalonado del Porche, z = 9.80 m)' },
    { id: 'cercha-4-z1100', z: 11.0, label: 'Cercha C4-2 (Sobre Eje 4 Frontal, z = 11.00 m)' },
    { id: 'cercha-4-z1215', z: 12.15, label: 'Cercha C4-3 (Hastial Frontal con Celosías, z = 12.15 m)' },
  ];
  for (const t of c4Trusses) {
    const g = makeTruss({
      pLeft: [0.25, 3.04, t.z],
      pRight: [5.55, 3.04, t.z],
      pPeak: [2.9, 4.72, t.z],
      subdivisions: 3,
      material: mats.steelTrussMat,
    });
    register({
      id: t.id,
      phaseId: 7,
      name: t.label,
      layer: 'cerchas',
      group: g,
      explodeOffset: radialExplode(2.9, t.z, 1.45),
    });
  }

  {
    const g = new THREE.Group();
    g.add(makeBeam([2.9, 4.72, 9.6], [2.9, 4.72, 12.15], 0.1, 0.12, mats.steelRidgeMat));
    register({
      id: 'cumbrera-cuerpo4',
      phaseId: 7,
      name: 'Cumbrera Escalonada Frontal (x = 2.90 m, Y = 4.72 m, z = 9.60 → 12.15 m)',
      layer: 'cumbreras',
      group: g,
      explodeOffset: [-0.4, 2.25, 1.2],
    });
  }

  {
    const g = new THREE.Group();
    // Viga transversal de apoyo sobre columnas del porche (Eje 5) y faldón inferior
    g.add(makeBeam([-0.75, 2.65, 15.15], [6.25, 2.65, 15.15], 0.08, 0.09, mats.steelTrussMat));
    g.add(makeBeam([0.75, 3.52, 13.65], [4.75, 3.52, 13.65], 0.09, 0.1, mats.steelRidgeMat));
    // Limatesas frontales del porche (Esquina A-5 y esquina escalera)
    g.add(makeBeam([-0.75, 2.65, 15.15], [0.75, 3.52, 13.65], 0.1, 0.11, mats.hipMat));
    g.add(makeBeam([6.25, 2.65, 15.15], [4.75, 3.52, 13.65], 0.1, 0.11, mats.hipMat));
    // Pares intermedios del faldón del porche
    for (const px of [1.5, 2.75, 4.0]) {
      g.add(makeBeam([px, 3.52, 13.65], [px, 2.65, 15.15], 0.07, 0.075, mats.steelTrussMat));
    }
    // Pares de conexión del hastial (z = 12.15) hacia la viga del faldón (z = 13.65)
    g.add(makeBeam([0.75, 3.52, 12.15], [0.75, 3.52, 13.65], 0.075, 0.08, mats.steelTrussMat));
    g.add(makeBeam([4.75, 3.52, 12.15], [4.75, 3.52, 13.65], 0.075, 0.08, mats.steelTrussMat));
    g.add(makeBeam([0.25, 3.18, 12.15], [-0.75, 2.65, 13.65], 0.07, 0.075, mats.steelTrussMat));
    g.add(makeBeam([5.55, 3.18, 12.15], [6.25, 2.65, 13.65], 0.07, 0.075, mats.steelTrussMat));

    register({
      id: 'estructura-porche-limatesas',
      phaseId: 7,
      name: 'Estructura de Faldón y Limatesas Frontales del Porche (Eje 4 → Eje 5)',
      layer: 'limatesas',
      group: g,
      explodeOffset: [-0.6, 1.5, 1.9],
    });
  }

  // =========================================================================
  // FASE 8: CORREAS METÁLICAS TIPO C @ 0.70 m (Colocadas de Atrás -> Adelante)
  // =========================================================================
  {
    const g = new THREE.Group();
    const zPurlins = [-0.55, 0.25, 1.05, 1.85, 2.65, 3.45];
    for (const pz of zPurlins) {
      const t = (pz - (-0.75)) / (3.88 - (-0.75));
      const xStart = -0.75 + t * (0.85 - (-0.75));
      const xEnd = 11.05 - t * (11.05 - 9.45);
      const y = ROOF_PLANES.h1Rear(0, pz) + 0.05;
      g.add(makeBeam([xStart, y, pz], [xEnd, y, pz], 0.05, 0.08, mats.purlinMat));
    }
    register({
      id: 'correas-c1-posterior',
      phaseId: 8,
      name: 'Correas Tipo C @ 0.70 m · Faldón Posterior (Eje 1 → Cumbrera Eje 2)',
      layer: 'correas',
      group: g,
      explodeOffset: [0, 2.55, -1.3],
    });
  }

  {
    const g = new THREE.Group();
    const zFront = [4.35, 5.15, 5.95, 6.75, 7.55, 8.3];
    for (const pz of zFront) {
      const y = ROOF_PLANES.h1Front(0, pz) + 0.05;
      // Tramo Oeste (hasta limahoya izquierda)
      const xLimWest = 6.98 - pz;
      const xOuterWest = pz <= 6.91 ? 0.85 : -0.75 + (8.51 - pz);
      if (xLimWest - xOuterWest > 0.35 && pz < 7.73) {
        g.add(makeBeam([Math.max(xOuterWest, -0.75), y, pz], [xLimWest, y, pz], 0.05, 0.08, mats.purlinMat));
      }
      // Tramo Este (desde limahoya derecha hasta faldón/Cuerpo 3)
      const xLimEast = pz - 0.78;
      const xRightStop = pz < 5.345 ? 9.45 : pz < 7.195 ? 8.8 - (pz - 5.345) : 6.95;
      if (xRightStop - xLimEast > 0.35) {
        g.add(makeBeam([xLimEast, y, pz], [xRightStop, y, pz], 0.05, 0.08, mats.purlinMat));
      }
      // Tramo extremo Este más allá de Cuerpo 3
      if (pz >= 5.345) {
        const xC3East = 8.8 + (pz - 5.345);
        const xOuterEast = pz <= 6.91 ? 9.45 : 11.05 - (8.51 - pz);
        if (xOuterEast - xC3East > 0.35) {
          g.add(makeBeam([xC3East, y, pz], [xOuterEast, y, pz], 0.05, 0.08, mats.purlinMat));
        }
      }
    }
    // Correas de faldones laterales Oeste y Este
    for (const px of [-0.45, 0.15, 0.72]) {
      const t = (px - (-0.75)) / (0.85 - (-0.75));
      const z1 = -0.75 + t * 1.6;
      const z2 = 8.51 - t * 1.6;
      const y = ROOF_PLANES.h1WestSkirt(px, 0) + 0.05;
      g.add(makeBeam([px, y, z1], [px, y, z2], 0.05, 0.08, mats.purlinMat));
    }
    for (const px of [10.75, 10.15, 9.58]) {
      const t = (11.05 - px) / (11.05 - 9.45);
      const z1 = -0.75 + t * 1.6;
      const z2 = 8.51 - t * 1.6;
      const y = ROOF_PLANES.h1EastSkirt(px, 0) + 0.05;
      g.add(makeBeam([px, y, z1], [px, y, z2], 0.05, 0.08, mats.purlinMat));
    }
    register({
      id: 'correas-c1-delantero-y-laterales',
      phaseId: 8,
      name: 'Correas Tipo C @ 0.70 m · Faldón Delantero C1 y Faldones Laterales',
      layer: 'correas',
      group: g,
      explodeOffset: [0, 2.5, -0.2],
    });
  }

  {
    const g = new THREE.Group();
    const xOffsets = [0.65, 1.35, 2.05, 2.75, 3.45];
    for (const dx of xOffsets) {
      // Lado Oeste de C2
      const xW = 3.1 - dx;
      const zStartW = 3.88 + dx;
      const yW = ROOF_PLANES.h2West(xW, 0) + 0.05;
      if (zStartW < 9.8) {
        g.add(makeBeam([xW, yW, zStartW], [xW, yW, 9.8], 0.05, 0.08, mats.purlinMat));
      }
      // Lado Este de C2
      const xE = 3.1 + dx;
      const zStartE = 3.88 + dx;
      const yE = ROOF_PLANES.h2East(xE, 0) + 0.05;
      if (zStartE < 9.8) {
        g.add(makeBeam([xE, yE, zStartE], [xE, yE, 9.8], 0.05, 0.08, mats.purlinMat));
      }
    }
    register({
      id: 'correas-cuerpo2',
      phaseId: 8,
      name: 'Correas Tipo C @ 0.70 m · Nave Frontal Izquierda (Cuerpo 2)',
      layer: 'correas',
      group: g,
      explodeOffset: [-0.5, 2.55, 0.5],
    });
  }

  {
    const g = new THREE.Group();
    // Correas Cuerpo 3
    for (const dx of [0.5, 1.15, 1.75]) {
      const zStart = 5.345 + dx;
      const xW = 8.8 - dx;
      const xE = 8.8 + dx;
      g.add(makeBeam([xW, ROOF_PLANES.h3West(xW, 0) + 0.05, zStart], [xW, ROOF_PLANES.h3West(xW, 0) + 0.05, 11.4], 0.045, 0.075, mats.purlinMat));
      g.add(makeBeam([xE, ROOF_PLANES.h3East(xE, 0) + 0.05, zStart], [xE, ROOF_PLANES.h3East(xE, 0) + 0.05, 11.4], 0.045, 0.075, mats.purlinMat));
    }
    // Correas Cuerpo 4 y faldón de porche
    for (const dx of [0.55, 1.25, 1.95, 2.55]) {
      const xW = 2.9 - dx;
      const xE = 2.9 + dx;
      g.add(makeBeam([xW, ROOF_PLANES.h4West(xW, 0) + 0.05, 9.6], [xW, ROOF_PLANES.h4West(xW, 0) + 0.05, 12.15], 0.045, 0.075, mats.purlinMat));
      g.add(makeBeam([xE, ROOF_PLANES.h4East(xE, 0) + 0.05, 9.6], [xE, ROOF_PLANES.h4East(xE, 0) + 0.05, 12.15], 0.045, 0.075, mats.purlinMat));
    }
    for (const pz of [14.1, 14.75]) {
      const t = (15.15 - pz) / 1.5;
      const xL = -0.75 + t * 1.5;
      const xR = 6.25 - t * 1.5;
      const y = ROOF_PLANES.h4PorchFront(0, pz) + 0.05;
      g.add(makeBeam([xL, y, pz], [xR, y, pz], 0.045, 0.075, mats.purlinMat));
    }
    register({
      id: 'correas-c3-y-porche',
      phaseId: 8,
      name: 'Correas Tipo C @ 0.70 m · Hastial Derecho (C3) y Porche Escalonado (C4)',
      layer: 'correas',
      group: g,
      explodeOffset: [0.3, 2.45, 1.3],
    });
  }

  // =========================================================================
  // FASE 9: HASTIALES CON CELOSÍAS, CANALES DE LIMAHOYA Y CENEFAS PERIMETRALES
  // =========================================================================
  {
    const g = new THREE.Group();
    // Hastial Holandés Oeste (Cuerpo 1)
    g.add(makeGableWall({
      pLeft: [0.85, 3.53, 0.85],
      pRight: [0.85, 3.53, 6.91],
      pPeak: [0.85, 5.2, 3.88],
      mats,
    }));
    // Hastial Holandés Este (Cuerpo 1)
    g.add(makeGableWall({
      pLeft: [9.45, 3.53, 6.91],
      pRight: [9.45, 3.53, 0.85],
      pPeak: [9.45, 5.2, 3.88],
      mats,
    }));
    // Hastial Frontal Cuerpo 2 (escalón)
    g.add(makeGableWall({
      pLeft: [-0.75, 2.97, 9.8],
      pRight: [6.95, 2.97, 9.8],
      pPeak: [3.1, 5.2, 9.8],
      mats,
    }));
    // Hastial Frontal Cuerpo 3 (Derecho)
    g.add(makeGableWall({
      pLeft: [6.95, 3.28, 11.4],
      pRight: [10.65, 3.28, 11.4],
      pPeak: [8.8, 4.35, 11.4],
      mats,
    }));
    // Hastial Principal del Porche con dos celosías de ventilación (Cuerpo 4)
    g.add(makeGableWall({
      pLeft: [0.25, 3.22, 12.15],
      pRight: [5.55, 3.22, 12.15],
      pPeak: [2.9, 4.72, 12.15],
      mats,
      hasLouvers: true,
    }));

    register({
      id: 'hastiales-y-celosias',
      phaseId: 9,
      name: 'Cerramientos de Hastiales (Con Celosías de Ventilación en Porche)',
      layer: 'hastiales',
      group: g,
      explodeOffset: [0, 1.9, 0.8],
    });
  }

  {
    const g = new THREE.Group();
    // Cenefas de madera/acero en aleros perimetrales y botaguas de limahoyas
    g.add(makeBeam([-0.75, 2.6, -0.75], [11.05, 2.6, -0.75], 0.06, 0.16, mats.fasciaMat));
    g.add(makeBeam([-0.75, 2.6, -0.75], [-0.75, 2.6, 8.51], 0.06, 0.16, mats.fasciaMat));
    g.add(makeBeam([11.05, 2.6, -0.75], [11.05, 2.6, 8.51], 0.06, 0.16, mats.fasciaMat));
    g.add(makeBeam([-0.75, 2.6, 15.15], [6.25, 2.6, 15.15], 0.06, 0.16, mats.fasciaMat));
    g.add(makeBeam([-0.75, 2.6, 13.65], [-0.75, 2.6, 15.15], 0.06, 0.16, mats.fasciaMat));
    g.add(makeBeam([6.25, 2.6, 13.65], [6.25, 2.6, 15.15], 0.06, 0.16, mats.fasciaMat));
    // Bordes inclinados de hastiales (bargeboards)
    g.add(makeBeam([0.25, 3.22, 12.15], [2.9, 4.72, 12.15], 0.07, 0.14, mats.fasciaMat));
    g.add(makeBeam([5.55, 3.22, 12.15], [2.9, 4.72, 12.15], 0.07, 0.14, mats.fasciaMat));
    g.add(makeBeam([6.95, 3.28, 11.4], [8.8, 4.35, 11.4], 0.07, 0.14, mats.fasciaMat));
    g.add(makeBeam([10.65, 3.28, 11.4], [8.8, 4.35, 11.4], 0.07, 0.14, mats.fasciaMat));

    register({
      id: 'cenefas-y-botaguas',
      phaseId: 9,
      name: 'Cenefas Perimetrales de Aleros, Tapacanes y Botaguas de Limahoya',
      layer: 'hastiales',
      group: g,
      explodeOffset: [0, 1.3, 0.6],
    });
  }

  // =========================================================================
  // FASE 10: CUBIERTA DE TEJA ROJA (Colocada Paño a Paño desde Atrás -> Adelante)
  // =========================================================================
  const roofPanels = [
    {
      id: 'teja-c1-posterior',
      name: 'Cubierta Paño 1 · Faldón Posterior Principal (Eje 1 → Cumbrera Eje 2)',
      poly: [[-0.75, -0.75], [11.05, -0.75], [9.45, 0.85], [9.45, 3.88], [0.85, 3.88], [0.85, 0.85]],
      fn: ROOF_PLANES.h1Rear,
      explode: [0, 3.2, -1.6],
    },
    {
      id: 'teja-c1-oeste',
      name: 'Cubierta Paño 2 · Faldón Lateral Oeste (Alero A1–A3)',
      poly: [[-0.75, -0.75], [0.85, 0.85], [0.85, 6.91], [-0.75, 8.51]],
      fn: ROOF_PLANES.h1WestSkirt,
      explode: [-1.8, 2.7, -0.3],
    },
    {
      id: 'teja-c1-este',
      name: 'Cubierta Paño 3 · Faldón Lateral Este (Alero D1–D3)',
      poly: [[11.05, -0.75], [11.05, 8.51], [9.45, 6.91], [9.45, 0.85]],
      fn: ROOF_PLANES.h1EastSkirt,
      explode: [1.8, 2.7, -0.3],
    },
    {
      id: 'teja-c1-delantero-izq',
      name: 'Cubierta Paño 4 · Faldón Delantero C1 (Sector Oeste hasta Limahoya Izq.)',
      poly: [[0.85, 3.88], [3.1, 3.88], [-0.75, 7.73], [-0.75, 8.51], [0.85, 6.91]],
      fn: ROOF_PLANES.h1Front,
      explode: [-1.1, 3.1, -0.2],
    },
    {
      id: 'teja-c1-delantero-der',
      name: 'Cubierta Paño 5 · Faldón Delantero C1 (Sector Central-Este hasta Limahoyas)',
      poly: [[3.1, 3.88], [9.45, 3.88], [9.45, 6.91], [11.05, 8.51], [10.65, 7.195], [8.8, 5.345], [6.95, 7.195], [6.95, 7.73]],
      fn: ROOF_PLANES.h1Front,
      explode: [0.8, 3.1, -0.2],
    },
    {
      id: 'teja-c2-oeste',
      name: 'Cubierta Paño 6 · Nave Frontal Izquierda (Agua Oeste)',
      poly: [[3.1, 3.88], [3.1, 9.8], [-0.75, 9.8], [-0.75, 7.73]],
      fn: ROOF_PLANES.h2West,
      explode: [-1.2, 3.3, 0.6],
    },
    {
      id: 'teja-c2-este',
      name: 'Cubierta Paño 7 · Nave Frontal Izquierda (Agua Este)',
      poly: [[3.1, 3.88], [6.95, 7.73], [6.95, 9.8], [3.1, 9.8]],
      fn: ROOF_PLANES.h2East,
      explode: [0.3, 3.3, 0.6],
    },
    {
      id: 'teja-c3-oeste',
      name: 'Cubierta Paño 8 · Hastial Menor Derecho (Agua Oeste)',
      poly: [[8.8, 5.345], [8.8, 11.4], [6.95, 11.4], [6.95, 7.195]],
      fn: ROOF_PLANES.h3West,
      explode: [0.9, 3.0, 0.9],
    },
    {
      id: 'teja-c3-este',
      name: 'Cubierta Paño 9 · Hastial Menor Derecho (Agua Este)',
      poly: [[8.8, 5.345], [10.65, 7.195], [10.65, 11.4], [8.8, 11.4]],
      fn: ROOF_PLANES.h3East,
      explode: [1.7, 3.0, 0.9],
    },
    {
      id: 'teja-c4-hastial',
      name: 'Cubierta Paño 10 · Cubierta Superior del Porche Escalonado (A–C)',
      poly: [[0.25, 9.6], [2.9, 9.6], [2.9, 12.15], [0.25, 12.15]],
      fn: ROOF_PLANES.h4West,
      explode: [-0.9, 3.25, 1.4],
    },
    {
      id: 'teja-c4-hastial-este',
      name: 'Cubierta Paño 11 · Cubierta Superior del Porche Escalonado (Agua Este)',
      poly: [[2.9, 9.6], [5.55, 9.6], [5.55, 12.15], [2.9, 12.15]],
      fn: ROOF_PLANES.h4East,
      explode: [0.1, 3.25, 1.4],
    },
    {
      id: 'teja-porche-faldon',
      name: 'Cubierta Paño 12 · Faldón Frontal del Porche (Eje 4 → Alero Eje 5)',
      poly: [[-0.75, 13.65], [0.75, 13.65], [4.75, 13.65], [6.25, 13.65], [6.25, 15.15], [-0.75, 15.15]],
      fn: (x, z) => {
        if (x < 0.75 && z - 13.65 < 0.75 - x) return ROOF_PLANES.h4PorchWest(x, z);
        if (x > 4.75 && z - 13.65 < x - 4.75) return ROOF_PLANES.h4PorchEast(x, z);
        return ROOF_PLANES.h4PorchFront(x, z);
      },
      explode: [-0.4, 2.8, 2.1],
    },
  ];

  // Agregar dos alas pequeñas del faldón del porche para unión limpia debajo de las celosías
  for (const rp of roofPanels) {
    const g = new THREE.Group();
    const mesh = makeSlopedRoofPanel(rp.poly, rp.fn, 0.06, mats.tileMat);
    mesh.position.y += 0.1;
    g.add(mesh);

    if (rp.id === 'teja-porche-faldon') {
      // Alas laterales de unión entre z=12.15 y z=13.65 del porche
      const wingW = makeSlopedRoofPanel(
        [[-0.75, 12.15], [0.75, 12.15], [0.75, 13.65], [-0.75, 13.65]],
        ROOF_PLANES.h4PorchWest,
        0.06,
        mats.tileMat
      );
      wingW.position.y += 0.1;
      g.add(wingW);
      const wingE = makeSlopedRoofPanel(
        [[4.75, 12.15], [6.25, 12.15], [6.25, 13.65], [4.75, 13.65]],
        ROOF_PLANES.h4PorchEast,
        0.06,
        mats.tileMat
      );
      wingE.position.y += 0.1;
      g.add(wingE);
    }

    register({
      id: rp.id,
      phaseId: 10,
      name: rp.name,
      layer: 'cubierta',
      group: g,
      explodeOffset: rp.explode,
    });
  }

  // =========================================================================
  // FASE 11: CABALLETES Y REMATES IMPERMEABLES FINALES
  // =========================================================================
  {
    const g = new THREE.Group();
    const capOffset = 0.14;
    const capR = 0.11;
    const addCap = (p1, p2) => {
      const a = new THREE.Vector3(p1[0], p1[1] + capOffset, p1[2]);
      const b = new THREE.Vector3(p2[0], p2[1] + capOffset, p2[2]);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const geom = new THREE.CylinderGeometry(capR, capR, len, 10, 1, false, 0, Math.PI);
      geom.rotateX(Math.PI * 0.5);
      const mesh = new THREE.Mesh(geom, mats.ridgeCapMat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.lookAt(b);
      mesh.castShadow = true;
      g.add(mesh);
    };

    // Caballetes en cumbreras
    addCap([0.85, 5.2, 3.88], [9.45, 5.2, 3.88]);
    addCap([3.1, 5.2, 3.88], [3.1, 5.2, 9.8]);
    addCap([8.8, 4.35, 5.345], [8.8, 4.35, 11.4]);
    addCap([2.9, 4.72, 9.6], [2.9, 4.72, 12.15]);
    addCap([0.75, 3.52, 13.65], [4.75, 3.52, 13.65]);

    // Caballetes en todas las limatesas
    addCap([-0.75, ROOF_PLANES.h1Rear(-0.75, -0.75), -0.75], [0.85, ROOF_PLANES.h1Rear(0.85, 0.85), 0.85]);
    addCap([-0.75, ROOF_PLANES.h1Front(-0.75, 8.51), 8.51], [0.85, ROOF_PLANES.h1Front(0.85, 6.91), 6.91]);
    addCap([11.05, ROOF_PLANES.h1Rear(11.05, -0.75), -0.75], [9.45, ROOF_PLANES.h1Rear(9.45, 0.85), 0.85]);
    addCap([11.05, ROOF_PLANES.h1Front(11.05, 8.51), 8.51], [9.45, ROOF_PLANES.h1Front(9.45, 6.91), 6.91]);
    addCap([-0.75, 2.65, 15.15], [0.75, 3.52, 13.65]);
    addCap([6.25, 2.65, 15.15], [4.75, 3.52, 13.65]);

    register({
      id: 'remates-caballetes',
      phaseId: 11,
      name: 'Caballetes de Cumbreras, Limatesas y Sellado Impermeable Final',
      layer: 'remates',
      group: g,
      explodeOffset: [0, 3.85, 0],
    });
  }

  return { pieces, mats };
}
