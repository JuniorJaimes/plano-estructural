/**
 * Generador PDF 1.4 binario puro (100% offline).
 * Genera la memoria lista para obra del Plano E-04:
 * - Portada con parámetros geométricos y cubierta real elegida (sin referencias erróneas)
 * - Cómputo exacto FFD en barras comerciales de 6.00 m (+3% placas/soldadura, +8% lámina directa)
 * - Análisis de capacidad estructural (lámina directa sobre correas)
 * - Dibujos vectoriales de detalles constructivos de montaña + 4 Paradas Obligatorias
 * - Capturas 3D de etapas, 22 pasos de montaje y Plan de Cortes barra por barra para el herrero
 */

const textEncoder = new TextEncoder();

const CP1252_EXTRA = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85],
  [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a],
  [0x2039, 0x8b], [0x0152, 0x8c], [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92],
  [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b], [0x0153, 0x9c],
  [0x017e, 0x9e], [0x0178, 0x9f],
]);

function normalizeForWinAnsi(str) {
  return String(str ?? '')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/↔/g, '<->')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/≈/g, '~')
    .replace(/φ/g, 'phi ')
    .replace(/Δ/g, 'Delta ')
    .replace(/√/g, 'raiz')
    .replace(/✓/g, 'OK')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '');
}

function encodePdfString(str) {
  const clean = normalizeForWinAnsi(str);
  let out = '(';
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      out += '\\' + clean[i];
    } else if (code >= 0x20 && code <= 0x7e) {
      out += clean[i];
    } else {
      let byte = null;
      if (code >= 0xa0 && code <= 0xff) byte = code;
      else if (CP1252_EXTRA.has(code)) byte = CP1252_EXTRA.get(code);
      out += byte !== null ? '\\' + byte.toString(8).padStart(3, '0') : '?';
    }
  }
  out += ')';
  return out;
}

export function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  if (typeof atob === 'function') {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

export function parseJpegDimensions(bytes) {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('La imagen proporcionada no es un JPEG válido.');
  }
  let pos = 2;
  while (pos + 4 < bytes.length) {
    if (bytes[pos] !== 0xff) {
      pos++;
      continue;
    }
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      if (marker === 0xd9) break;
      continue;
    }
    if (pos + 2 > bytes.length) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) break;
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        height: (bytes[pos + 3] << 8) | bytes[pos + 4],
        width: (bytes[pos + 5] << 8) | bytes[pos + 6],
        components: bytes[pos + 7] || 3,
      };
    }
    pos += segLen;
  }
  throw new Error('No se pudo leer las dimensiones SOF del JPEG.');
}

function estimateTextWidth(text, fontSize, isBold = false) {
  const clean = normalizeForWinAnsi(text);
  let width = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if ('ilIj.,:;|!\'" '.includes(ch)) width += 0.28;
    else if ('mwMW@%&'.includes(ch)) width += 0.78;
    else if (ch >= 'A' && ch <= 'Z') width += 0.64;
    else width += 0.51;
  }
  return width * fontSize * (isBold ? 1.05 : 1.0);
}

function wrapTextLines(text, maxWidthPt, fontSize, isBold = false) {
  const words = normalizeForWinAnsi(text).split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (estimateTextWidth(candidate, fontSize, isBold) <= maxWidthPt) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

class SimplePdfBuilder {
  constructor() {
    this.pageW = 595;
    this.pageH = 842;
    this.marginL = 36;
    this.marginR = 36;
    this.contentW = this.pageW - this.marginL - this.marginR;
    this.pages = [];
    this.images = [];
    this.currentPage = null;
  }

  addPage() {
    const page = { ops: [], imagesUsed: new Set() };
    this.pages.push(page);
    this.currentPage = page;
    return page;
  }

  registerJpeg(bytes) {
    const dims = parseJpegDimensions(bytes);
    const name = `Im${this.images.length + 1}`;
    this.images.push({ name, bytes, ...dims });
    return { name, ...dims };
  }

  setFillRgb(r, g, b) {
    this.currentPage.ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
  }

  setStrokeRgb(r, g, b) {
    this.currentPage.ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
  }

  drawRect(x, yTop, w, h, { fillRgb = null, strokeRgb = null, lineWidth = 0.6 } = {}) {
    const yPdf = this.pageH - yTop - h;
    if (fillRgb) this.setFillRgb(...fillRgb);
    if (strokeRgb) {
      this.setStrokeRgb(...strokeRgb);
      this.currentPage.ops.push(`${lineWidth.toFixed(2)} w`);
    }
    const mode = fillRgb && strokeRgb ? 'B' : fillRgb ? 'f' : 'S';
    this.currentPage.ops.push(`${x.toFixed(2)} ${yPdf.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${mode}`);
  }

  drawLine(x1, y1Top, x2, y2Top, { strokeRgb = [0.1, 0.15, 0.25], lineWidth = 1.0 } = {}) {
    this.setStrokeRgb(...strokeRgb);
    this.currentPage.ops.push(`${lineWidth.toFixed(2)} w`);
    const y1 = this.pageH - y1Top;
    const y2 = this.pageH - y2Top;
    this.currentPage.ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  drawPolyline(ptsTop, { strokeRgb = [0.1, 0.15, 0.25], lineWidth = 1.2 } = {}) {
    if (!ptsTop.length) return;
    this.setStrokeRgb(...strokeRgb);
    this.currentPage.ops.push(`${lineWidth.toFixed(2)} w`);
    const p0y = this.pageH - ptsTop[0][1];
    let cmd = `${ptsTop[0][0].toFixed(2)} ${p0y.toFixed(2)} m `;
    for (let i = 1; i < ptsTop.length; i++) {
      cmd += `${ptsTop[i][0].toFixed(2)} ${(this.pageH - ptsTop[i][1]).toFixed(2)} l `;
    }
    this.currentPage.ops.push(cmd + 'S');
  }

  drawText(text, x, yTop, { size = 10, bold = false, rgb = [0.06, 0.09, 0.16] } = {}) {
    const yPdf = this.pageH - yTop;
    const font = bold ? '/F2' : '/F1';
    this.setFillRgb(...rgb);
    this.currentPage.ops.push(
      `BT ${font} ${size.toFixed(1)} Tf ${x.toFixed(2)} ${yPdf.toFixed(2)} Td ${encodePdfString(text)} Tj ET`
    );
  }

  drawJpegImage(imgRef, x, yTop, maxW, maxH) {
    const scale = Math.min(maxW / imgRef.width, maxH / imgRef.height);
    const w = imgRef.width * scale;
    const h = imgRef.height * scale;
    const drawX = x + (maxW - w) * 0.5;
    const drawYTop = yTop + (maxH - h) * 0.5;
    const yPdf = this.pageH - drawYTop - h;
    this.currentPage.imagesUsed.add(imgRef.name);
    this.currentPage.ops.push(
      `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${drawX.toFixed(2)} ${yPdf.toFixed(2)} cm /${imgRef.name} Do Q`
    );
  }

  drawWrappedText(text, x, yTop, maxW, { size = 9.0, leading = 11.8, bold = false, rgb = [0.15, 0.2, 0.28] } = {}) {
    const lines = wrapTextLines(text, maxW, size, bold);
    let cy = yTop;
    for (const line of lines) {
      this.drawText(line, x, cy, { size, bold, rgb });
      cy += leading;
    }
    return cy;
  }

  drawSectionTitle(title, yTop) {
    this.drawRect(this.marginL, yTop, this.contentW, 21, { fillRgb: [0.012, 0.412, 0.631] });
    this.drawText(title, this.marginL + 10, yTop + 14.5, { size: 10, bold: true, rgb: [1, 1, 1] });
    return yTop + 28;
  }

  drawTable(headers, rows, colWidths, startYTop, { fontSize = 7.9, rowPad = 4 } = {}) {
    let cy = startYTop;
    const leading = fontSize + 2.3;
    const headerH = 19;

    const drawHead = (yPos) => {
      this.drawRect(this.marginL, yPos, this.contentW, headerH, {
        fillRgb: [0.09, 0.14, 0.24],
        strokeRgb: [0.75, 0.8, 0.86],
      });
      let cx = this.marginL;
      for (let c = 0; c < headers.length; c++) {
        this.drawText(headers[c], cx + 4, yPos + 13, { size: fontSize, bold: true, rgb: [1, 1, 1] });
        cx += colWidths[c];
      }
      return yPos + headerH;
    };

    cy = drawHead(cy);
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const cellLines = row.map((cell, c) =>
        wrapTextLines(String(cell), colWidths[c] - 8, fontSize, c === 0)
      );
      const maxLines = Math.max(...cellLines.map((l) => l.length));
      const rowH = Math.max(17, maxLines * leading + rowPad * 2);

      if (cy + rowH > this.pageH - 44) {
        this.addPage();
        cy = drawHead(48);
      }

      this.drawRect(this.marginL, cy, this.contentW, rowH, {
        fillRgb: r % 2 === 0 ? [0.97, 0.98, 0.99] : [1, 1, 1],
        strokeRgb: [0.82, 0.86, 0.91],
        lineWidth: 0.45,
      });

      let cellX = this.marginL;
      for (let c = 0; c < row.length; c++) {
        let ly = cy + rowPad + fontSize;
        for (const line of cellLines[c]) {
          this.drawText(line, cellX + 4, ly, {
            size: fontSize,
            bold: c === 0,
            rgb: [0.1, 0.15, 0.23],
          });
          ly += leading;
        }
        cellX += colWidths[c];
      }
      cy += rowH;
    }

    return cy + 8;
  }

  buildBytes(docTitle, subtitleTag) {
    const totalPages = this.pages.length;
    for (let i = 0; i < totalPages; i++) {
      const p = this.pages[i];
      const prev = this.currentPage;
      this.currentPage = p;
      this.drawRect(this.marginL, 16, this.contentW, 20, { fillRgb: [0.93, 0.95, 0.98] });
      this.drawText(docTitle, this.marginL + 8, 29, { size: 8.1, bold: true, rgb: [0.2, 0.28, 0.4] });
      this.drawText(subtitleTag, this.pageW - this.marginR - 210, 29, { size: 7.8, rgb: [0.32, 0.4, 0.5] });
      this.drawText(`Página ${i + 1} de ${totalPages}`, this.pageW - this.marginR - 64, this.pageH - 17, {
        size: 8.1,
        bold: true,
        rgb: [0.28, 0.35, 0.46],
      });
      this.drawText('Documentación Técnica de Obra · 19 Columnas · Barras de 6.00 m', this.marginL, this.pageH - 17, {
        size: 7.8,
        rgb: [0.42, 0.48, 0.58],
      });
      this.currentPage = prev;
    }

    const objects = [];
    const addObj = (id, parts) => objects.push({ id, parts });

    const imgObjMap = new Map();
    let nextId = 5;
    for (const img of this.images) {
      const id = nextId++;
      imgObjMap.set(img.name, id);
      const cs = img.components === 1 ? '/DeviceGray' : '/DeviceRGB';
      const header = `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`;
      addObj(id, [textEncoder.encode(header), img.bytes, textEncoder.encode('\nendstream')]);
    }

    const pageIds = [];
    for (const p of this.pages) {
      const pageId = nextId++;
      const contentId = nextId++;
      pageIds.push(pageId);

      const streamBytes = textEncoder.encode(p.ops.join('\n'));
      addObj(contentId, [
        textEncoder.encode(`<< /Length ${streamBytes.length} >>\nstream\n`),
        streamBytes,
        textEncoder.encode('\nendstream'),
      ]);

      const xobjEntries = [...p.imagesUsed]
        .map((name) => `/${name} ${imgObjMap.get(name)} 0 R`)
        .join(' ');
      const xobjDict = xobjEntries ? `/XObject << ${xobjEntries} >>` : '';
      const pageDict = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageW} ${this.pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${xobjDict} >> /Contents ${contentId} 0 R >>`;
      addObj(pageId, [textEncoder.encode(pageDict)]);
    }

    addObj(1, [textEncoder.encode('<< /Type /Catalog /Pages 2 0 R >>')]);
    addObj(2, [textEncoder.encode(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)]);
    addObj(3, [textEncoder.encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')]);
    addObj(4, [textEncoder.encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')]);

    objects.sort((a, b) => a.id - b.id);

    const chunks = [];
    const headerBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
    chunks.push(headerBytes);
    let offset = headerBytes.length;

    const offsets = new Array(objects.length + 1).fill(0);
    for (const obj of objects) {
      offsets[obj.id] = offset;
      const pre = textEncoder.encode(`${obj.id} 0 obj\n`);
      const post = textEncoder.encode('\nendobj\n');
      chunks.push(pre);
      offset += pre.length;
      for (const part of obj.parts) {
        chunks.push(part);
        offset += part.length;
      }
      chunks.push(post);
      offset += post.length;
    }

    const xrefOffset = offset;
    let xrefStr = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let id = 1; id <= objects.length; id++) {
      xrefStr += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
    }
    xrefStr += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    const xrefBytes = textEncoder.encode(xrefStr);
    chunks.push(xrefBytes);
    offset += xrefBytes.length;

    const total = new Uint8Array(offset);
    let cursor = 0;
    for (const c of chunks) {
      total.set(c, cursor);
      cursor += c.length;
    }
    return total;
  }
}

/**
 * Dibuja los 3 detalles constructivos vectoriales de clima de montaña en la página 4.
 */
function drawMountainDetailsVectors(pdf, startY) {
  const colW = (pdf.contentW - 14) / 3;
  const boxH = 148;

  // Detalle 1: Placa Base 200x200x9.5 mm (3/8") Anti-Succión
  const x1 = pdf.marginL;
  pdf.drawRect(x1, startY, colW, boxH, { fillRgb: [0.98, 0.99, 1], strokeRgb: [0.74, 0.8, 0.88] });
  pdf.drawRect(x1, startY, colW, 18, { fillRgb: [0.11, 0.3, 0.84] });
  pdf.drawText('DET. 1: PLACA BASE 200x200x9.5', x1 + 6, startY + 12.5, { size: 7.4, bold: true, rgb: [1, 1, 1] });
  // Columna concreto + viga corona + placa 200x200 + tubo 100x100 + pernos
  pdf.drawRect(x1 + 52, startY + 95, 60, 42, { fillRgb: [0.78, 0.8, 0.82], strokeRgb: [0.3, 0.35, 0.4] });
  pdf.drawRect(x1 + 28, startY + 84, 108, 12, { fillRgb: [0.72, 0.75, 0.78], strokeRgb: [0.3, 0.35, 0.4] });
  pdf.drawRect(x1 + 56, startY + 78, 52, 6, { fillRgb: [0.2, 0.25, 0.32] }); // placa 200x200 sobre col 250x250
  pdf.drawRect(x1 + 62, startY + 48, 40, 30, { fillRgb: [0.11, 0.31, 0.85], strokeRgb: [0.05, 0.15, 0.5] }); // tubo 100x100
  pdf.drawLine(x1 + 60, startY + 74, x1 + 60, startY + 104, { strokeRgb: [0.9, 0.2, 0.2], lineWidth: 1.5 });
  pdf.drawLine(x1 + 104, startY + 74, x1 + 104, startY + 104, { strokeRgb: [0.9, 0.2, 0.2], lineWidth: 1.5 });
  pdf.drawText('Anillo 100x100 (+3.13 top)', x1 + 28, startY + 42, { size: 6.8, bold: true });
  pdf.drawText('Placa 200x200 + 4 pernos 1/2"', x1 + 18, startY + 144, { size: 6.7 });

  // Detalle 2: Punto Triple Real (6.87, +3.25 m, 7.55 m)
  const x2 = x1 + colW + 7;
  pdf.drawRect(x2, startY, colW, boxH, { fillRgb: [0.98, 0.99, 1], strokeRgb: [0.74, 0.8, 0.88] });
  pdf.drawRect(x2, startY, colW, 18, { fillRgb: [0.92, 0.35, 0.05] });
  pdf.drawText('DET. 2: PUNTO TRIPLE (6.87, 7.55)', x2 + 6, startY + 12.5, { size: 7.2, bold: true, rgb: [1, 1, 1] });
  // Vista en planta esquemática del nodo C3
  const cx = x2 + colW * 0.5;
  const cy = startY + 86;
  pdf.drawRect(cx - 12, cy - 12, 24, 24, { fillRgb: [0.85, 0.87, 0.9], strokeRgb: [0.2, 0.25, 0.3] });
  pdf.drawLine(cx - 48, cy - 42, cx, cy, { strokeRgb: [0.11, 0.31, 0.85], lineWidth: 3.5 }); // Limahoya C2
  pdf.drawLine(cx + 48, cy - 42, cx, cy, { strokeRgb: [0.11, 0.31, 0.85], lineWidth: 3.5 }); // Limahoya C3
  pdf.drawLine(cx, cy, cx, cy + 44, { strokeRgb: [0.11, 0.31, 0.85], lineWidth: 3.5 }); // Viga canal C3->C4
  pdf.drawLine(cx - 52, cy, cx + 52, cy, { strokeRgb: [0.92, 0.35, 0.05], lineWidth: 2.0 }); // Eje 3
  pdf.drawText('Limahoya C2', x2 + 12, startY + 38, { size: 6.8, rgb: [0.11, 0.31, 0.85] });
  pdf.drawText('Limahoya C3', x2 + 105, startY + 38, { size: 6.8, rgb: [0.11, 0.31, 0.85] });
  pdf.drawText('Cartela 3/8" sobre C3', x2 + 34, startY + 142, { size: 6.8, bold: true });

  // Detalle 3: Canal Galvanizada Cal. 24-26 (50-60 cm) sobre 2 rieles 80x40 (sin madera)
  const x3 = x2 + colW + 7;
  pdf.drawRect(x3, startY, colW, boxH, { fillRgb: [0.98, 0.99, 1], strokeRgb: [0.74, 0.8, 0.88] });
  pdf.drawRect(x3, startY, colW, 18, { fillRgb: [0.02, 0.59, 0.41] });
  pdf.drawText('DET. 3: CANAL SOBRE RIELES 80x40', x3 + 5, startY + 12.5, { size: 7.1, bold: true, rgb: [1, 1, 1] });
  // Rieles paralelos 80x40 sosteniendo alas de la canal
  pdf.drawRect(x3 + 32, startY + 72, 12, 24, { fillRgb: [0.02, 0.59, 0.41], strokeRgb: [0.06, 0.12, 0.2] });
  pdf.drawRect(x3 + 122, startY + 72, 12, 24, { fillRgb: [0.02, 0.59, 0.41], strokeRgb: [0.06, 0.12, 0.2] });
  // Sección transversal en V con pestañas dobladas
  pdf.drawPolyline(
    [
      [x3 + 26, startY + 72],
      [x3 + 38, startY + 66],
      [x3 + 52, startY + 106],
      [x3 + 114, startY + 106],
      [x3 + 128, startY + 66],
      [x3 + 140, startY + 72],
    ],
    { strokeRgb: [0.35, 0.42, 0.5], lineWidth: 2.2 }
  );
  // Lámina directa dejando garganta despejada
  pdf.drawLine(x3 + 14, startY + 56, x3 + 58, startY + 86, { strokeRgb: [0.6, 0.2, 0.25], lineWidth: 3.0 });
  pdf.drawLine(x3 + 152, startY + 56, x3 + 108, startY + 86, { strokeRgb: [0.6, 0.2, 0.25], lineWidth: 3.0 });
  pdf.drawText('Pestana doblada 25 mm', x3 + 14, startY + 46, { size: 6.8 });
  pdf.drawText('Garganta despejada >= 20 cm', x3 + 22, startY + 124, { size: 7.0, bold: true });
  pdf.drawText('Rieles 80x40 + Lamina Directa', x3 + 18, startY + 142, { size: 6.8 });

  return startY + boxH + 10;
}

export function buildE04PdfBytes({
  titleImageJpeg,
  referenceImageJpeg,
  stageSnapshots = [],
  steps,
  stages,
  holdPoints = [],
  details = [],
  materialReport,
  engineering,
}) {
  const pdf = new SimplePdfBuilder();
  const geom = engineering.geometry;
  const loads = engineering.loads;

  const imgMain3D = titleImageJpeg ? pdf.registerJpeg(titleImageJpeg) : null;
  const imgRefE04 = referenceImageJpeg ? pdf.registerJpeg(referenceImageJpeg) : null;
  const snapRefs = stageSnapshots.map((s) => ({
    label: s.label,
    img: s.jpeg ? pdf.registerJpeg(s.jpeg) : null,
  }));

  // =========================================================================
  // PÁGINA 1: PORTADA TÉCNICA + FICHA + CAPTURAS
  // =========================================================================
  pdf.addPage();
  pdf.drawRect(pdf.marginL, 44, pdf.contentW, 74, { fillRgb: [0.06, 0.1, 0.18] });
  pdf.drawText('MEMORIA DE OBRA, CÓMPUTO EN BARRAS 6.00 m Y GUÍA DE MONTAJE', pdf.marginL + 12, 67, {
    size: 13.0,
    bold: true,
    rgb: [1, 1, 1],
  });
  pdf.drawText(
    `Estructura Metálica de 3 Capas para Lámina Directa · 19 Col. C1 (H = 3.00 m) · Cumbrera +${geom.ridgeHeightM.toFixed(2)} m`,
    pdf.marginL + 12,
    85,
    { size: 9.1, rgb: [0.78, 0.87, 0.96] }
  );
  pdf.drawText(`Cubierta especificada en obra: ${engineering.tileLabel}`, pdf.marginL + 12, 103, {
    size: 8.8,
    bold: true,
    rgb: [0.99, 0.82, 0.45],
  });

  pdf.drawTable(
    ['Parámetro Geométrico', 'Valor de Obra', 'Resumen Cómputo FFD (6.00 m)', 'Valor Calculado'],
    [
      ['Planta y columnas', '10.30 x 14.40 m · 19 Col. C1 (inc. Col.19 a 5.85 m)', 'Total barras comerciales 6.00 m', `${materialReport.totals.totalBars} barras (${materialReport.totals.totalBoughtMeters} m)`],
      ['Altura columnas / cumbrera', `H = 3.00 m / +${geom.ridgeHeightM.toFixed(2)} m (DeltaH = ${geom.deltaH.toFixed(2)} m)`, 'Acero comprado +3% placas/sold.', `${materialReport.totals.totalSteelKg} kg (${loads.steelPerM2Inclined} kg/m²)`],
      ['Pendiente faldones / limahoyas', `${geom.slopePct}% (${geom.slopeDeg}°) / Valle ${geom.valleySlopePct}%`, 'Desperdicio real de corte FFD', `${materialReport.totals.totalWasteMeters} m (${materialReport.totals.totalWastePct}%)`],
      ['Correas horizontales / alero', `80x40 @ ${geom.purlinSpacing.toFixed(2)} m en pendiente · Alero 0.60 m`, 'Área lámina directa (+8% corte)', `${geom.inclinedAreaM2} m² real / ${geom.purchaseAreaM2} m² compra`],
    ],
    [125, 138, 128, 132],
    126,
    { fontSize: 7.8, rowPad: 3.5 }
  );

  if (imgMain3D) {
    pdf.drawText('Vista Isométrica 3D · 3 Capas Codificadas (Azul 100×100 / Naranja 80×40 / Verde Correas 80×40):', pdf.marginL, 242, {
      size: 9.0,
      bold: true,
    });
    pdf.drawRect(pdf.marginL, 248, pdf.contentW, 252, { fillRgb: [0.95, 0.97, 0.99], strokeRgb: [0.78, 0.83, 0.9] });
    pdf.drawJpegImage(imgMain3D, pdf.marginL + 4, 252, pdf.contentW - 8, 244);
  }

  if (imgRefE04) {
    pdf.drawText('Referencia Arquitectónica / Estructural de Ejes (10.30 x 14.40 m):', pdf.marginL, 514, {
      size: 9.0,
      bold: true,
    });
    pdf.drawRect(pdf.marginL, 520, pdf.contentW, 268, { fillRgb: [1, 1, 1], strokeRgb: [0.78, 0.83, 0.9] });
    pdf.drawJpegImage(imgRefE04, pdf.marginL + 4, 524, pdf.contentW - 8, 260);
  }

  // =========================================================================
  // PÁGINA 2: SUMA POR COLOR + CÓMPUTO EXACTO FFD + JUSTIFICACIÓN DE ALTURA
  // =========================================================================
  pdf.addPage();
  let y = pdf.drawSectionTitle('1A. SUMA TOTAL POR COLOR Y CALIBRE (3 CAPAS PARA LÁMINA DIRECTA)', 44);
  if (Array.isArray(materialReport.byColor)) {
    y = pdf.drawTable(
      ['Capa de Color', 'Calibre', 'Tubos', 'Metros Netos', 'FFD Sep.', 'Peso Neto'],
      materialReport.byColor.map((c) => [
        c.name,
        c.profileName,
        `${c.pieceCount}`,
        `${c.netMeters} m`,
        `${c.separateFfdBars} u`,
        `${c.netWeightKg} kg`,
      ]),
      [195, 92, 42, 66, 62, 66],
      y,
      { fontSize: 7.5, rowPad: 3.2 }
    );
  }

  y = pdf.drawSectionTitle('1B. CONSOLIDADO REAL DE COMPRA EN BARRAS DE 6.00 m (FFD · KERF 5 mm)', y + 2);

  y = pdf.drawTable(
    ['Perfil Estructural', 'Piezas', 'Metros Netos', 'Barras 6.00 m', 'Desperdicio', 'Peso Comprado'],
    [
      ...materialReport.profiles.map((p) => [
        `${p.profile.name}\n(${p.profile.usage})`,
        `${p.pieceCount}`,
        `${p.netMeters} m`,
        `${p.barsToBuy} uds (Ped.+5%: ${p.recommendedOrderBars ?? p.barsToBuy})`,
        `${p.wasteMeters} m (${p.wastePct}%)`,
        `${p.boughtWeightKg} kg`,
      ]),
      ['Placas base 200x200x9.5 mm (3/8"), cartelas y soldadura E7018 (+3%)', '-', '-', '-', '-', `${materialReport.totals.accessoriesKg} kg`],
      [
        'TOTAL ACERO ESTRUCTURAL (LÁMINA DIRECTA)',
        `${materialReport.totals.totalPieces}`,
        `${materialReport.totals.totalNetMeters} m`,
        `${materialReport.totals.totalBars} barras`,
        `${materialReport.totals.totalWasteMeters} m (${materialReport.totals.totalWastePct}%)`,
        `${materialReport.totals.totalSteelKg} kg`,
      ],
    ],
    [195, 42, 68, 68, 76, 74],
    y,
    { fontSize: 7.6, rowPad: 3.5 }
  );

  y = pdf.drawSectionTitle('2. JUSTIFICACIÓN DE ALTURA, PENDIENTES REALES Y ESTRATIGRAFÍA VERTICAL', y + 2);
  const heightBullets = [
    `Planta E-01 (19 columnas C1 H = 3.00 m, Col. 19 en 5.85 m, tramo frontal D4->P19 = 4.45 m) y placas 200x200x9.5 mm: el anillo azul 100x100 deja cara superior en +3.13 m y los canes cortos de 0.60 m resuelven los aleros sin cabios.`,
    `Estratigrafía cara-contra-cara (0.00 cm colisión): cerchas y canes naranjas 80x40 (lomo cumbrera 8.90 m en +${geom.ridgeHeightM.toFixed(2)} m, alero +${geom.eaveHeightM.toFixed(2)} m) sostienen correas horizontales verdes 80x40 @ ${geom.purlinSpacing.toFixed(2)} m y rieles de canal cal. 24-26 para lámina directa (lomo +${(geom.sheetRidgeHeightM ?? geom.ridgeHeightM).toFixed(2)} m).`,
    `Cómputo FFD (${materialReport.totals.totalSteelKg} kg en ${materialReport.totals.totalBars} barras de 6.00 m, 2 calibres comerciales): cumbrera C2/Porche alineada en x = 2.925 m a igual cota (+${geom.ridgeHeightM.toFixed(2)} m), sin piezas < 0.40 m, empalmes > 6.00 m sobre apoyos reales y área inclinada ${geom.inclinedAreaM2} m² (${geom.purchaseAreaM2} m² con +8%).`,
  ];
  for (const b of heightBullets) {
    y = pdf.drawWrappedText(`• ${b}`, pdf.marginL + 4, y, pdf.contentW - 8, { size: 8.4, leading: 11.0 });
    y += 3.5;
  }

  if (Array.isArray(engineering.bodySlopes) && engineering.bodySlopes.length > 0) {
    y = pdf.drawTable(
      ['Faldón / Limahoya', 'Pendiente Real', 'Ángulo Planta', 'Observación Geométrica'],
      engineering.bodySlopes.map((bs) => [
        bs.body,
        `${bs.slopePct}% (${bs.slopeDeg}°)`,
        bs.planAngle,
        bs.note,
      ]),
      [182, 82, 84, 175],
      y + 2,
      { fontSize: 7.2, rowPad: 3 }
    );
  }

  if (engineering.valleySlopeAlert) {
    pdf.drawRect(pdf.marginL, y + 4, pdf.contentW, 38, { fillRgb: [1, 0.94, 0.94], strokeRgb: [0.82, 0.15, 0.15], lineWidth: 1.0 });
    pdf.drawWrappedText(engineering.valleySlopeAlertMsg, pdf.marginL + 8, y + 17, pdf.contentW - 16, {
      size: 8.3,
      bold: true,
      rgb: [0.65, 0.08, 0.08],
    });
  }

  // =========================================================================
  // PÁGINA 3: ANÁLISIS DE CAPACIDAD PORTANTE (LÁMINA DIRECTA · 80x40 vs 60x40)
  // =========================================================================
  pdf.addPage();
  y = pdf.drawSectionTitle('3. ANÁLISIS DE CAPACIDAD PORTANTE (LÁMINA DIRECTA SOBRE CORREAS)', 44);

  y = pdf.drawTable(
    ['Componente de Carga', 'Inclinada (m²)', 'Proyectada Planta (x ' + geom.slopeFactor + ')'],
    [
      ['Acero estructural real (3 capas / 2 calibres FFD)', `${loads.steelPerM2Inclined} kg/m²`, `${(loads.steelPerM2Inclined * geom.slopeFactor).toFixed(1)} kg/m²`],
      [engineering.tileShortLabel, `${loads.sheetKgM2.toFixed(1)} kg/m²`, `${(loads.sheetKgM2 * geom.slopeFactor).toFixed(1)} kg/m²`],
      ['Accesorios / tornillería EPDM / luminarias', `${loads.mepKgM2.toFixed(1)} kg/m²`, `${(loads.mepKgM2 * geom.slopeFactor).toFixed(1)} kg/m²`],
      ['Carga Muerta Total (D)', `${loads.deadInclinedKgM2} kg/m²`, `${loads.deadHorizontalKgM2} kg/m² (${loads.totalDeadTons} t)`],
      ['Carga Viva mantenimiento (Lr > 20°) + Pisada P=100 kg', '-', `Lr = ${loads.liveHoriz} kg/m² · Pisada centro claro = 100 kg`],
      ['Viento de montaña (barlovento / succión en aleros)', '-', `W = +${loads.windHoriz} / -55 kg/m²`],
      ['Servicio Total (D + Lr) / Última LRFD (1.2D+1.6Lr+0.5W)', '-', `${loads.serviceKgM2} kg/m² (${loads.totalServiceTons} t) / LRFD ${loads.lrfdKgM2} kg/m² (${loads.totalLrfdTons} t)`],
    ],
    [255, 100, 168],
    y,
    { fontSize: 7.9, rowPad: 3.5 }
  );

  y = pdf.drawSectionTitle('4. VERIFICACIÓN EN CLAROS 3.43 m: CORREAS 80×40×2.0 vs 60×40×1.8 mm', y + 4);
  y = pdf.drawTable(
    ['Elemento Estructural', 'Demanda vs Capacidad', 'Deflexión / Criterio', 'Uso D/C', 'Estado'],
    engineering.elementChecks.map((el) => [el.element, el.demand, el.deflection, `${el.dcPct}%`, el.status]),
    [136, 166, 121, 48, 52],
    y,
    { fontSize: 7.7, rowPad: 4 }
  );

  // =========================================================================
  // PÁGINA 4: DETALLES CONSTRUCTIVOS DE MONTAÑA + 4 PARADAS OBLIGATORIAS
  // =========================================================================
  pdf.addPage();
  y = pdf.drawSectionTitle('5. DETALLES CONSTRUCTIVOS PARA CLIMA DE MONTAÑA', 44);
  y = drawMountainDetailsVectors(pdf, y);

  y = pdf.drawTable(
    ['Detalle', 'Especificación Técnica', 'Función Estructural / Impermeable'],
    details.map((d) => [d.title, d.spec, d.description]),
    [142, 160, 221],
    y,
    { fontSize: 7.5, rowPad: 3.5 }
  );

  y = pdf.drawSectionTitle('6. ESCANTILLÓN EN PISO Y 4 PARADAS OBLIGATORIAS DE INSPECCIÓN', y + 2);
  pdf.drawTable(
    ['Hito de Control', 'Punto de Inspección Obligatorio', 'Criterio de Aceptación en Obra'],
    holdPoints.map((hp) => [hp.stage, hp.title, hp.criteria]),
    [102, 148, 273],
    y,
    { fontSize: 7.6, rowPad: 3.5 }
  );

  // =========================================================================
  // PÁGINA 5: SECUENCIA VISUAL 3D (6 ETAPAS)
  // =========================================================================
  if (snapRefs.length > 0) {
    pdf.addPage();
    y = pdf.drawSectionTitle('7. SECUENCIA VISUAL 3D DEL MONTAJE (ETAPAS 0 A 5)', 44);
    const cols = 2;
    const gap = 12;
    const cardW = (pdf.contentW - gap) / cols;
    const cardH = 224;
    for (let i = 0; i < snapRefs.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pdf.marginL + col * (cardW + gap);
      const cy = y + row * (cardH + 12);
      pdf.drawRect(x, cy, cardW, cardH, { fillRgb: [0.97, 0.98, 0.99], strokeRgb: [0.76, 0.82, 0.88] });
      pdf.drawRect(x, cy, cardW, 20, { fillRgb: [0.12, 0.18, 0.29] });
      pdf.drawText(snapRefs[i].label, x + 8, cy + 13.5, { size: 8.2, bold: true, rgb: [1, 1, 1] });
      if (snapRefs[i].img) pdf.drawJpegImage(snapRefs[i].img, x + 4, cy + 24, cardW - 8, cardH - 28);
    }
  }

  // =========================================================================
  // PÁGINAS 6+: GUÍA PASO A PASO (22 PASOS) + PLAN DE CORTES HERRERO
  // =========================================================================
  pdf.addPage();
  y = pdf.drawSectionTitle(`8. GUÍA PASO A PASO DE MONTAJE (6 ETAPAS · ${steps.length} PASOS)`, 44);

  let lastStageId = -1;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const stage = stages.find((s) => s.id === step.stageId);
    if (step.stageId !== lastStageId && stage) {
      if (y + 94 > pdf.pageH - 42) {
        pdf.addPage();
        y = 48;
      }
      pdf.drawRect(pdf.marginL, y, pdf.contentW, 19, { fillRgb: [0.14, 0.22, 0.34] });
      pdf.drawText(`${stage.code} · ${stage.title}`, pdf.marginL + 8, y + 13, { size: 8.6, bold: true, rgb: [1, 1, 1] });
      y += 23;
      lastStageId = step.stageId;
    }

    const actionLines = wrapTextLines(`Acción: ${step.action}`, pdf.contentW - 16, 8.0, false);
    const checkLines = wrapTextLines(`Control: ${step.check}`, pdf.contentW - 16, 7.9, false);
    const boxH = 33 + actionLines.length * 10.2 + checkLines.length * 10.0 + 7;

    if (y + boxH > pdf.pageH - 40) {
      pdf.addPage();
      y = 48;
    }

    pdf.drawRect(pdf.marginL, y, pdf.contentW, boxH, {
      fillRgb: i % 2 === 0 ? [0.985, 0.99, 0.995] : [1, 1, 1],
      strokeRgb: [0.8, 0.85, 0.9],
      lineWidth: 0.5,
    });
    pdf.drawText(`Paso ${i + 1}/${steps.length}: ${step.title}`, pdf.marginL + 8, y + 12.5, {
      size: 8.6,
      bold: true,
      rgb: [0.02, 0.35, 0.56],
    });
    pdf.drawText(`Ejes: ${step.axes}  |  Material: ${step.material}`, pdf.marginL + 8, y + 24, {
      size: 7.6,
      rgb: [0.32, 0.38, 0.48],
    });

    let ty = y + 35.5;
    for (const l of actionLines) {
      pdf.drawText(l, pdf.marginL + 8, ty, { size: 8.0, rgb: [0.1, 0.14, 0.22] });
      ty += 10.2;
    }
    for (const l of checkLines) {
      pdf.drawText(l, pdf.marginL + 8, ty, { size: 7.9, rgb: [0.05, 0.38, 0.24] });
      ty += 10.0;
    }
    y += boxH + 5;
  }

  // PLAN DE CORTES PARA EL HERRERO
  pdf.addPage();
  y = pdf.drawSectionTitle('9. PLAN DE CORTES BARRA POR BARRA PARA EL HERRERO (BARRAS DE 6.00 m)', 44);
  for (const p of materialReport.profiles) {
    if (y + 52 > pdf.pageH - 44) {
      pdf.addPage();
      y = 48;
    }
    pdf.drawText(`${p.profile.name} — ${p.barsToBuy} barras de 6.00 m (${p.pieceCount} piezas · Desperdicio ${p.wastePct}%)`, pdf.marginL, y + 10, {
      size: 9.0,
      bold: true,
      rgb: [0.06, 0.12, 0.22],
    });
    y = pdf.drawTable(
      ['Barra #', 'Cortes en Barra de 6.00 m', 'Sobrante'],
      p.cutPlan.map((bar) => [
        `#${bar.barNumber}`,
        bar.cuts.map((c) => `${c.len.toFixed(2)} m (${c.label})`).join(' + '),
        `${bar.waste.toFixed(3)} m`,
      ]),
      [48, 415, 60],
      y + 15,
      { fontSize: 7.3, rowPad: 3 }
    );
  }

  return pdf.buildBytes(
    'MEMORIA DE OBRA Y MONTAJE OPTIMIZADO DEL TECHO',
    `DeltaH=${geom.deltaH.toFixed(2)}m · ${materialReport.totals.totalSteelKg}kg Acero · ${materialReport.totals.totalBars} Barras 6m`
  );
}

export function downloadE04Pdf(options) {
  const bytes = buildE04PdfBytes(options);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Memoria-Montaje-Techo-E05.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { blob, url, filename: 'Memoria-Montaje-Techo-E05.pdf', sizeBytes: bytes.length };
}
