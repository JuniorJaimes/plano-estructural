import * as THREE from 'three';

/**
 * Coordenadas base oficiales del proyecto (10.30 × 14.40 m, H = 3.00 m, 19 Columnas C1).
 * Incluye oficialmente la Columna 19 en (5.85, 14.40) con su zapata y riostra.
 */
export const E04_GRID = {
  X: { A: 0.0, B: 3.43, B5: 3.75, P19: 5.85, C: 6.87, D: 10.3 },
  Z: { 1: 0.0, 2: 3.88, 3: 7.76, 4: 11.65, 5: 14.4 },
  Y_WALL: 3.0,
  EAVE: 0.6,
};

const CENTER_X = 5.15;
const CENTER_Z = 7.2;

export const LAYER_COLORS = {
  azul: '#1D4ED8',
  naranja: '#EA580C',
  verde: '#059669',
};

function createTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#993443';
  ctx.fillRect(0, 0, 256, 256);

  const ribs = 14;
  const ribW = 256 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0.0, '#6a1e2a');
    grad.addColorStop(0.28, '#a63b4b');
    grad.addColorStop(0.5, '#c14d5d');
    grad.addColorStop(0.75, '#922e3d');
    grad.addColorStop(1.0, '#611924');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, 256);
  }

  const courses = 8;
  const courseH = 256 / courses;
  for (let j = 0; j < courses; j++) {
    const y = j * courseH;
    ctx.fillStyle = 'rgba(28, 6, 10, 0.42)';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255, 215, 220, 0.16)';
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
  ctx.fillStyle = '#efe5c8';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(135, 118, 86, 0.28)';
    ctx.fillRect(0, y, 128, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createE04Materials() {
  const tileTex = createTileTexture();
  const sidingTex = createSidingTexture();

  return {
    tileTex,
    sidingTex,
    azulMat: new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.34,
      metalness: 0.55,
    }),
    naranjaMat: new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.36,
      metalness: 0.45,
    }),
    verdeMat: new THREE.MeshStandardMaterial({
      color: 0x059669,
      roughness: 0.38,
      metalness: 0.45,
    }),
    plateMat: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.75,
    }),
    edgeMat: new THREE.LineBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.72,
    }),
    galvMat: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
      side: THREE.DoubleSide,
    }),
    concreteMat: new THREE.MeshStandardMaterial({
      color: 0xd6dce2,
      roughness: 0.9,
      metalness: 0.04,
    }),
    footingMat: new THREE.MeshStandardMaterial({
      color: 0xc1c8d0,
      roughness: 0.92,
      metalness: 0.04,
    }),
    gableMat: new THREE.MeshStandardMaterial({
      map: sidingTex,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    fasciaMat: new THREE.MeshStandardMaterial({
      color: 0x8f4e27,
      roughness: 0.66,
      metalness: 0.08,
    }),
    louverMat: new THREE.MeshStandardMaterial({
      color: 0xdfe4ea,
      roughness: 0.5,
      metalness: 0.25,
    }),
    tileMat: new THREE.MeshStandardMaterial({
      map: tileTex,
      roughness: 0.48,
      metalness: 0.12,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
    ridgeCapMat: new THREE.MeshStandardMaterial({
      color: 0x842432,
      roughness: 0.44,
      metalness: 0.18,
      transparent: true,
      opacity: 0.92,
    }),
  };
}

function addCadEdges(mesh, edgeMat, threshold = 20) {
  if (!edgeMat || !mesh || !mesh.geometry) return mesh;
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, threshold), edgeMat);
  line.userData.isCadEdge = true;
  line.renderOrder = (mesh.renderOrder || 0) + 1;
  mesh.add(line);
  return mesh;
}

function makeBeamMesh(p1, p2, widthH, heightV, material, renderOrder = 1, edgeMat = null, upVec = null) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.005) return null;

  const geom = new THREE.BoxGeometry(widthH, heightV, len);
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = renderOrder;

  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(mid);
  if (upVec) mesh.up.set(upVec[0], upVec[1], upVec[2]);
  mesh.lookAt(b);
  if (edgeMat) addCadEdges(mesh, edgeMat, 20);
  return mesh;
}

/**
 * Construye una barra 3D orientada y la registra simultáneamente en `barras3D`
 * segmentada físicamente en tramos comerciales <= 6.00 m para empalmes reales en obra.
 */
function createBarRecorder(barras3D, edgeMat = null) {
  let seq = 1;
  const MAX_BAR = 6.0;
  return function addStructuralBar({
    group,
    p1,
    p2,
    widthH,
    heightV,
    material,
    perfil,
    capa,
    etapa,
    colorHex,
    label,
    upVec = null,
  }) {
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const dz = p2[2] - p1[2];
    const totalLen = Math.hypot(dx, dy, dz);
    if (totalLen < 0.02) return;

    const totalParts = totalLen > MAX_BAR + 1e-4 ? Math.ceil(totalLen / MAX_BAR) : 1;
    const remainder = totalLen % MAX_BAR;
    // Evita puntas < 0.90 m y evita empalmes al centro de la luz (50/50):
    // cuando el sobrante es corto (ej. Limahoya C2 Oeste 6.12 m), deja un tramo final de 0.92 m cerca del apoyo/alero (5.20 + 0.92 m)
    const NEAR_SUPPORT_TAIL = 0.92;
    const useNearSupportSplit = totalParts > 1 && remainder > 1e-4 && remainder < NEAR_SUPPORT_TAIL;
    const segLengths = [];
    if (totalParts === 1) {
      segLengths.push(totalLen);
    } else if (useNearSupportSplit) {
      let rem = totalLen;
      for (let part = 1; part <= totalParts; part++) {
        if (part === totalParts - 1) {
          segLengths.push(rem - NEAR_SUPPORT_TAIL);
          rem = NEAR_SUPPORT_TAIL;
        } else if (part === totalParts) {
          segLengths.push(rem);
          rem = 0;
        } else {
          segLengths.push(MAX_BAR);
          rem -= MAX_BAR;
        }
      }
    } else {
      let rem = totalLen;
      for (let part = 1; part <= totalParts; part++) {
        const sl = rem > MAX_BAR + 1e-4 ? MAX_BAR : rem;
        segLengths.push(sl);
        rem -= sl;
      }
    }

    let covered = 0;
    for (let idx = 0; idx < segLengths.length; idx++) {
      const part = idx + 1;
      const segLen = segLengths[idx];
      if (segLen < 0.02) break;

      const t0 = covered / totalLen;
      const t1 = Math.min(1, (covered + segLen) / totalLen);
      const sp1 = [p1[0] + dx * t0, p1[1] + dy * t0, p1[2] + dz * t0];
      const sp2 = [p1[0] + dx * t1, p1[1] + dy * t1, p1[2] + dz * t1];

      const id = `B-${String(seq++).padStart(3, '0')}`;
      const segLabel = totalParts > 1 ? `${label} (tramo ${part}/${totalParts})` : label;
      const resolvedUp = upVec ? [upVec[0], upVec[1], upVec[2]] : [0, 1, 0];
      const mesh = makeBeamMesh(sp1, sp2, widthH, heightV, material, 1, edgeMat, resolvedUp);
      if (mesh) {
        mesh.userData.barId = id;
        group.add(mesh);
      }

      barras3D.push({
        id,
        pieceId: null,
        etapa,
        capa,
        perfil,
        colorHex,
        label: segLabel,
        p1: sp1,
        p2: sp2,
        length: Number(segLen.toFixed(4)),
        widthH,
        heightV,
        upVec: resolvedUp,
        mesh,
        basePos: mesh ? mesh.position.clone() : new THREE.Vector3(),
      });

      covered += segLen;
    }
  };
}

/**
 * Triangulación segura usando THREE.ShapeUtils.triangulateShape para polígonos convexos o cóncavos.
 */
function makeSlopedPanel(polyXZ, heightFn, thickness, material, slopeAxis = 'z', uvScale = 0.52, renderOrder = 2) {
  if (polyXZ.length < 3) return new THREE.Group();

  const contour2D = polyXZ.map(([x, z]) => new THREE.Vector2(x, z));
  const tris = THREE.ShapeUtils.triangulateShape(contour2D, []);
  if (!tris.length) return new THREE.Group();

  const count = polyXZ.length;
  const topVerts = [];
  const botVerts = [];
  const uvs = [];

  const [i0, i1, i2] = tris[0];
  const pA = new THREE.Vector3(polyXZ[i0][0], heightFn(polyXZ[i0][0], polyXZ[i0][1]), polyXZ[i0][1]);
  const pB = new THREE.Vector3(polyXZ[i1][0], heightFn(polyXZ[i1][0], polyXZ[i1][1]), polyXZ[i1][1]);
  const pC = new THREE.Vector3(polyXZ[i2][0], heightFn(polyXZ[i2][0], polyXZ[i2][1]), polyXZ[i2][1]);
  const n = new THREE.Vector3()
    .crossVectors(new THREE.Vector3().subVectors(pB, pA), new THREE.Vector3().subVectors(pC, pA))
    .normalize();
  if (n.y < 0) n.negate();

  for (let i = 0; i < count; i++) {
    const [x, z] = polyXZ[i];
    const y = heightFn(x, z);
    topVerts.push(x, y, z);
    botVerts.push(x - n.x * thickness, y - n.y * thickness, z - n.z * thickness);
    if (slopeAxis === 'x') {
      // Coordenadas UV longitudinales para lámina acanalada en pendiente X
      uvs.push(z * uvScale, x * uvScale);
    } else {
      uvs.push(x * uvScale, z * uvScale);
    }
  }

  const allPos = [...topVerts, ...botVerts];
  const allUvs = [...uvs, ...uvs];
  const indices = [];

  for (const [a, b, c] of tris) {
    const va = new THREE.Vector3(topVerts[a * 3], topVerts[a * 3 + 1], topVerts[a * 3 + 2]);
    const vb = new THREE.Vector3(topVerts[b * 3], topVerts[b * 3 + 1], topVerts[b * 3 + 2]);
    const vc = new THREE.Vector3(topVerts[c * 3], topVerts[c * 3 + 1], topVerts[c * 3 + 2]);
    const triN = new THREE.Vector3().crossVectors(
      new THREE.Vector3().subVectors(vb, va),
      new THREE.Vector3().subVectors(vc, va)
    );
    if (triN.y >= 0) {
      indices.push(a, b, c);
      indices.push(count + a, count + c, count + b);
    } else {
      indices.push(a, c, b);
      indices.push(count + a, count + b, count + c);
    }
  }

  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(i, count + i, next);
    indices.push(next, count + i, count + next);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(allUvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = renderOrder;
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
  if (peakH <= 0.05 || width <= 0.1) return group;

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
  wallMesh.renderOrder = 1;
  group.add(wallMesh);

  if (hasLouvers) {
    for (const side of [-1, 1]) {
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, Math.min(0.42, peakH * 0.45), thickness + 0.06),
        mats.louverMat
      );
      const localX = peakRelX + side * 0.34;
      const localY = peakH * 0.42;
      const worldPos = L.clone().addScaledVector(unitX, localX).add(new THREE.Vector3(0, localY, 0));
      louver.position.copy(worldPos);
      louver.quaternion.setFromRotationMatrix(basis);
      louver.renderOrder = 1;
      group.add(louver);
    }
  }

  return group;
}

/**
 * Crea burbujas A–D, 1–5 y cotas oficiales en estilo Plano CAD E-05 (incluye Columna 19 a 5.85 m y ΔH).
 */
export function createE04AxesAndDimensions({ deltaH = 1.5 } = {}) {
  const group = new THREE.Group();
  group.name = 'ejes-cotas-e04';

  const axisLineMat = new THREE.LineBasicMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.65,
  });
  const dimLineMat = new THREE.LineBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.85,
  });
  const ridgeLineMat = new THREE.LineBasicMaterial({
    color: 0xb91c1c,
    transparent: true,
    opacity: 0.9,
  });

  const makeLine = (p1, p2, mat) => {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...p1),
      new THREE.Vector3(...p2),
    ]);
    return new THREE.Line(geom, mat);
  };

  const makeBubbleSprite = (text, bg = '#ffffff', fg = '#0f172a') => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = 'bold 46px system-ui, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 67);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.92, 0.92, 1);
    return sp;
  };

  const makeDimTag = (text, bg = 'rgba(255, 255, 255, 0.96)', fg = '#0f172a', border = '#0f172a') => {
    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 268, 60, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = 'bold 30px system-ui, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 144, 42);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.05, 0.58, 1);
    return sp;
  };

  for (const [label, x] of [
    ['A', E04_GRID.X.A],
    ['B', E04_GRID.X.B],
    ['C', E04_GRID.X.C],
    ['D', E04_GRID.X.D],
  ]) {
    group.add(makeLine([x, 0.02, -2.5], [x, 0.02, 15.6], axisLineMat));
    const sp = makeBubbleSprite(label);
    sp.position.set(x, 0.6, -2.9);
    group.add(sp);
  }
  // Cotas X calculadas 100% dinámicamente desde E04_GRID
  const axisXs = [E04_GRID.X.A, E04_GRID.X.B, E04_GRID.X.C, E04_GRID.X.D];
  const totalSpanX = E04_GRID.X.D - E04_GRID.X.A;
  group.add(makeLine([E04_GRID.X.A, 0.25, -1.55], [E04_GRID.X.D, 0.25, -1.55], dimLineMat));
  for (let i = 0; i < axisXs.length - 1; i++) {
    const x0 = axisXs[i];
    const x1 = axisXs[i + 1];
    const t = makeDimTag(`${(x1 - x0).toFixed(2)} m`);
    t.position.set((x0 + x1) * 0.5, 0.52, -1.55);
    t.scale.set(1.45, 0.44, 1);
    group.add(t);
  }
  group.add(makeLine([E04_GRID.X.A, 0.25, -2.25], [E04_GRID.X.D, 0.25, -2.25], dimLineMat));
  const tagTotalX = makeDimTag(`${totalSpanX.toFixed(2)} m`);
  tagTotalX.position.set((E04_GRID.X.A + E04_GRID.X.D) * 0.5, 0.65, -2.35);
  group.add(tagTotalX);

  for (const [label, z] of [
    ['1', E04_GRID.Z[1]],
    ['2', E04_GRID.Z[2]],
    ['3', E04_GRID.Z[3]],
    ['4', E04_GRID.Z[4]],
    ['5', E04_GRID.Z[5]],
  ]) {
    group.add(makeLine([-1.6, 0.02, z], [14.1, 0.02, z], axisLineMat));
    const sp = makeBubbleSprite(label);
    sp.position.set(14.5, 0.55, z);
    group.add(sp);
  }

  // Cotas Z calculadas 100% dinámicamente desde E04_GRID
  const axisZs = [E04_GRID.Z[1], E04_GRID.Z[2], E04_GRID.Z[3], E04_GRID.Z[4], E04_GRID.Z[5]];
  const mainBodyLenZ = E04_GRID.Z[4] - E04_GRID.Z[1];
  const totalLenZ = E04_GRID.Z[5] - E04_GRID.Z[1];
  group.add(makeLine([12.15, 0.25, E04_GRID.Z[1]], [12.15, 0.25, E04_GRID.Z[5]], dimLineMat));
  for (let i = 0; i < axisZs.length - 1; i++) {
    const z0 = axisZs[i];
    const z1 = axisZs[i + 1];
    const t = makeDimTag(`${(z1 - z0).toFixed(2)} m`);
    t.position.set(12.15, 0.55, (z0 + z1) * 0.5);
    t.scale.set(1.45, 0.44, 1);
    group.add(t);
  }
  group.add(makeLine([13.05, 0.25, E04_GRID.Z[1]], [13.05, 0.25, E04_GRID.Z[4]], dimLineMat));
  const tag1165 = makeDimTag(`${mainBodyLenZ.toFixed(2)} m`);
  tag1165.position.set(13.05, 0.72, (E04_GRID.Z[1] + E04_GRID.Z[4]) * 0.5);
  tag1165.scale.set(1.6, 0.48, 1);
  group.add(tag1165);

  group.add(makeLine([13.8, 0.25, E04_GRID.Z[1]], [13.8, 0.25, E04_GRID.Z[5]], dimLineMat));
  const tag1440 = makeDimTag(`${totalLenZ.toFixed(2)} m`);
  tag1440.position.set(13.8, 0.95, (E04_GRID.Z[1] + E04_GRID.Z[5]) * 0.5);
  group.add(tag1440);

  // Cotas frontales calculadas dinámicamente desde E04_GRID (3.75 m, Col. 19 5.85 m, tramo derecho 4.45 m) y altura H = 3.00 m
  const porchLeftSpan = E04_GRID.X.B5 - E04_GRID.X.A;
  const frontRightSpan = E04_GRID.X.D - E04_GRID.X.P19; // 10.30 - 5.85 = 4.45 m (igual al Anillo Azul B-005)
  const tag375 = makeDimTag(`${porchLeftSpan.toFixed(2)} m`);
  tag375.position.set(porchLeftSpan * 0.5, 0.35, 15.35);
  group.add(tag375);

  const tagC19 = makeDimTag(`Col. 19 (${E04_GRID.X.P19.toFixed(2)} m)`, '#1d4ed8', '#ffffff', '#0f172a');
  tagC19.position.set(E04_GRID.X.P19, 0.65, 15.65);
  tagC19.scale.set(2.2, 0.62, 1);
  group.add(tagC19);

  const tagFrontRight = makeDimTag(`${frontRightSpan.toFixed(2)} m`);
  tagFrontRight.position.set((E04_GRID.X.P19 + E04_GRID.X.D) * 0.5, 0.35, 12.35);
  group.add(tagFrontRight);

  const tagH = makeDimTag(`H = ${E04_GRID.Y_WALL.toFixed(2)} m`, '#0f172a', '#f8fafc', '#0f172a');
  tagH.position.set(-0.95, 1.5, 14.4);
  group.add(tagH);

  // Cota roja técnica de altura de cumbrera sobre +3.00 m
  const slopePct = ((deltaH / 3.88) * 100).toFixed(1);
  group.add(makeLine([11.55, 3.0, 3.88], [11.55, 3.0 + deltaH, 3.88], ridgeLineMat));
  const tagRidge = makeDimTag(`CUMBRERA ${deltaH.toFixed(2)}m (${slopePct}%)`, '#ffffff', '#b91c1c', '#b91c1c');
  tagRidge.position.set(12.35, 3.0 + deltaH * 0.65, 3.88);
  tagRidge.scale.set(2.75, 0.6, 1);
  group.add(tagRidge);

  return group;
}

/**
 * Líneas guía de izaje temporales durante la animación de montaje.
 */
export function createHoistGuides() {
  const group = new THREE.Group();
  group.name = 'guias-izaje';

  const mat = new THREE.LineDashedMaterial({
    color: 0xf59e0b,
    dashSize: 0.28,
    gapSize: 0.16,
    transparent: true,
    opacity: 0.85,
  });

  const lines = [];
  for (let i = 0; i < 4; i++) {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const line = new THREE.Line(geom, mat);
    line.visible = false;
    group.add(line);
    lines.push(line);
  }

  return {
    group,
    update(piece, dropProgress, explodeOffsetVec) {
      if (!piece || dropProgress >= 0.985 || !piece.anchorPoints || piece.anchorPoints.length === 0) {
        for (const l of lines) l.visible = false;
        return;
      }
      const easeDrop = 1 - Math.pow(1 - dropProgress, 3);
      mat.opacity = Math.min(0.9, (1 - easeDrop) * 1.4);

      const curPos = piece.group.position;
      const targetPos = new THREE.Vector3(
        piece.basePos.x + explodeOffsetVec.x,
        piece.basePos.y + explodeOffsetVec.y,
        piece.basePos.z + explodeOffsetVec.z
      );

      for (let i = 0; i < lines.length; i++) {
        const anchor = piece.anchorPoints[i];
        if (!anchor) {
          lines[i].visible = false;
          continue;
        }
        const posAttr = lines[i].geometry.getAttribute('position');
        posAttr.setXYZ(0, curPos.x + anchor[0], curPos.y + anchor[1], curPos.z + anchor[2]);
        posAttr.setXYZ(1, targetPos.x + anchor[0], targetPos.y + anchor[1], targetPos.z + anchor[2]);
        posAttr.needsUpdate = true;
        lines[i].computeLineDistances();
        lines[i].visible = true;
      }
    },
    clear() {
      for (const l of lines) l.visible = false;
    },
  };
}

/**
 * Subdivide un rango entre alero y cumbrera garantizando paso sobre la pendiente real <= targetSpacing
 * e incluyendo siempre ambos bordes (cStart y cEnd).
 */
function subdivideSlope(cStart, cEnd, slopeM, targetSpacing) {
  const spanHoriz = Math.abs(cEnd - cStart);
  const spanIncl = spanHoriz * Math.hypot(1, slopeM);
  const n = Math.max(1, Math.ceil((spanIncl - 1e-6) / targetSpacing));
  const vals = [];
  for (let i = 0; i <= n; i++) {
    vals.push(cStart + ((cEnd - cStart) * i) / n);
  }
  return vals;
}

/**
 * Construye el modelo 3D paramétrico completo para CUBIERTA DE LÁMINA DIRECTA en 3 capas
 * (Azul 100×100, Naranja 80×40 de canto, Verde correas horizontales 80×40 de canto),
 * registrando todas las barras reales en `barras3D` para cómputo FFD exacto en barras de 6.00 m.
 */
export function buildE04RoofAssembly({ deltaH = 1.5, purlinSpacing = 0.85, rafterSpacing } = {}) {
  const effSpacing = Math.min(0.895, Math.max(0.45, purlinSpacing ?? rafterSpacing ?? 0.85));
  const mats = createE04Materials();
  const pieces = [];
  const barras3D = [];
  const rawAddBar = createBarRecorder(barras3D, mats.edgeMat);
  const barsById = new Map();
  const addBar = (barOpts) => {
    const prevCount = barras3D.length;
    rawAddBar(barOpts);
    for (let i = prevCount; i < barras3D.length; i++) {
      barsById.set(barras3D[i].id, barras3D[i]);
    }
  };

  // Estratigrafía vertical real para LÁMINA DIRECTA SOBRE CORREAS (0.00 cm colisión):
  // - Cabeza de 19 columnas C1 + viga corona: Y = 3.00 m
  // - Placas base A36 200×200×9.5 mm sobre columna 25×25 cm: Y = 3.00..3.01 m
  // - Anillo perimetral Azul 100×100×2.25 mm: centro Y_RING = 3.08 m, cara superior Y_RING_TOP = 3.13 m
  // - Cara superior común de cerchas/triángulos/ménsulas Naranjas 80×40 de canto (yTop): arranca sobre Y_RING_TOP = 3.13 m
  // - Correas horizontales continuas Verdes 80×40 de canto (normales al faldón vía upVec):
  //   su cara inferior descansa cara-contra-cara exactamente sobre yTop (0.00 cm penetración / 0.00 cm aire),
  //   recibiendo directamente encima la lámina metálica sin entablado de madera (@ <= 0.85 m en pendiente real).
  const Y_RING = 3.08;
  const Y_RING_TOP = 3.13; // cara superior del anillo azul 100×100 (3.08 + 0.05)
  const s = deltaH / 3.88; // pendiente base en nave principal (ej. 1.50 / 3.88 = 38.66%)
  const secS = Math.hypot(1, s);
  const Y0 = Y_RING_TOP + 0.08 * secS; // cara superior de cerchas naranjas en ejes de muro (= 3.2158 m para ΔH=1.50)
  const EAVE = E04_GRID.EAVE; // 0.60 m
  const Y_EAVE = Y0 - EAVE * s;

  // Helpers exactos de elevación de eje según perfil, normal al faldón y pendiente local (0 colisiones)
  const yOrange = (yTop, slopeM = s) => yTop - 0.04 * Math.hypot(1, slopeM); // 80×40 debajo de yTop
  const yGreenPurlin = (yTop, slopeM = s) => yTop + 0.04 * Math.hypot(1, slopeM); // 80×40 encima de yTop
  const yBlueHoriz = (yTop) => yTop - 0.05; // 100×100 horizontal enrasado arriba en yTop
  const yBlueSloped = (yTop, slopeM) => yTop - 0.05 * Math.hypot(1, slopeM); // 100×100 inclinado enrasado arriba en yTop
  const MIN_BAR_LEN = 0.4; // umbral mínimo de obra: elimina piezas < 40 cm

  const makeNormal = (nx, ny, nz) => {
    const L = Math.hypot(nx, ny, nz) || 1;
    return [nx / L, ny / L, nz / L];
  };

  // Ecuaciones exactas de la cara superior común de cubierta de los 4 volúmenes
  const Y1_RIDGE = Y0 + deltaH;
  const X1_GABLE_W = 0.7; // Hastial holandés Oeste remetido 1.30 m desde alero -0.60
  const X1_GABLE_E = 9.6; // Hastial holandés Este remetido 1.30 m desde alero 10.90
  const Y_DUTCH = Y0 + 0.7 * s;
  const h1Rear = (_x, z) => Y0 + s * z;
  const h1Front = (_x, z) => Y0 + s * (7.76 - z);
  const h1West = (x, _z) => Y0 + s * x;
  const h1East = (x, _z) => Y0 - s * (x - 10.3);

  // Eje central único compartido para Cumbrera C2 y Hastial/Porche (centro exacto de 0.00 a 5.85 m)
  const X_C2_PORCH_RIDGE = E04_GRID.X.P19 / 2; // 2.925 m (2.925 m a cada lado del porche)

  // Cuerpo 2: Cumbrera N-S en x = 2.925 m empalmada a ras con C1 (Y2 = Y1)
  const X2_RIDGE = X_C2_PORCH_RIDGE;
  const Y2_RIDGE = Y1_RIDGE;
  const Z2_APEX = 3.88;

  // Punto Triple exacto en Eje C (x = 6.87, z = 7.55): convergencia exacta de C1, C2 y C3 sobre h1Front
  const Y_TRIPLE = h1Front(E04_GRID.X.C, 7.55); // = Y0 + 0.21 * s

  // Pendientes reales de C2 Oeste (alero continuo en x = -0.60 m) y C2 Este (hacia canal Eje C x = 6.87 m)
  const dxC2W = X2_RIDGE + EAVE; // 3.525 m
  const dzC2W = 7.76 + EAVE - Z2_APEX; // 4.48 m
  const dxC2E = E04_GRID.X.C - X2_RIDGE; // 3.945 m
  const dzC2E = 7.55 - Z2_APEX; // 3.67 m
  const s2w = (Y2_RIDGE - Y_EAVE) / dxC2W;
  const s2e = (Y2_RIDGE - Y_TRIPLE) / dxC2E;
  const h2West = (x, _z) => Y2_RIDGE - s2w * (X2_RIDGE - x);
  const h2East = (x, _z) => Y2_RIDGE - s2e * (x - X2_RIDGE);

  // Cuerpo 3: Nave frontal derecha remetida (x = 6.87..10.35), cumbrera X3 = 8.61 m
  const X3_RIDGE = 8.61;
  const Y3_RIDGE = Y_TRIPLE + s * 1.74;
  const Z3_APEX = 5.81; // 7.55 - 1.74
  const h3West = (x, _z) => Y_TRIPLE + s * (x - 6.87);
  const h3East = (x, _z) => Y_TRIPLE + s * (10.35 - x);

  // Cuerpo 4: Porche centrado en X4_RIDGE = X2_RIDGE = 2.925 m y a la misma cota de altura que C2 (Y4 = Y2 = Y1)
  const X4_RIDGE = X_C2_PORCH_RIDGE;
  const Y4_RIDGE = Y2_RIDGE;
  const X4_APRON_W = 0.75;
  const X4_APRON_E = 5.1;
  const Z4_FACE = 13.65;
  const Y_APRON = Y_EAVE + 1.35 * s; // = Y0 + 0.75 * s
  const s4Upper = (Y4_RIDGE - Y_APRON) / (X4_RIDGE - X4_APRON_W);
  const h4WestUpper = (x, _z) => Y_APRON + s4Upper * (x - X4_APRON_W);
  const h4EastUpper = (x, _z) => Y_APRON + s4Upper * (X4_APRON_E - x);
  const h4ApronSideW = (x, _z) => Y_EAVE + s * (x + EAVE);
  const h4ApronSideE = (x, _z) => Y_EAVE + s * (5.85 + EAVE - x);
  const h4ApronFront = (_x, z) => Y_EAVE + s * (14.4 + EAVE - z);

  // Pendientes 3D reales y ángulos en planta de las 4 limahoyas y limatesas (sin hardcodear 45° en C2)
  const sValley45 = s / Math.SQRT2;
  const sValleyC2W = (Y2_RIDGE - Y_EAVE) / Math.hypot(dxC2W, dzC2W);
  const sValleyC2E = (Y2_RIDGE - Y_TRIPLE) / Math.hypot(dxC2E, dzC2E);
  const planAngleC2WDeg = Number(((Math.atan2(dzC2W, dxC2W) * 180) / Math.PI).toFixed(2));
  const planAngleC2EDeg = Number(((Math.atan2(dzC2E, dxC2E) * 180) / Math.PI).toFixed(2));

  // Coordenadas derivadas de intersección exacta C2 Oeste (h1Front == h2West) y C1 Oeste en x=0.70
  const C2W_Z_AT_GABLE = 3.88 + (s2w / s) * (X2_RIDGE - X1_GABLE_W);
  const Y_C2W_AT_GABLE = h2West(X1_GABLE_W, 0);

  const register = ({
    id,
    stageId,
    name,
    layer,
    group,
    explodeOffset,
    entryOffset = [0, 2.8, 0],
    anchorPoints = [],
  }) => {
    group.name = id;
    const basePos = group.position.clone();
    group.userData.pieceId = id;
    group.userData.stageId = stageId;
    group.userData.layer = layer;
    group.userData.basePos = basePos;
    group.userData.explodeOffset = new THREE.Vector3(...explodeOffset);
    group.userData.entryOffset = new THREE.Vector3(...entryOffset);

    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.pieceId = id;
        child.userData.layer = layer;
        if (child.userData.barId && barsById.has(child.userData.barId)) {
          barsById.get(child.userData.barId).pieceId = id;
        }
      }
    });

    pieces.push({
      id,
      stageId,
      name,
      layer,
      group,
      basePos,
      explodeOffset: group.userData.explodeOffset,
      entryOffset: group.userData.entryOffset,
      anchorPoints,
    });
  };

  const radialExplode = (cx, cz, yLift, scale = 0.22) => [
    (cx - CENTER_X) * scale,
    yLift,
    (cz - CENTER_Z) * scale,
  ];

  // Las 19 columnas oficiales (16 principales + A5, B5 y Columna 19 en 5.85, 14.40)
  const colPositions = [
    [0.0, 0.0], [3.43, 0.0], [6.87, 0.0], [10.3, 0.0],
    [0.0, 3.88], [3.43, 3.88], [6.87, 3.88], [10.3, 3.88],
    [0.0, 7.76], [3.43, 7.76], [6.87, 7.76], [10.3, 7.76],
    [0.0, 11.65], [3.43, 11.65], [6.87, 11.65], [10.3, 11.65],
    [0.0, 14.4], [3.75, 14.4], [5.85, 14.4], // Columna 19 oficial
  ];

  // =========================================================================
  // ETAPA 0: CIMENTACIÓN (19 ZAPATAS + RIOSTRAS) Y 19 COLUMNAS + VIGA CORONA
  // =========================================================================
  {
    const g = new THREE.Group();
    const padGeom = new THREE.BoxGeometry(1.0, 0.26, 1.0);
    for (const [cx, cz] of colPositions) {
      const pad = new THREE.Mesh(padGeom, mats.footingMat);
      pad.position.set(cx, -0.13, cz);
      pad.receiveShadow = true;
      addCadEdges(pad, mats.edgeMat, 25);
      g.add(pad);
    }

    // Vigas de riostra enlazando toda la grilla y la Columna 19
    for (const z of [0.0, 3.88, 7.76, 11.65]) {
      const m = makeBeamMesh([0, 0.125, z], [10.3, 0.125, z], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat);
      if (m) g.add(m);
    }
    g.add(makeBeamMesh([0, 0.125, 14.4], [5.85, 0.125, 14.4], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat));
    for (const x of [0, 3.43, 6.87, 10.3]) {
      g.add(makeBeamMesh([x, 0.125, 0], [x, 0.125, 11.65], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat));
    }
    g.add(makeBeamMesh([0, 0.125, 11.65], [0, 0.125, 14.4], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat));
    g.add(makeBeamMesh([3.75, 0.125, 11.65], [3.75, 0.125, 14.4], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat));
    g.add(makeBeamMesh([5.85, 0.125, 11.65], [5.85, 0.125, 14.4], 0.25, 0.25, mats.footingMat, 0, mats.edgeMat));

    register({
      id: 'base-cimentacion-19',
      stageId: 0,
      name: '19 Zapatas Aisladas y Vigas de Riostra (Incluye Columna 19 a 5.85 m)',
      layer: 'base',
      group: g,
      explodeOffset: [0, -0.95, 0],
      entryOffset: [0, 1.3, 0],
      anchorPoints: [[0, 0.2, 0], [10.3, 0.2, 0], [5.85, 0.2, 14.4]],
    });
  }

  {
    const g = new THREE.Group();
    const colGeom = new THREE.BoxGeometry(0.25, 3.0, 0.25);
    for (const [cx, cz] of colPositions) {
      const col = new THREE.Mesh(colGeom, mats.concreteMat);
      col.position.set(cx, 1.5, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      col.renderOrder = 0;
      addCadEdges(col, mats.edgeMat, 25);
      g.add(col);
    }

    // Viga corona continua enlazando las 19 cabezas de columna a nivel +3.00 m
    for (const z of [0.0, 3.88, 7.76, 11.65]) {
      g.add(makeBeamMesh([0, 2.9, z], [10.3, 2.9, z], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));
    }
    g.add(makeBeamMesh([0, 2.9, 14.4], [5.85, 2.9, 14.4], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));
    for (const x of [0, 3.43, 6.87, 10.3]) {
      g.add(makeBeamMesh([x, 2.9, 0], [x, 2.9, 11.65], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));
    }
    g.add(makeBeamMesh([0, 2.9, 11.65], [0, 2.9, 14.4], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));
    g.add(makeBeamMesh([3.75, 2.9, 11.65], [3.75, 2.9, 14.4], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));
    g.add(makeBeamMesh([5.85, 2.9, 11.65], [5.85, 2.9, 14.4], 0.24, 0.2, mats.concreteMat, 0, mats.edgeMat));

    register({
      id: 'base-columnas-vigas-19',
      stageId: 0,
      name: '19 Columnas C1 (H = 3.00 m) y Viga Corona Continua',
      layer: 'base',
      group: g,
      explodeOffset: [0, -0.5, 0],
      entryOffset: [0, 1.9, 0],
      anchorPoints: [[0, 3.0, 0], [10.3, 3.0, 0], [5.85, 3.0, 14.4]],
    });
  }

  // =========================================================================
  // ETAPA 1: ANILLO PERIMETRAL AZUL 100×100×2.25 mm + PLACAS BASE 200×200×9.5 mm
  // =========================================================================
  {
    const g = new THREE.Group();
    // Placa base real 200×200×9.5 mm (3/8") centrada en cada columna C1 de 25×25 cm (holgura 2.5 cm/lado)
    const plateGeom = new THREE.BoxGeometry(0.2, 0.01, 0.2);
    for (const [cx, cz] of colPositions) {
      const plate = new THREE.Mesh(plateGeom, mats.plateMat);
      plate.position.set(cx, 3.005, cz);
      plate.renderOrder = 1;
      addCadEdges(plate, mats.edgeMat, 25);
      g.add(plate);
    }

    const perimeterSegments = [
      [[0.0, Y_RING, 0.0], [10.3, Y_RING, 0.0], 'Anillo Posterior Eje 1 (A1->D1)'],
      [[10.3, Y_RING, 0.0], [10.3, Y_RING, 11.65], 'Anillo Lateral Este Eje D (D1->D4)'],
      [[10.3, Y_RING, 11.65], [5.85, Y_RING, 11.65], 'Anillo Frontal Derecho Eje 4 (D4->P19)'],
      [[5.85, Y_RING, 11.65], [5.85, Y_RING, 14.4], 'Anillo Lateral Derecho Porche (Eje 4->Col.19)'],
      [[5.85, Y_RING, 14.4], [0.0, Y_RING, 14.4], 'Anillo Frontal Porche Eje 5 (Col.19->A5)'],
      [[0.0, Y_RING, 14.4], [0.0, Y_RING, 0.0], 'Anillo Lateral Oeste Eje A (A5->A1)'],
    ];
    for (const [p1, p2, label] of perimeterSegments) {
      addBar({
        group: g,
        p1,
        p2,
        widthH: 0.1,
        heightV: 0.1,
        material: mats.azulMat,
        perfil: '100x100x2.25',
        capa: 'azul',
        etapa: 1,
        colorHex: LAYER_COLORS.azul,
        label,
      });
    }

    register({
      id: 'anillo-perimetral-azul',
      stageId: 1,
      name: 'Anillo Perimetral Azul 100×100×2.25 mm y Placas Base 3/8"',
      layer: 'azul',
      group: g,
      explodeOffset: [0, 0.9, 0],
      entryOffset: [0, 2.2, 0],
      anchorPoints: [[0, 3.08, 0], [10.3, 3.08, 0], [5.85, 3.08, 14.4]],
    });
  }

  // =========================================================================
  // ETAPA 2: TRIÁNGULOS NARANJAS 80×40 (DE CANTO) SOLO SOBRE COLUMNAS
  //          + CUMBRERA PRINCIPAL Y 4 LIMAHOYAS AZULES 100×100
  // =========================================================================
  const buildMainC1Triangle = (id, x, colLabel) => {
    const g = new THREE.Group();
    const yBase = Y_RING;
    const pBack = [x, yBase, 0.0];
    // Tirante continuo hasta Eje 3 (z = 7.76 sobre Columna C3); la Viga de Canal Azul está 16.5 cm arriba (0 solape)
    const pFront = [x, yBase, 7.76];

    const opts = {
      group: g,
      widthH: 0.04, // DE CANTO: 4 cm horizontal × 8 cm vertical
      heightV: 0.08,
      material: mats.naranjaMat,
      perfil: '80x40x2.0',
      capa: 'naranja',
      etapa: 2,
      colorHex: LAYER_COLORS.naranja,
    };

    if (x === 0.0 || x === 10.3) {
      // En Ejes exteriores A y D el techo tiene faldón holandés remetido (hastial en 0.70 / 9.60)
      const xIn = x === 0.0 ? X1_GABLE_W : X1_GABLE_E;
      const pPeakIn = [xIn, yOrange(Y1_RIDGE, s), 3.88];
      const pTopB = [xIn, yOrange(Y_DUTCH, s), 0.7];
      const pTopF =
        x === 0.0
          ? [xIn, yOrange(Y_C2W_AT_GABLE, s), C2W_Z_AT_GABLE]
          : [xIn, yOrange(Y_DUTCH, s), 7.06];
      const yBaseMid = pTopB[1] + (pTopF[1] - pTopB[1]) * ((3.88 - 0.7) / (pTopF[2] - 0.7));
      addBar({ ...opts, p1: pTopB, p2: pTopF, label: `Base Hastial Holandés C1-${colLabel}` });
      addBar({ ...opts, p1: pPeakIn, p2: pTopB, label: `Par Trasero Holandés C1-${colLabel}` });
      addBar({ ...opts, p1: pPeakIn, p2: pTopF, label: `Par Delantero Holandés C1-${colLabel}` });
      addBar({ ...opts, p1: [xIn, yBaseMid, 3.88], p2: pPeakIn, label: `Pendolón Holandés C1-${colLabel}` });
      // Escuadra de apoyo desde columna A2 / D2 hacia base de hastial + tornapunta interior en plano xIn
      addBar({ ...opts, p1: [x, yBase, 3.88], p2: [xIn, yBaseMid, 3.88], label: `Puntal Apoyo Eje ${colLabel}2` });
      addBar({
        ...opts,
        p1: [xIn, yBaseMid, 3.88],
        p2: [xIn, (pPeakIn[1] + pTopB[1]) / 2, (3.88 + 0.7) / 2],
        label: `Tornapunta Eje ${colLabel}2`,
      });

      register({
        id,
        stageId: 2,
        name: `Marco Holandés Naranja Eje ${colLabel} (80×40 de canto sobre columnas)`,
        layer: 'naranja',
        group: g,
        explodeOffset: [0, 1.5, -0.9],
        entryOffset: [0, 3.1, -0.4],
        anchorPoints: [pBack, pPeakIn, pFront],
      });
      return;
    }

    const pPeak = [x, yOrange(Y1_RIDGE, s), 3.88];
    const pEaveBack = [x, yOrange(Y_EAVE, s), -EAVE];
    const zEndFront = x < 6.87 ? x + 0.68 : 14.42 - x;
    const pFrontCut = [x, yOrange(h1Front(x, zEndFront), s), zEndFront];
    const frontHypLen = Math.hypot(
      pFrontCut[0] - pPeak[0],
      pFrontCut[1] - pPeak[1],
      pFrontCut[2] - pPeak[2]
    );

    // Tirante horizontal continuo sobre columnas Eje 1–2–3 (recortado a z=7.55 en Eje C)
    addBar({ ...opts, p1: pBack, p2: pFront, label: `Tirante Triángulo C1-${colLabel}` });
    // Hipotenusa trasera con prolongación alero 0.60 m (cara inferior a 3.13 m sobre anillo azul)
    addBar({ ...opts, p1: pPeak, p2: pEaveBack, label: `Hipotenusa Trasera C1-${colLabel}` });
    // Hipotenusa delantera solo si supera umbral mínimo de 0.40 m (elimina muñón degenerado de 24.7 cm en C1-B)
    if (frontHypLen >= MIN_BAR_LEN) {
      addBar({ ...opts, p1: pPeak, p2: pFrontCut, label: `Hipotenusa Delantera C1-${colLabel}` });
    }
    // Pendolón vertical central (sobre columna Eje 2) y diagonales básicas
    addBar({ ...opts, p1: [x, yBase, 3.88], p2: pPeak, label: `Pendolón Central C1-${colLabel}` });
    addBar({
      ...opts,
      p1: [x, yBase, 1.94],
      p2: [x, yOrange(h1Rear(x, 1.94), s), 1.94],
      label: `Montante Trasero C1-${colLabel}`,
    });
    addBar({
      ...opts,
      p1: [x, yBase, 3.88],
      p2: [x, yOrange(h1Rear(x, 1.94), s), 1.94],
      label: `Diagonal Trasera C1-${colLabel}`,
    });
    if (zEndFront > 5.7) {
      addBar({
        ...opts,
        p1: [x, yBase, 5.4],
        p2: [x, yOrange(h1Front(x, 5.4), s), 5.4],
        label: `Montante Delantero C1-${colLabel}`,
      });
      addBar({
        ...opts,
        p1: [x, yBase, 3.88],
        p2: [x, yOrange(h1Front(x, 5.4), s), 5.4],
        label: `Diagonal Delantera C1-${colLabel}`,
      });
    }

    register({
      id,
      stageId: 2,
      name: `Triángulo Naranja Eje ${colLabel} (80×40×2.0 de canto sobre columnas)`,
      layer: 'naranja',
      group: g,
      explodeOffset: [0, 1.5, -0.9],
      entryOffset: [0, 3.1, -0.4],
      anchorPoints: [pBack, pPeak, pFront],
    });
  };

  buildMainC1Triangle('triangulo-c1-a', 0.0, 'A');
  buildMainC1Triangle('triangulo-c1-b', 3.43, 'B');
  buildMainC1Triangle('triangulo-c1-c', 6.87, 'C');
  buildMainC1Triangle('triangulo-c1-d', 10.3, 'D');

  // Cumbrera principal Azul 100×100 (enrasada arriba) + 3 limatesas holandesas Naranja 80×40 (NW, NE, SE)
  {
    const g = new THREE.Group();
    addBar({
      group: g,
      p1: [X1_GABLE_W, yBlueHoriz(Y1_RIDGE), 3.88],
      p2: [X1_GABLE_E, yBlueHoriz(Y1_RIDGE), 3.88],
      widthH: 0.1,
      heightV: 0.1,
      material: mats.azulMat,
      perfil: '100x100x2.25',
      capa: 'azul',
      etapa: 2,
      colorHex: LAYER_COLORS.azul,
      label: 'Cumbrera Principal E-W (Eje 2, hastiales holandeses)',
    });

    const c1Hips = [
      [[-EAVE + 0.058, yOrange(Y_EAVE + 0.058 * s, sValley45), -EAVE + 0.058], [X1_GABLE_W, yOrange(Y_DUTCH, sValley45), 0.7], 'Limatesa Holandesa NW (A1->0.70)'],
      [[10.3 + EAVE - 0.058, yOrange(Y_EAVE + 0.058 * s, sValley45), -EAVE + 0.058], [X1_GABLE_E, yOrange(Y_DUTCH, sValley45), 0.7], 'Limatesa Holandesa NE (D1->9.60)'],
      [[10.3 + EAVE - 0.058, yOrange(Y_EAVE + 0.058 * s, sValley45), 7.76 + EAVE - 0.058], [X1_GABLE_E, yOrange(Y_DUTCH, sValley45), 7.06], 'Limatesa Holandesa SE (D3->9.60)'],
    ];
    for (const [p1, p2, label] of c1Hips) {
      addBar({
        group: g,
        p1,
        p2,
        widthH: 0.04,
        heightV: 0.08,
        material: mats.naranjaMat,
        perfil: '80x40x2.0',
        capa: 'naranja',
        etapa: 2,
        colorHex: LAYER_COLORS.naranja,
        label,
      });
    }

    register({
      id: 'cumbrera-principal-azul',
      stageId: 2,
      name: 'Cumbrera Principal Azul (100×100 · 8.90 m) y Limatesas Holandesas',
      layer: 'azul',
      group: g,
      explodeOffset: [0, 2.2, -1.0],
      entryOffset: [0, 3.5, 0],
      anchorPoints: [[X1_GABLE_W, Y1_RIDGE, 3.88], [5.15, Y1_RIDGE, 3.88], [X1_GABLE_E, Y1_RIDGE, 3.88]],
    });
  }

  // 4 Limahoyas Azules 100×100 (enrasadas arriba) + Viga de canal Eje C (C3->C4)
  {
    const g = new THREE.Group();
    const yTripleBlue45 = yBlueSloped(Y_TRIPLE, sValley45);
    const valleys = [
      [
        [X2_RIDGE, yBlueSloped(Y2_RIDGE, sValleyC2W), Z2_APEX],
        [-EAVE, yBlueSloped(Y_EAVE, sValleyC2W), 7.76 + EAVE],
        `Limahoya C2 Oeste (${planAngleC2WDeg}° desde X2=${X2_RIDGE.toFixed(3)} a alero SW)`,
      ],
      [
        [X2_RIDGE, yBlueSloped(Y2_RIDGE, sValleyC2E), Z2_APEX],
        [6.87, yBlueSloped(Y_TRIPLE, sValleyC2E), 7.55],
        `Limahoya C2 Este (${planAngleC2EDeg}° hacia Punto Triple C3)`,
      ],
      [
        [X3_RIDGE, yBlueSloped(Y3_RIDGE, sValley45), Z3_APEX],
        [6.87, yTripleBlue45, 7.55],
        'Limahoya C3 Oeste (45.00° hacia Punto Triple C3)',
      ],
      [
        [X3_RIDGE, yBlueSloped(Y3_RIDGE, sValley45), Z3_APEX],
        [10.35, yTripleBlue45, 7.55],
        'Limahoya C3 Este (45.00° hacia alero x=10.35)',
      ],
      [
        [6.87, yBlueHoriz(Y_TRIPLE), 7.55],
        [6.87, yBlueHoriz(Y_TRIPLE), 11.65],
        'Viga de Canal Eje C (Punto Triple->C4)',
      ],
    ];
    for (const [p1, p2, label] of valleys) {
      addBar({
        group: g,
        p1,
        p2,
        widthH: 0.1,
        heightV: 0.1,
        material: mats.azulMat,
        perfil: '100x100x2.25',
        capa: 'azul',
        etapa: 2,
        colorHex: LAYER_COLORS.azul,
        label,
      });
    }

    register({
      id: 'limahoyas-azules-45',
      stageId: 2,
      name: '4 Limahoyas Azules 100×100 (Punto Triple 7.55 m) y Viga Canal',
      layer: 'azul',
      group: g,
      explodeOffset: [0, 2.0, 0.2],
      entryOffset: [0, 3.2, 0.3],
      anchorPoints: [[X2_RIDGE, Y2_RIDGE, Z2_APEX], [6.87, Y_TRIPLE, 7.55], [X3_RIDGE, Y3_RIDGE, Z3_APEX]],
    });
  }

  // Triángulos Naranjas C2 (Eje 3 y Eje 4) y C3 (Eje 3 y Eje 4) + Cumbreras Secundarias
  {
    const g = new THREE.Group();
    const opts = {
      group: g,
      widthH: 0.04,
      heightV: 0.08,
      material: mats.naranjaMat,
      perfil: '80x40x2.0',
      capa: 'naranja',
      etapa: 2,
      colorHex: LAYER_COLORS.naranja,
    };

    // Triángulos C2 sobre Eje 3 (z=7.76) y Eje 4 (z=11.65), centrados en X2_RIDGE = 2.925 m
    const xDiagC2W = X2_RIDGE * 0.5;
    const xDiagC2E = (X2_RIDGE + E04_GRID.X.C) * 0.5;
    for (const [tz, tag] of [
      [7.76, 'Eje 3'],
      [11.65, 'Eje 4'],
    ]) {
      const pL = [0.0, Y_RING, tz];
      const pR = [6.87, yOrange(Y_TRIPLE, s2e), tz];
      const pPw = [X2_RIDGE, yOrange(Y2_RIDGE, s2w), tz];
      const pPe = [X2_RIDGE, yOrange(Y2_RIDGE, s2e), tz];
      const pLEave = [-EAVE, yOrange(Y_EAVE, s2w), tz];
      // En Eje 4, el Anillo Azul 100×100 ya cubre x = 5.85..10.30 -> el tirante naranja C2 termina en x = 5.85 (cero solape)
      const xTieEnd = tz === 11.65 ? E04_GRID.X.P19 : 6.87;
      const xWestEnd = tz > 8.36 ? -EAVE : X2_RIDGE - (tz - 3.88) * (s / s2w);
      addBar({ ...opts, p1: pL, p2: [xTieEnd, Y_RING, tz], label: `Tirante Triángulo C2 ${tag}` });
      addBar({
        ...opts,
        p1: pPw,
        p2: tz > 8.36 ? pLEave : [xWestEnd, yOrange(h2West(xWestEnd), s2w), tz],
        label: `Hipotenusa Oeste C2 ${tag}`,
      });
      addBar({ ...opts, p1: pPe, p2: pR, label: `Hipotenusa Este C2 ${tag}` });
      addBar({ ...opts, p1: [X2_RIDGE, Y_RING, tz], p2: pPe, label: `Pendolón C2 ${tag}` });
      addBar({ ...opts, p1: [xDiagC2W, Y_RING, tz], p2: pPw, label: `Diagonal Oeste C2 ${tag}` });
      addBar({ ...opts, p1: [xDiagC2E, Y_RING, tz], p2: pPe, label: `Diagonal Este C2 ${tag}` });
    }
    addBar({
      ...opts,
      p1: [X2_RIDGE, yOrange(Y2_RIDGE, 0), Z2_APEX],
      p2: [X2_RIDGE, yOrange(Y2_RIDGE, 0), 11.65],
      label: `Cumbrera Secundaria C2 (N-S, x=${X2_RIDGE.toFixed(3)} empalmada a ras con C1)`,
    });

    // Triángulos C3 sobre Eje 3 (z=7.76) y Eje 4 (z=11.65)
    for (const [tz, tag] of [
      [7.76, 'Eje 3'],
      [11.65, 'Eje 4'],
    ]) {
      const pL = [6.87, yOrange(Y_TRIPLE, s), tz];
      const pP = [X3_RIDGE, yOrange(Y3_RIDGE, s), tz];
      const pREave = [10.35, yOrange(Y_TRIPLE, s), tz];
      // En Eje 4 (z=11.65) ya existe el Anillo Azul 100×100 (x=5.85..10.30) actuando como tirante -> no duplicar tirante naranja
      if (tz !== 11.65) {
        addBar({ ...opts, p1: [6.87, Y_RING, tz], p2: [10.3, Y_RING, tz], label: `Tirante Triángulo C3 ${tag}` });
      }
      addBar({ ...opts, p1: pP, p2: pL, label: `Hipotenusa Oeste C3 ${tag}` });
      addBar({ ...opts, p1: pP, p2: pREave, label: `Hipotenusa Este C3 ${tag}` });
      addBar({ ...opts, p1: [X3_RIDGE, Y_RING, tz], p2: pP, label: `Pendolón C3 ${tag}` });
    }
    addBar({
      ...opts,
      p1: [X3_RIDGE, yOrange(Y3_RIDGE, 0), Z3_APEX],
      p2: [X3_RIDGE, yOrange(Y3_RIDGE, 0), 11.65],
      label: 'Cumbrera Secundaria C3 (Zona C-D, hasta Eje 4)',
    });

    register({
      id: 'triangulos-c2-c3',
      stageId: 2,
      name: 'Triángulos Naranjas C2/C3 sobre Ejes 3–4 y Cumbreras Secundarias',
      layer: 'naranja',
      group: g,
      explodeOffset: [0, 1.65, 0.6],
      entryOffset: [0, 3.0, 0.5],
      anchorPoints: [[X2_RIDGE, Y2_RIDGE, 11.65], [X3_RIDGE, Y3_RIDGE, 11.65]],
    });
  }

  // Triángulo Naranja del Porche sobre Eje 4–5 (A5–B5–Columna 19) + Cumbrera C4 + Faldón Frontal 4B
  {
    const g = new THREE.Group();
    const opts = {
      group: g,
      widthH: 0.04,
      heightV: 0.08,
      material: mats.naranjaMat,
      perfil: '80x40x2.0',
      capa: 'naranja',
      etapa: 2,
      colorHex: LAYER_COLORS.naranja,
    };

    const pL = [0.0, Y_RING, 14.4];
    const pR = [5.85, Y_RING, 14.4];
    const yApronOr = yOrange(Y_APRON, s);
    const yApronUp = yOrange(Y_APRON, s4Upper);
    const yRidge4Up = yOrange(Y4_RIDGE, s4Upper);
    const pP = [X4_RIDGE, yRidge4Up, Z4_FACE];

    // Cercha del hastial frontal en z = 13.65 (enrasada arriba)
    addBar({ ...opts, p1: [X4_APRON_W, yApronUp, Z4_FACE], p2: [X4_APRON_E, yApronUp, Z4_FACE], label: 'Viga Dintel Faldón Porche (z=13.65)' });
    addBar({ ...opts, p1: pP, p2: [X4_APRON_W, yApronUp, Z4_FACE], label: 'Par Oeste Hastial Porche (z=13.65)' });
    addBar({ ...opts, p1: pP, p2: [X4_APRON_E, yApronUp, Z4_FACE], label: 'Par Este Hastial Porche (z=13.65)' });
    addBar({ ...opts, p1: [X4_RIDGE, yApronUp, Z4_FACE], p2: pP, label: 'Pendolón Central Hastial Porche' });

    // Cercha trasera del hastial Porche 4A desplazada a z = 11.73 m (sin solapar Eje 4 C2 en 11.65 m)
    addBar({ ...opts, p1: [X4_RIDGE, yRidge4Up, 11.73], p2: [X4_APRON_W, yApronUp, 11.73], label: 'Par Oeste Porche 4A (z=11.73)' });
    addBar({ ...opts, p1: [X4_RIDGE, yRidge4Up, 11.73], p2: [X4_APRON_E, yApronUp, 11.73], label: 'Par Este Porche 4A (z=11.73)' });
    addBar({ ...opts, p1: [5.85, yOrange(Y0, s), 11.74], p2: [X4_APRON_E, yApronOr, 11.74], label: 'Par Trasero Faldón Lateral Este Porche (z=11.74)' });

    // Carreras laterales del faldón (z=11.65 -> 13.65) + puntales verticales en Eje 4 conectando al tirante y cercha C2 (0 flotantes)
    addBar({ ...opts, p1: [X4_APRON_W, yApronOr, 11.65], p2: [X4_APRON_W, yApronOr, Z4_FACE], label: 'Carrera Faldón Lateral Oeste Porche' });
    addBar({ ...opts, p1: [X4_APRON_E, yApronOr, 11.65], p2: [X4_APRON_E, yApronOr, Z4_FACE], label: 'Carrera Faldón Lateral Este Porche' });
    addBar({
      ...opts,
      p1: [X4_APRON_W, Y_RING, 11.65],
      p2: [X4_APRON_W, Math.max(yOrange(h2West(X4_APRON_W), s2w), yApronUp), 11.65],
      label: 'Puntal Apoyo Carrera Oeste Porche (Eje 4)',
    });
    addBar({
      ...opts,
      p1: [X4_APRON_E, Y_RING, 11.65],
      p2: [X4_APRON_E, Math.max(yOrange(h2East(X4_APRON_E), s2e), yApronUp), 11.65],
      label: 'Puntal Apoyo Carrera Este Porche (Eje 4)',
    });

    // Pares laterales en el plano del hastial frontal z = 13.65 (apoyados sobre anillo azul Eje A / Col.19 y conectados al dintel z=13.65)
    addBar({ ...opts, p1: [-EAVE, yOrange(Y_EAVE, s), Z4_FACE], p2: [X4_APRON_W, yApronOr, Z4_FACE], label: 'Par Lateral Oeste Faldón Porche (z=13.65)' });
    addBar({ ...opts, p1: [5.85 + EAVE, yOrange(Y_EAVE, s), Z4_FACE], p2: [X4_APRON_E, yApronOr, Z4_FACE], label: 'Par Lateral Este Faldón Porche (z=13.65)' });

    // Cumbrera alineada del Porche (colineal a la misma cota que C2: x=2.925, Eje 4->13.65) y 2 limatesas 45° del faldón
    addBar({ ...opts, p1: [X4_RIDGE, yOrange(Y4_RIDGE, 0), 11.65], p2: [X4_RIDGE, yOrange(Y4_RIDGE, 0), Z4_FACE], label: `Cumbrera Alineada Porche C4 (x=${X4_RIDGE.toFixed(3)}, Eje 4->13.65)` });
    addBar({ ...opts, p1: [X4_APRON_W, yOrange(Y_APRON, sValley45), Z4_FACE], p2: [-EAVE + 0.058, yOrange(Y_EAVE + 0.058 * s, sValley45), 14.4 + EAVE - 0.058], label: 'Limatesa Frontal Oeste 45° (pasa por A5)' });
    addBar({ ...opts, p1: [X4_APRON_E, yOrange(Y_APRON, sValley45), Z4_FACE], p2: [5.85 + EAVE - 0.058, yOrange(Y_EAVE + 0.058 * s, sValley45), 14.4 + EAVE - 0.058], label: 'Limatesa Frontal Este 45° (pasa por Col.19)' });

    register({
      id: 'triangulo-porche-c4',
      stageId: 2,
      name: 'Marco Naranja Porche (Ejes 4–5 sobre A5–Columna 19), Cumbrera C4 y Limatesas 45°',
      layer: 'naranja',
      group: g,
      explodeOffset: [-0.3, 1.5, 1.5],
      entryOffset: [0, 2.7, 1.2],
      anchorPoints: [pL, pP, pR],
    });
  }

  // 2 Cruces de arriostramiento en "X" (paños posteriores B–C y C–D):
  // Pies anclados en el eje del anillo azul (Y_RING = 3.08) sobre columnas B1, C1 y D1;
  // cabezas soldadas a los pendolones del Eje 2 en cota libre debajo de cerchas (0 colisiones).
  {
    const g = new THREE.Group();
    const opts = {
      group: g,
      widthH: 0.04,
      heightV: 0.08,
      material: mats.naranjaMat,
      perfil: '80x40x2.0',
      capa: 'naranja',
      etapa: 2,
      colorHex: LAYER_COLORS.naranja,
    };
    const yBraceTop = Y1_RIDGE - 0.34; // bajo cumbrera y libre para arriostramiento lateral
    // Paño B–C (anclado sobre anillo azul en B1=3.43 y C1=6.87 -> pendolones B2 y C2)
    addBar({ ...opts, p1: [3.43, Y_RING, 0.0], p2: [6.87, yBraceTop, 3.88], label: 'Cruz X1 Paño B-C (1/2)' });
    addBar({ ...opts, p1: [6.87, Y_RING, 0.0], p2: [3.43, yBraceTop, 3.88], label: 'Cruz X1 Paño B-C (2/2)' });
    // Paño C–D (anclado sobre anillo azul en C1=6.87 y x=9.60 bajo hastial D -> pendolón C2 y nudo holandés D2)
    addBar({ ...opts, p1: [6.87, Y_RING, 0.0], p2: [X1_GABLE_E, yBraceTop, 3.88], label: 'Cruz X2 Paño C-D (1/2)' });
    addBar({ ...opts, p1: [X1_GABLE_E, Y_RING, 0.0], p2: [6.87, yBraceTop, 3.88], label: 'Cruz X2 Paño C-D (2/2)' });

    register({
      id: 'arriostramientos-x',
      stageId: 2,
      name: 'Cruces de Arriostramiento en "X" (Paños B–C y C–D, Rigidez Lateral / Sismo)',
      layer: 'naranja',
      group: g,
      explodeOffset: [0, 1.9, -1.1],
      entryOffset: [0, 3.1, -0.5],
      anchorPoints: [[3.43, Y_RING, 0.0], [6.87, yBraceTop, 3.88], [X1_GABLE_E, Y_RING, 0.0]],
    });
  }

  // Normales exactas hacia arriba de cada faldón (para orientar correas verdes cara-contra-cara)
  const upRear = makeNormal(0, 1, -s);
  const upFront = makeNormal(0, 1, s);
  const upWestS = makeNormal(-s, 1, 0);
  const upEastS = makeNormal(s, 1, 0);
  const upC2W = makeNormal(-s2w, 1, 0);
  const upC2E = makeNormal(s2e, 1, 0);
  const upP4W = makeNormal(-s4Upper, 1, 0);
  const upP4E = makeNormal(s4Upper, 1, 0);

  const hDutchW = (x, z) => {
    const zTopEdge = Math.max(0.7, x);
    const zValEdge = 3.88 + (s2w / s) * (X2_RIDGE - x);
    if (zValEdge <= zTopEdge + 1e-4) return h1West(x);
    const t = Math.max(0, Math.min(1, (z - zTopEdge) / (zValEdge - zTopEdge)));
    return h1West(x) + (h2West(x) - h1West(x)) * t;
  };

  // Retícula compartida C2 Oeste (usada por canes de alero Etapa 3 y correas horizontales Etapa 4)
  const xsC2W = subdivideSlope(-EAVE, X2_RIDGE - 0.065, s2w, effSpacing);

  // =========================================================================
  // ETAPA 3: MÉNSULAS / CANES DE ALERO 0.60 m (NARANJA 80×40) + RIELES
  //          PARALELOS DE SOPORTE PARA CANALES DE LIMAHOYA (CUBIERTA DIRECTA)
  // =========================================================================
  {
    const g = new THREE.Group();
    const caneOpts = {
      group: g,
      widthH: 0.04,
      heightV: 0.08,
      material: mats.naranjaMat,
      perfil: '80x40x2.0',
      capa: 'naranja',
      etapa: 3,
      colorHex: LAYER_COLORS.naranja,
    };

    // 1. Eje 1 posterior (complementa cerchas C1-B y C1-C con paso <= 1.35 m)
    for (const x of [1.15, 2.29, 5.15, 8.01, 9.15]) {
      addBar({
        ...caneOpts,
        p1: [x, yOrange(Y0, s), 0.0],
        p2: [x, yOrange(Y_EAVE, s), -EAVE],
        label: `Ménsula Alero Posterior Eje 1 x=${x.toFixed(2)}`,
      });
    }

    // 2. Costado Oeste Eje A (Holandés cada 1.29 m + remate 7.45 + C2 Oeste cada 1.10 m)
    for (const z of [1.2933, 2.5867, 3.88, 5.1733, 6.4667, 7.45]) {
      addBar({
        ...caneOpts,
        p1: [0.0, yOrange(Y0, s), z],
        p2: [-EAVE, yOrange(Y_EAVE, s), z],
        label: `Ménsula Alero Oeste Eje A z=${z.toFixed(2)}`,
      });
    }
    const xC2CaneIn = xsC2W.length > 1 ? xsC2W[1] : 0.1;
    for (const z of [9.45, 10.55]) {
      addBar({
        ...caneOpts,
        p1: [xC2CaneIn, yOrange(h2West(xC2CaneIn), s2w), z],
        p2: [-EAVE, yOrange(Y_EAVE, s2w), z],
        label: `Ménsula Alero Oeste C2 z=${z.toFixed(2)}`,
      });
    }

    // 3. Costado Este Eje D (Holandés cada 1.29 m sobre Anillo Lateral Este)
    for (const z of [1.2933, 2.5867, 3.88, 5.1733, 6.4667]) {
      addBar({
        ...caneOpts,
        p1: [10.3, yOrange(Y0, s), z],
        p2: [10.3 + EAVE, yOrange(Y_EAVE, s), z],
        label: `Ménsula Alero Este Eje D z=${z.toFixed(2)}`,
      });
    }

    // 4. Costados Porche (Oeste z=12.65; Este z=11.65 y z=12.65)
    addBar({
      ...caneOpts,
      p1: [0.0, yOrange(Y0, s), 12.65],
      p2: [-EAVE, yOrange(Y_EAVE, s), 12.65],
      label: 'Ménsula Alero Lateral Oeste Porche z=12.65',
    });
    for (const z of [11.74, 12.65]) {
      addBar({
        ...caneOpts,
        p1: [5.85, yOrange(Y0, s), z],
        p2: [5.85 + EAVE, yOrange(Y_EAVE, s), z],
        label: `Ménsula Alero Lateral Este Porche z=${z.toFixed(2)}`,
      });
    }

    // 5. Frente Porche Eje 5 (soldados al Anillo Frontal Eje 5 entre Col. A5 y Col. 19)
    for (const x of [1.25, 2.5, 3.75, 4.8]) {
      addBar({
        ...caneOpts,
        p1: [x, yOrange(Y0, s), 14.4],
        p2: [x, yOrange(Y_EAVE, s), 14.4 + EAVE],
        label: `Ménsula Alero Frontal Porche Eje 5 x=${x.toFixed(2)}`,
      });
    }

    register({
      id: 'mensulas-alero-naranjas',
      stageId: 3,
      name: 'Ménsulas / Canes de Alero 0.60 m (Naranja 80×40 de Canto sobre Anillo Azul)',
      layer: 'naranja',
      group: g,
      explodeOffset: [0, 2.1, 0],
      entryOffset: [0, 2.9, 0],
      anchorPoints: [[-EAVE, Y_EAVE, 3.88], [10.3 + EAVE, Y_EAVE, 3.88], [3.75, Y_EAVE, 15.0]],
    });
  }

  // Rieles corridos paralelos a ambos lados de las 4 limahoyas y Viga Canal Eje C (soporte de canal cal. 24-26)
  // Geometría dinámica de las líneas de riel a OFFSET = 0.20 m perpendicular del eje real de cada valle/canal
  const X_RAIL_C_W = 6.87 - 0.2; // 6.67 m
  const X_RAIL_C_E = 6.87 + 0.2; // 7.07 m
  const OFF_X_C2W = 0.2 * (Math.hypot(dxC2W, dzC2W) / dzC2W);
  const OFF_Z_C2W = 0.2 * (Math.hypot(dxC2W, dzC2W) / dxC2W);
  const OFF_X_C2E = 0.2 * (Math.hypot(dxC2E, dzC2E) / dzC2E);
  const OFF_Z_C2E = 0.2 * (Math.hypot(dxC2E, dzC2E) / dxC2E);
  const OFF_45 = 0.2 * Math.SQRT2; // 0.28284 m en ejes X/Z (solo limahoyas C3 a 45° exactos)

  const xRailC1C2W = (z) => X2_RIDGE - (z - Z2_APEX) * (dxC2W / dzC2W) - OFF_X_C2W;
  const xRailC1C2E = (z) => X2_RIDGE + (z - Z2_APEX) * (dxC2E / dzC2E) + OFF_X_C2E;
  const xRailC1C3W = (z) => 14.42 - z - OFF_45;
  const xRailC1C3E = (z) => z + 2.8 + OFF_45;

  const zRailC2W = (x) => Z2_APEX + (X2_RIDGE - x) * (dzC2W / dxC2W) + OFF_Z_C2W;
  const zRailC2E = (x) => Z2_APEX + (x - X2_RIDGE) * (dzC2E / dxC2E) + OFF_Z_C2E;
  const zRailC3W = (x) => 14.42 - x + OFF_45;
  const zRailC3E = (x) => x - 2.8 + OFF_45;
  const zRailHolW = (x) => Z2_APEX + (X2_RIDGE - x) * (dzC2W / dxC2W) - OFF_Z_C2W;

  {
    const g = new THREE.Group();
    const railOpts = {
      group: g,
      widthH: 0.04,
      heightV: 0.08,
      material: mats.verdeMat,
      perfil: '80x40x2.0',
      capa: 'verde',
      etapa: 3,
      colorHex: LAYER_COLORS.verde,
    };

    // 1. Rieles paralelos de Viga de Canal Eje C (C2 Este x=6.67 en pendiente s2e y C3 Oeste x=7.07 en pendiente s)
    addBar({
      ...railOpts,
      upVec: upC2E,
      p1: [X_RAIL_C_W, yGreenPurlin(h2East(X_RAIL_C_W), s2e), 7.55],
      p2: [X_RAIL_C_W, yGreenPurlin(h2East(X_RAIL_C_W), s2e), 11.63],
      label: 'Riel Soporte Canal Eje C Oeste (x=6.67)',
    });
    addBar({
      ...railOpts,
      upVec: upWestS,
      p1: [X_RAIL_C_E, yGreenPurlin(h3West(X_RAIL_C_E), s), 7.55],
      p2: [X_RAIL_C_E, yGreenPurlin(h3West(X_RAIL_C_E), s), 11.65],
      label: 'Riel Soporte Canal Eje C Este (x=7.07)',
    });

    // 2. Rieles inclinados paralelos en lado C1 Delantero (sobre C1 Front)
    // C2 Oeste lado C1: desde debajo de correa cumbrera z=3.98 (z=4.03) hasta cara este de Par Holandés C1-A (x=0.725)
    const zC1C2W_End = Z2_APEX + (X2_RIDGE - 0.725 - OFF_X_C2W) * (dzC2W / dxC2W);
    addBar({
      ...railOpts,
      upVec: upFront,
      p1: [xRailC1C2W(4.03), yGreenPurlin(h1Front(0, 4.03), s), 4.03],
      p2: [0.725, yGreenPurlin(h1Front(0, zC1C2W_End), s), zC1C2W_End],
      label: 'Riel Canal Limahoya C2 Oeste (lado C1)',
    });
    // C2 Oeste lado Holandés Oeste (x=0.625 hasta x=-0.555 ante fascia Oeste)
    const zHolW_Start = zRailHolW(0.625);
    const zHolW_End = zRailHolW(-0.555);
    addBar({
      ...railOpts,
      upVec: upWestS,
      p1: [0.625, yGreenPurlin(hDutchW(0.625, zHolW_Start), s), zHolW_Start],
      p2: [-0.555, yGreenPurlin(hDutchW(-0.555, zHolW_End), s), zHolW_End],
      label: 'Riel Canal Limahoya C2 Oeste (lado Holandés)',
    });
    // Encuentro dinámico exacto entre Riel C1-C2E y Riel C1-C3W sobre C1 Delantero
    const ratioC2E = dxC2E / dzC2E;
    const zRailMeetC = (14.42 - OFF_45 - X2_RIDGE + Z2_APEX * ratioC2E - OFF_X_C2E) / (1 + ratioC2E);
    const zC1C2E_End = zRailMeetC - 0.028;
    const zC1C3W_End = zRailMeetC - 0.028;
    // C2 Este lado C1 (z=4.03 hasta encuentro dinámico ante Riel C3 Oeste)
    addBar({
      ...railOpts,
      upVec: upFront,
      p1: [xRailC1C2E(4.03), yGreenPurlin(h1Front(0, 4.03), s), 4.03],
      p2: [xRailC1C2E(zC1C2E_End), yGreenPurlin(h1Front(0, zC1C2E_End), s), zC1C2E_End],
      label: 'Riel Canal Limahoya C2 Este (lado C1)',
    });
    // C3 Oeste lado C1 (desde vértice C3 x=8.61 hasta encuentro dinámico ante Riel C2 Este)
    const zC1C3W_Start = 14.42 - 8.61 - OFF_45;
    addBar({
      ...railOpts,
      upVec: upFront,
      p1: [8.61, yGreenPurlin(h1Front(0, zC1C3W_Start), s), zC1C3W_Start],
      p2: [xRailC1C3W(zC1C3W_End), yGreenPurlin(h1Front(0, zC1C3W_End), s), zC1C3W_End],
      label: 'Riel Canal Limahoya C3 Oeste (lado C1)',
    });
    // C3 Este lado C1 (desde vértice C3 x=8.66 hasta Par Holandés C1-D x=9.575)
    const zC1C3E_Start = 8.66 - 2.8 - OFF_45;
    const zC1C3E_End = 9.575 - 2.8 - OFF_45;
    addBar({
      ...railOpts,
      upVec: upFront,
      p1: [8.66, yGreenPurlin(h1Front(0, zC1C3E_Start), s), zC1C3E_Start],
      p2: [9.575, yGreenPurlin(h1Front(0, zC1C3E_End), s), zC1C3E_End],
      label: 'Riel Canal Limahoya C3 Este (lado C1)',
    });

    // 3. Rieles inclinados paralelos en lados C2 y C3
    const xC2W_RailStart = X2_RIDGE - 0.11;
    addBar({
      ...railOpts,
      upVec: upC2W,
      p1: [xC2W_RailStart, yGreenPurlin(h2West(xC2W_RailStart), s2w), zRailC2W(xC2W_RailStart)],
      p2: [-0.555, yGreenPurlin(h2West(-0.555), s2w), zRailC2W(-0.555)],
      label: 'Riel Canal Limahoya C2 Oeste (lado C2)',
    });
    const xC2E_RailStart = X2_RIDGE + 0.11;
    addBar({
      ...railOpts,
      upVec: upC2E,
      p1: [xC2E_RailStart, yGreenPurlin(h2East(xC2E_RailStart), s2e), zRailC2E(xC2E_RailStart)],
      p2: [6.625, yGreenPurlin(h2East(6.625), s2e), zRailC2E(6.625)],
      label: 'Riel Canal Limahoya C2 Este (lado C2)',
    });
    addBar({
      ...railOpts,
      upVec: upWestS,
      p1: [8.5, yGreenPurlin(h3West(8.5), s), zRailC3W(8.5)],
      p2: [7.115, yGreenPurlin(h3West(7.115), s), zRailC3W(7.115)],
      label: 'Riel Canal Limahoya C3 Oeste (lado C3)',
    });
    addBar({
      ...railOpts,
      upVec: upEastS,
      p1: [8.72, yGreenPurlin(h3East(8.72), s), zRailC3E(8.72)],
      p2: [10.305, yGreenPurlin(h3East(10.305), s), zRailC3E(10.305)],
      label: 'Riel Canal Limahoya C3 Este (lado C3)',
    });

    register({
      id: 'rieles-soporte-canales',
      stageId: 3,
      name: 'Rieles Corridos Soporte de Canales en 4 Limahoyas y Viga Canal C3–C4 (80×40)',
      layer: 'verde',
      group: g,
      explodeOffset: [0, 2.35, 0.2],
      entryOffset: [0, 3.2, 0.2],
      anchorPoints: [[X2_RIDGE, Y2_RIDGE, Z2_APEX], [6.87, Y_TRIPLE, 7.55], [X3_RIDGE, Y3_RIDGE, Z3_APEX]],
    });
  }

  // =========================================================================
  // ETAPA 4: CORREAS HORIZONTALES CONTINUAS VERDES 80×40×2.0 mm (DE CANTO)
  //          Apoyadas cara-contra-cara sobre triángulos/ménsulas naranjas
  //          @ effSpacing <= 0.85 m medido en pendiente real (LÁMINA DIRECTA)
  // =========================================================================
  const purlinOptsBase = {
    widthH: 0.04, // plano inclinado (normal = upVec, alto perpendicular = 8 cm, ancho en pendiente = 4 cm)
    heightV: 0.08,
    material: mats.verdeMat,
    perfil: '80x40x2.0',
    capa: 'verde',
    etapa: 4,
    colorHex: LAYER_COLORS.verde,
  };

  // Secciona correas horizontales > 6.00 m directamente sobre apoyos reales (Ejes 3.43 / 6.87 / A2=3.88)
  const addPurlinAlongX = ({ group, x1, x2, z, hFn, slopeM, upVec, label }) => {
    const xMin = Math.min(x1, x2);
    const xMax = Math.max(x1, x2);
    const total = xMax - xMin;
    if (total < MIN_BAR_LEN) return;

    const breaks = [];
    if (total > 6.0 - 1e-4) {
      const candidates = [3.43, 6.87].filter((sx) => sx - xMin >= 0.45 && xMax - sx >= 0.45);
      // Seleccionar mínimo número de apoyos reales tal que cada subtramo <= 6.00 m
      if (candidates.length === 1) {
        if (candidates[0] - xMin <= 6.0 && xMax - candidates[0] <= 6.0) breaks.push(candidates[0]);
      } else if (candidates.length === 2) {
        if (candidates[1] - xMin <= 6.0 && xMax - candidates[1] <= 6.0) breaks.push(candidates[1]);
        else if (candidates[0] - xMin <= 6.0 && xMax - candidates[0] <= 6.0) breaks.push(candidates[0]);
        else breaks.push(candidates[0], candidates[1]);
      }
    }
    const pts = [xMin, ...breaks, xMax];
    for (let i = 0; i < pts.length - 1; i++) {
      const xa = pts[i];
      const xb = pts[i + 1];
      if (xb - xa < MIN_BAR_LEN) continue;
      const lbl = pts.length > 2 ? `${label} (apoyo tr.${i + 1}/${pts.length - 1})` : label;
      addBar({
        ...purlinOptsBase,
        group,
        upVec,
        p1: [xa, yGreenPurlin(hFn(xa, z), slopeM), z],
        p2: [xb, yGreenPurlin(hFn(xb, z), slopeM), z],
        label: lbl,
      });
    }
  };

  const addPurlinAlongZ = ({ group, x, z1, z2, hFn, slopeM, upVec, label, supportZs = [3.88, 7.76, 11.65] }) => {
    const zMin = Math.min(z1, z2);
    const zMax = Math.max(z1, z2);
    const total = zMax - zMin;
    if (total < MIN_BAR_LEN) return;

    const breaks = [];
    if (total > 6.0 - 1e-4) {
      const cands = supportZs.filter((sz) => sz - zMin >= 0.45 && zMax - sz >= 0.45);
      for (const c of cands) {
        if (c - (breaks.length ? breaks[breaks.length - 1] : zMin) <= 6.0) {
          if (zMax - c <= 6.0 && breaks.length === 0) {
            breaks.push(c);
            break;
          }
        }
      }
      if (breaks.length === 0 && cands.length > 0) breaks.push(cands[0]);
    }
    const pts = [zMin, ...breaks, zMax];
    for (let i = 0; i < pts.length - 1; i++) {
      const za = pts[i];
      const zb = pts[i + 1];
      if (zb - za < MIN_BAR_LEN) continue;
      const lbl = pts.length > 2 ? `${label} (apoyo tr.${i + 1}/${pts.length - 1})` : label;
      addBar({
        ...purlinOptsBase,
        group,
        upVec,
        p1: [x, yGreenPurlin(hFn(x, za), slopeM), za],
        p2: [x, yGreenPurlin(hFn(x, zb), slopeM), zb],
        label: lbl,
      });
    }
  };

  {
    const g = new THREE.Group();
    // 1. C1 Posterior: correas horizontales E-W desde alero -0.60 hasta borde libre de cumbrera z=3.78
    const zsRear = subdivideSlope(-EAVE, 3.78, s, effSpacing);
    for (const z of zsRear) {
      const xL = z < 0.7 ? z + 0.068 : X1_GABLE_W;
      const xR = z < 0.7 ? 10.3 - z - 0.068 : X1_GABLE_E;
      // En borde exacto z=-0.60 llega a extremos -0.60..10.90; en tramos intermedios evita solapar limatesas NW/NE
      const xStart = Math.abs(z - (-EAVE)) < 0.01 ? -EAVE : xL;
      const xEnd = Math.abs(z - (-EAVE)) < 0.01 ? 10.3 + EAVE : xR;
      addPurlinAlongX({
        group: g,
        x1: xStart,
        x2: xEnd,
        z,
        hFn: h1Rear,
        slopeM: s,
        upVec: upRear,
        label: `Correa Horizontal C1 Posterior z=${z.toFixed(2)}`,
      });
    }

    // 2. Holandés Oeste: correas horizontales N-S desde alero x=-0.60 hasta borde libre de hastial x=0.625
    const xsDutchW = subdivideSlope(-EAVE, X1_GABLE_W - 0.075, s, effSpacing);
    for (const x of xsDutchW) {
      const isOuter = Math.abs(x - (-EAVE)) < 0.01;
      const zStart = isOuter ? -EAVE + 0.065 : x + 0.068;
      const zEnd = isOuter ? 8.23 : zRailHolW(x) - 0.068;
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: zEnd,
        hFn: hDutchW,
        slopeM: s,
        upVec: upWestS,
        supportZs: [3.88, 5.1733],
        label: `Correa Horizontal Holandés Oeste x=${x.toFixed(2)}`,
      });
    }

    // 3. Holandés Este: correas horizontales N-S desde alero x=10.90 hasta borde libre de hastial x=9.675
    const xsDutchE = subdivideSlope(10.3 + EAVE, X1_GABLE_E + 0.075, s, effSpacing);
    for (const x of xsDutchE) {
      const isOuter = Math.abs(x - (10.3 + EAVE)) < 0.01;
      const zStart = isOuter ? -EAVE + 0.065 : 10.3 - x + 0.068;
      const zEnd = isOuter ? 7.76 + EAVE - 0.065 : Math.min(7.76 + (x - 10.3) - 0.068, x - 2.8 - 0.115);
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: zEnd,
        hFn: h1East,
        slopeM: s,
        upVec: upEastS,
        supportZs: [3.88, 5.1733],
        label: `Correa Horizontal Holandés Este x=${x.toFixed(2)}`,
      });
    }

    register({
      id: 'correas-verdes-c1-posterior',
      stageId: 4,
      name: 'Correas Horizontales 80×40 · C1 Posterior y Faldones Holandeses',
      layer: 'verde',
      group: g,
      explodeOffset: [0, 2.7, -1.1],
      entryOffset: [0, 3.5, -0.6],
      anchorPoints: [[1.7, Y1_RIDGE, 3.78], [5.15, Y_EAVE, -EAVE]],
    });
  }

  {
    const g = new THREE.Group();
    // C1 Delantero: correas horizontales E-W desde z=3.98 hasta z=7.18 (despeja Cumbrera y Rieles Eje C)
    const zsFront = subdivideSlope(3.98, 7.18, s, effSpacing);
    for (const z of zsFront) {
      // Ala Oeste (entre Par Holandés x=0.70 y Riel C2 Oeste)
      const wEnd = xRailC1C2W(z) - 0.068;
      if (wEnd - X1_GABLE_W >= MIN_BAR_LEN) {
        addPurlinAlongX({
          group: g,
          x1: X1_GABLE_W,
          x2: wEnd,
          z,
          hFn: h1Front,
          slopeM: s,
          upVec: upFront,
          label: `Correa Horizontal C1 Delantero Oeste z=${z.toFixed(2)}`,
        });
      }

      // Ala Central (entre Riel C2 Este y Riel C3 Oeste o hasta C1-D antes de C3)
      const cStart = Math.max(X2_RIDGE, xRailC1C2E(z) + 0.068);
      const cEnd = z < 5.53 ? X1_GABLE_E : xRailC1C3W(z) - 0.068;
      if (cEnd - cStart >= MIN_BAR_LEN) {
        addPurlinAlongX({
          group: g,
          x1: cStart,
          x2: cEnd,
          z,
          hFn: h1Front,
          slopeM: s,
          upVec: upFront,
          label: `Correa Horizontal C1 Delantero Centro z=${z.toFixed(2)}`,
        });
      }

      // Ala Este (entre Riel C3 Este y Par Holandés x=9.60)
      const eStart = xRailC1C3E(z) + 0.068;
      const eEnd = X1_GABLE_E;
      if (z >= 5.53 && z <= 6.8 && eEnd - eStart >= MIN_BAR_LEN) {
        addPurlinAlongX({
          group: g,
          x1: eStart,
          x2: eEnd,
          z,
          hFn: h1Front,
          slopeM: s,
          upVec: upFront,
          label: `Correa Horizontal C1 Delantero Este z=${z.toFixed(2)}`,
        });
      }
    }

    register({
      id: 'correas-verdes-c1-delantero',
      stageId: 4,
      name: 'Correas Horizontales 80×40 · Faldón Delantero C1 (Recorte Limahoyas)',
      layer: 'verde',
      group: g,
      explodeOffset: [0, 2.7, -0.2],
      entryOffset: [0, 3.5, 0],
      anchorPoints: [[1.7, Y1_RIDGE, 3.98], [5.2, h1Front(5.2, 5.7), 5.7]],
    });
  }

  {
    const g = new THREE.Group();
    // C2 Oeste: correas horizontales N-S desde borde alero x=-0.60 hasta cumbrera X2_RIDGE - 0.065
    for (const x of xsC2W) {
      const isOuter = Math.abs(x - (-EAVE)) < 0.01;
      const zStart = isOuter ? 7.76 + EAVE + 0.055 : zRailC2W(x) + 0.068;
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: 11.63,
        hFn: h2West,
        slopeM: s2w,
        upVec: upC2W,
        supportZs: [7.76],
        label: `Correa Horizontal C2 Oeste x=${x.toFixed(2)}`,
      });
    }

    // C2 Este: correas horizontales N-S (i=0 en x=6.67 ya está ocupado por Riel Canal Eje C Oeste)
    const xsC2E = subdivideSlope(X_RAIL_C_W, X2_RIDGE + 0.065, s2e, effSpacing);
    for (let i = 1; i < xsC2E.length; i++) {
      const x = xsC2E[i];
      const zStart = zRailC2E(x) + 0.068;
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: 11.63,
        hFn: h2East,
        slopeM: s2e,
        upVec: upC2E,
        supportZs: [7.76],
        label: `Correa Horizontal C2 Este x=${x.toFixed(2)}`,
      });
    }

    // C3 Oeste: correas horizontales N-S (i=0 en x=7.07 ya está ocupado por Riel Canal Eje C Este)
    const xsC3W = subdivideSlope(X_RAIL_C_E, X3_RIDGE - 0.06, s, effSpacing);
    for (let i = 1; i < xsC3W.length; i++) {
      const x = xsC3W[i];
      const zStart = zRailC3W(x) + 0.055;
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: 11.65,
        hFn: h3West,
        slopeM: s,
        upVec: upWestS,
        supportZs: [7.76],
        label: `Correa Horizontal C3 Oeste x=${x.toFixed(2)}`,
      });
    }

    // C3 Este: correas horizontales N-S desde borde alero x=10.35 hasta cumbrera x=8.67
    const xsC3E = subdivideSlope(10.35, X3_RIDGE + 0.06, s, effSpacing);
    for (const x of xsC3E) {
      const isOuter = Math.abs(x - 10.35) < 0.01;
      const zStart = isOuter ? 7.55 : zRailC3E(x) + 0.055;
      addPurlinAlongZ({
        group: g,
        x,
        z1: zStart,
        z2: 11.65,
        hFn: h3East,
        slopeM: s,
        upVec: upEastS,
        supportZs: [7.76],
        label: `Correa Horizontal C3 Este x=${x.toFixed(2)}`,
      });
    }

    register({
      id: 'correas-verdes-c2-c3',
      stageId: 4,
      name: 'Correas Horizontales 80×40 · Naves Frontales C2 y C3',
      layer: 'verde',
      group: g,
      explodeOffset: [0, 2.75, 0.7],
      entryOffset: [0, 3.5, 0.5],
      anchorPoints: [[X2_RIDGE, Y2_RIDGE, 9.7], [X3_RIDGE, Y3_RIDGE, 9.7]],
    });
  }

  {
    const g = new THREE.Group();
    // Porche 4A Oeste y Este (z = 11.73..13.65) apoyadas en pares (z=11.73) y Eje hastial z=13.65
    const xsP4W = subdivideSlope(X4_APRON_W + 0.075, X4_RIDGE - 0.068, s4Upper, effSpacing);
    for (const x of xsP4W) {
      addPurlinAlongZ({
        group: g,
        x,
        z1: 11.73,
        z2: Z4_FACE,
        hFn: h4WestUpper,
        slopeM: s4Upper,
        upVec: upP4W,
        label: `Correa Horizontal Porche 4A Oeste x=${x.toFixed(2)}`,
      });
    }
    const xsP4E = subdivideSlope(X4_APRON_E - 0.075, X4_RIDGE + 0.068, s4Upper, effSpacing);
    for (const x of xsP4E) {
      addPurlinAlongZ({
        group: g,
        x,
        z1: 11.73,
        z2: Z4_FACE,
        hFn: h4EastUpper,
        slopeM: s4Upper,
        upVec: upP4E,
        label: `Correa Horizontal Porche 4A Este x=${x.toFixed(2)}`,
      });
    }

    // Porche 4B Laterales Oeste y Este (desde z=11.74 hasta limatesa 45° frontal, despejando anillo Eje 4)
    const xsP4SW = subdivideSlope(-EAVE, X4_APRON_W - 0.075, s, effSpacing);
    for (const x of xsP4SW) {
      const isOuter = Math.abs(x - (-EAVE)) < 0.01;
      const zEnd = isOuter ? 14.4 + EAVE - 0.065 : Z4_FACE + (X4_APRON_W - x) - 0.068;
      addPurlinAlongZ({
        group: g,
        x,
        z1: 11.74,
        z2: zEnd,
        hFn: h4ApronSideW,
        slopeM: s,
        upVec: upWestS,
        label: `Correa Faldón Lateral Oeste Porche x=${x.toFixed(2)}`,
      });
    }
    const xsP4SE = subdivideSlope(5.85 + EAVE, X4_APRON_E + 0.075, s, effSpacing);
    for (const x of xsP4SE) {
      const isOuter = Math.abs(x - (5.85 + EAVE)) < 0.01;
      const zEnd = isOuter ? 14.4 + EAVE - 0.065 : Z4_FACE + (x - X4_APRON_E) - 0.068;
      addPurlinAlongZ({
        group: g,
        x,
        z1: 11.74,
        z2: zEnd,
        hFn: h4ApronSideE,
        slopeM: s,
        upVec: upEastS,
        label: `Correa Faldón Lateral Este Porche x=${x.toFixed(2)}`,
      });
    }

    // Porche 4B Frontal: correas horizontales E-W desde fascia z=15.00 hasta z=13.73 (despeja Dintel/Pendolón z=13.65)
    const zsP4F = subdivideSlope(14.4 + EAVE, Z4_FACE + 0.08, s, effSpacing);
    for (const z of zsP4F) {
      const isFrontEave = Math.abs(z - (14.4 + EAVE)) < 0.01;
      const xStart = isFrontEave ? -EAVE : X4_APRON_W - (z - Z4_FACE) + 0.068;
      const xEnd = isFrontEave ? 5.85 + EAVE : X4_APRON_E + (z - Z4_FACE) - 0.068;
      addPurlinAlongX({
        group: g,
        x1: xStart,
        x2: xEnd,
        z,
        hFn: h4ApronFront,
        slopeM: s,
        upVec: upFront,
        label: `Correa Faldón Frontal Porche z=${z.toFixed(2)}`,
      });
    }

    register({
      id: 'correas-verdes-porche',
      stageId: 4,
      name: 'Correas Horizontales 80×40 · Porche (4A y Faldón Frontal 4B)',
      layer: 'verde',
      group: g,
      explodeOffset: [-0.3, 2.65, 1.6],
      entryOffset: [0, 3.3, 1.3],
      anchorPoints: [[X4_RIDGE, Y4_RIDGE, 12.6], [2.9, Y_EAVE, 15.0]],
    });
  }

  // =========================================================================
  // ETAPA 5: CANALES GALVANIZADAS CAL. 24-26, HASTIALES, LÁMINA DIRECTA Y CABALLETES
  // =========================================================================
  {
    const g = new THREE.Group();
    const channelSegments = [
      [[X2_RIDGE, Y2_RIDGE + 0.025, Z2_APEX], [-EAVE, Y_EAVE + 0.025, 7.76 + EAVE]],
      [[X2_RIDGE, Y2_RIDGE + 0.025, Z2_APEX], [6.87, Y_TRIPLE + 0.025, 7.55]],
      [[X3_RIDGE, Y3_RIDGE + 0.025, Z3_APEX], [6.87, Y_TRIPLE + 0.025, 7.55]],
      [[X3_RIDGE, Y3_RIDGE + 0.025, Z3_APEX], [10.35, Y_TRIPLE + 0.025, 7.55]],
      [[6.87, Y_TRIPLE + 0.025, 7.55], [6.87, Y_TRIPLE + 0.025, 11.65]],
    ];
    for (const [p1, p2] of channelSegments) {
      g.add(makeBeamMesh(p1, p2, 0.34, 0.025, mats.galvMat, 1));
    }
    register({
      id: 'canales-limahoyas-galv',
      stageId: 5,
      name: '4 Canales de Limahoya en Lámina Galvanizada Cal. 24–26 (Sobre Rieles 80×40)',
      layer: 'cubierta',
      group: g,
      explodeOffset: [0, 2.8, 0.2],
      entryOffset: [0, 3.2, 0.2],
      anchorPoints: [[X2_RIDGE, Y2_RIDGE, Z2_APEX], [6.87, Y_TRIPLE, 7.55], [X3_RIDGE, Y3_RIDGE, Z3_APEX]],
    });
  }

  const roofPanelSpecs = [
    // Cuerpo 1 Posterior (con cortes 45° a hastiales holandeses 0.70 / 9.60)
    { poly: [[-EAVE, -EAVE], [10.3 + EAVE, -EAVE], [X1_GABLE_E, 0.7], [X1_GABLE_E, 3.88], [X1_GABLE_W, 3.88], [X1_GABLE_W, 0.7]], fn: h1Rear, ax: 'z' },
    // Faldones holandeses laterales C1 Oeste y Este
    { poly: [[-EAVE, -EAVE], [X1_GABLE_W, 0.7], [X1_GABLE_W, C2W_Z_AT_GABLE], [-EAVE, 7.76 + EAVE]], fn: h1West, ax: 'x' },
    { poly: [[10.3 + EAVE, -EAVE], [10.3 + EAVE, 7.76 + EAVE], [X1_GABLE_E, 7.06], [X1_GABLE_E, 0.7]], fn: h1East, ax: 'x' },
    // Cuerpo 1 Delantero Oeste y Este recortados a limahoyas C2/C3 y esquina SE
    { poly: [[X1_GABLE_W, 3.88], [X2_RIDGE, 3.88], [X1_GABLE_W, C2W_Z_AT_GABLE]], fn: h1Front, ax: 'z' },
    { poly: [[X2_RIDGE, 3.88], [X1_GABLE_E, 3.88], [X1_GABLE_E, 7.06], [10.3 + EAVE, 7.76 + EAVE], [10.35, 7.76 + EAVE], [10.35, 7.55], [X3_RIDGE, Z3_APEX], [6.87, 7.55]], fn: h1Front, ax: 'z' },
    // Cuerpo 2 (cumbrera N-S en x = 2.925 m alineada con Porche y empalmada a ras con C1)
    { poly: [[X2_RIDGE, Z2_APEX], [X2_RIDGE, 11.65], [-EAVE, 11.65], [-EAVE, 7.76 + EAVE]], fn: h2West, ax: 'x' },
    { poly: [[X2_RIDGE, Z2_APEX], [6.87, 7.55], [6.87, 11.65], [X2_RIDGE, 11.65]], fn: h2East, ax: 'x' },
    // Cuerpo 3 (nave frontal derecha remetida x = 6.87..10.35)
    { poly: [[X3_RIDGE, Z3_APEX], [X3_RIDGE, 11.65], [6.87, 11.65], [6.87, 7.55]], fn: h3West, ax: 'x' },
    { poly: [[X3_RIDGE, Z3_APEX], [10.35, 7.55], [10.35, 11.65], [X3_RIDGE, 11.65]], fn: h3East, ax: 'x' },
    // Cuerpo 4A (hastial porche alineado en x = 2.925 m a misma cota que C2, z=11.65..13.65, x=0.75..5.10)
    { poly: [[X4_APRON_W, 11.65], [X4_RIDGE, 11.65], [X4_RIDGE, Z4_FACE], [X4_APRON_W, Z4_FACE]], fn: h4WestUpper, ax: 'x' },
    { poly: [[X4_RIDGE, 11.65], [X4_APRON_E, 11.65], [X4_APRON_E, Z4_FACE], [X4_RIDGE, Z4_FACE]], fn: h4EastUpper, ax: 'x' },
    // Cuerpo 4B (faldón frontal hipped apron + alas laterales hasta 15.00)
    { poly: [[-EAVE, 11.65], [X4_APRON_W, 11.65], [X4_APRON_W, Z4_FACE], [-EAVE, 14.4 + EAVE]], fn: h4ApronSideW, ax: 'x' },
    { poly: [[X4_APRON_E, 11.65], [5.85 + EAVE, 11.65], [5.85 + EAVE, 14.4 + EAVE], [X4_APRON_E, Z4_FACE]], fn: h4ApronSideE, ax: 'x' },
    { poly: [[X4_APRON_W, Z4_FACE], [X4_APRON_E, Z4_FACE], [5.85 + EAVE, 14.4 + EAVE], [-EAVE, 14.4 + EAVE]], fn: h4ApronFront, ax: 'z' },
  ];

  {
    const g = new THREE.Group();
    // Hastiales crema holandeses (0.70 y 9.60), frontales (C2/C3 en 11.65) y porche con 2 celosías (z=13.65)
    g.add(makeGableWall({ pLeft: [X1_GABLE_W, Y_DUTCH, 0.7], pRight: [X1_GABLE_W, Y_C2W_AT_GABLE, C2W_Z_AT_GABLE], pPeak: [X1_GABLE_W, Y1_RIDGE, 3.88], mats }));
    g.add(makeGableWall({ pLeft: [X1_GABLE_E, Y_DUTCH, 7.06], pRight: [X1_GABLE_E, Y_DUTCH, 0.7], pPeak: [X1_GABLE_E, Y1_RIDGE, 3.88], mats }));
    g.add(makeGableWall({ pLeft: [-EAVE, Y_EAVE, 11.65], pRight: [6.87, Y_TRIPLE, 11.65], pPeak: [X2_RIDGE, Y2_RIDGE, 11.65], mats }));
    g.add(makeGableWall({ pLeft: [6.87, Y_TRIPLE, 11.65], pRight: [10.35, Y_TRIPLE, 11.65], pPeak: [X3_RIDGE, Y3_RIDGE, 11.65], mats }));
    g.add(makeGableWall({ pLeft: [X4_APRON_W, Y_APRON, Z4_FACE], pRight: [X4_APRON_E, Y_APRON, Z4_FACE], pPeak: [X4_RIDGE, Y4_RIDGE, Z4_FACE], mats, hasLouvers: true }));

    register({
      id: 'hastiales-y-celosias',
      stageId: 5,
      name: '5 Hastiales y 2 Celosías de Ventilación en Porche',
      layer: 'cubierta',
      group: g,
      explodeOffset: [0, 3.1, 0],
      entryOffset: [0, 3.6, 0],
      anchorPoints: [[5.15, Y1_RIDGE, 3.88], [X4_RIDGE, Y4_RIDGE, Z4_FACE]],
    });
  }

  {
    const g = new THREE.Group();
    const sheetYOffset = 0.08 * secS + 0.022; // apoyada directamente sobre el lomo de correas verdes 80×40 (sin madera)
    for (const sp of roofPanelSpecs) {
      const m = makeSlopedPanel(sp.poly, sp.fn, 0.022, mats.tileMat, sp.ax, 0.55, 3);
      m.position.y += sheetYOffset;
      g.add(m);
    }

    register({
      id: 'cubierta-lamina-directa',
      stageId: 5,
      name: 'Cubierta de Lámina Directa sobre Correas Verdes (Traslapes 15–20 cm)',
      layer: 'cubierta',
      group: g,
      explodeOffset: [0, 3.5, 0],
      entryOffset: [0, 4.0, 0],
      anchorPoints: [[5.15, Y1_RIDGE, 3.88], [X4_RIDGE, Y4_RIDGE, Z4_FACE]],
    });
  }

  {
    const g = new THREE.Group();
    const capOffset = 0.08 * secS + 0.045;
    const capR = 0.1;
    const addCap = (p1, p2) => {
      const a = new THREE.Vector3(p1[0], p1[1] + capOffset, p1[2]);
      const b = new THREE.Vector3(p2[0], p2[1] + capOffset, p2[2]);
      const len = a.distanceTo(b);
      if (len < 0.05) return;
      const geom = new THREE.CylinderGeometry(capR, capR, len, 10, 1, false, 0, Math.PI);
      geom.rotateX(Math.PI * 0.5);
      const mesh = new THREE.Mesh(geom, mats.ridgeCapMat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.lookAt(b);
      mesh.renderOrder = 4;
      g.add(mesh);
    };

    // Cumbreras y remates holandeses + limatesas del faldón del porche
    addCap([X1_GABLE_W, Y1_RIDGE, 3.88], [X1_GABLE_E, Y1_RIDGE, 3.88]);
    addCap([X2_RIDGE, Y2_RIDGE, Z2_APEX], [X2_RIDGE, Y2_RIDGE, 11.65]);
    addCap([X3_RIDGE, Y3_RIDGE, Z3_APEX], [X3_RIDGE, Y3_RIDGE, 11.65]);
    addCap([X4_RIDGE, Y4_RIDGE, 11.65], [X4_RIDGE, Y4_RIDGE, Z4_FACE]);
    addCap([-EAVE, Y_EAVE, -EAVE], [X1_GABLE_W, Y_DUTCH, 0.7]);
    addCap([10.3 + EAVE, Y_EAVE, -EAVE], [X1_GABLE_E, Y_DUTCH, 0.7]);
    addCap([10.3 + EAVE, Y_EAVE, 7.76 + EAVE], [X1_GABLE_E, Y_DUTCH, 7.06]);
    addCap([X4_APRON_W, Y_APRON, Z4_FACE], [-EAVE, Y_EAVE, 14.4 + EAVE]);
    addCap([X4_APRON_E, Y_APRON, Z4_FACE], [5.85 + EAVE, Y_EAVE, 14.4 + EAVE]);

    register({
      id: 'caballetes-remates-finales',
      stageId: 5,
      name: 'Caballetes de Cumbreras, Limatesas y Sellado Final',
      layer: 'cubierta',
      group: g,
      explodeOffset: [0, 3.9, 0],
      entryOffset: [0, 4.4, 0],
      anchorPoints: [[X1_GABLE_W, Y1_RIDGE, 3.88], [X1_GABLE_E, Y1_RIDGE, 3.88], [X4_RIDGE, Y4_RIDGE, Z4_FACE]],
    });
  }

  const computeRoofAreas3D = (specs) => {
    let projectedAreaM2 = 0;
    let inclinedAreaM2 = 0;
    for (const { poly, fn } of specs) {
      if (poly.length < 3) continue;
      const contour = poly.map(([px, pz]) => new THREE.Vector2(px, pz));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const [ia, ib, ic] of tris) {
        const pA = poly[ia], pB = poly[ib], pC = poly[ic];
        projectedAreaM2 += 0.5 * Math.abs((pB[0] - pA[0]) * (pC[1] - pA[1]) - (pC[0] - pA[0]) * (pB[1] - pA[1]));
        const vA = new THREE.Vector3(pA[0], fn(pA[0], pA[1]), pA[1]);
        const vB = new THREE.Vector3(pB[0], fn(pB[0], pB[1]), pB[1]);
        const vC = new THREE.Vector3(pC[0], fn(pC[0], pC[1]), pC[1]);
        inclinedAreaM2 += 0.5 * vB.sub(vA).cross(vC.sub(vA)).length();
      }
    }
    return {
      projectedAreaM2: Number(projectedAreaM2.toFixed(1)),
      inclinedAreaM2: Number(inclinedAreaM2.toFixed(1)),
    };
  };
  const roofAreas = computeRoofAreas3D(roofPanelSpecs);

  const slopePct = Number((s * 100).toFixed(2));
  const slopeDeg = Number(((Math.atan(s) * 180) / Math.PI).toFixed(1));
  const valleySlopePct = Number(((s / Math.SQRT2) * 100).toFixed(1));
  const valleySlopeDeg = Number(((Math.atan(s / Math.SQRT2) * 180) / Math.PI).toFixed(1));

  return {
    pieces,
    mats,
    barras3D,
    metrics: {
      deltaH,
      purlinSpacing: effSpacing,
      rafterSpacing: effSpacing,
      slope: s,
      slopePct,
      slopeDeg,
      valleySlopePct,
      valleySlopeDeg,
      ridgeHeightM: Number(Y1_RIDGE.toFixed(2)),
      eaveHeightM: Number(Y_EAVE.toFixed(2)),
      xC2PorchRidgeM: X_C2_PORCH_RIDGE,
      yC2RidgeM: Number(Y2_RIDGE.toFixed(4)),
      yPorchRidgeM: Number(Y4_RIDGE.toFixed(4)),
      s2wPct: Number((s2w * 100).toFixed(2)),
      s2ePct: Number((s2e * 100).toFixed(2)),
      s4UpperPct: Number((s4Upper * 100).toFixed(2)),
      valleyC2wSlopePct: Number((sValleyC2W * 100).toFixed(2)),
      valleyC2eSlopePct: Number((sValleyC2E * 100).toFixed(2)),
      planAngleC2WDeg,
      planAngleC2EDeg,
      projectedAreaM2: roofAreas.projectedAreaM2,
      inclinedAreaM2: roofAreas.inclinedAreaM2,
    },
    dispose() {
      for (const p of pieces) {
        p.group.traverse((child) => {
          if ((child.isMesh || child.isLine) && child.geometry) {
            child.geometry.dispose();
          }
          if (child.isMesh && child.userData.clonedMat && child.material) {
            child.material.dispose();
          }
        });
      }
      for (const m of Object.values(mats)) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    },
  };
}
