import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const IMAGES_DIR = path.resolve(__dirname, '..');
const THREE_DIR = path.join(__dirname, 'node_modules', 'three');

const PORT = Number(process.env.PORT) || 5173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const IMAGE_META = {
  'plano-estructural.jpeg': {
    label: 'Plano E-01 · Cimentación, Ejes y Columnas',
    category: 'Planos Estructurales',
    order: 1,
    description: 'Planta estructural con ejes A–D (10.30 m) y 1–5 (14.40 m), y las 18 columnas C1 de 25×25 cm.',
  },
  'columnas.jpeg': {
    label: 'Plano E-02 · Columnas Levantadas (H = 3.00 m)',
    category: 'Planos Estructurales',
    order: 2,
    description: 'Isométrica 3D de vigas de cimentación y columnas C1 levantadas a 3.00 m de altura.',
  },
  'plano-estructural-montaje-techo.jpeg': {
    label: 'Plano E-05 · Solo Estructura Metálica del Techo',
    category: 'Estructura de Acero',
    order: 3,
    description: 'Isométrica 3D de cerchas en celosía, cumbreras, limatesas, limahoyas y correas tipo C @ 0.70 m.',
  },
  'montaje-estructural-con-techo.jpeg': {
    label: 'Plano E-04 · Cubierta Traslúcida sobre Acero',
    category: 'Estructura de Acero',
    order: 4,
    description: 'Superposición de la cubierta multi-hastial de teja roja sobre el armazón metálico.',
  },
  'casa con plano.jpeg': {
    label: 'Plano A-01 · Planta Arquitectónica y Ejes',
    category: 'Arquitectura',
    order: 5,
    description: 'Distribución interior de la vivienda acotada sobre los ejes estructurales A–D y 1–5.',
  },
  'casa-separada.png': {
    label: 'Volumen de Casa Separada (Base y Vigas)',
    category: 'Despiece',
    order: 6,
    description: 'Cuerpo inferior de la vivienda sin cubierta mostrando vigas corona y columnas del porche.',
  },
  'techo-separado.png': {
    label: 'Techo Separado · Vista Frontal/Lateral',
    category: 'Despiece',
    order: 7,
    description: 'Cubierta completa aislada con los cuatro cuerpos, hastial del porche con celosías y aleros.',
  },
  'techo-arriba.png': {
    label: 'Techo Separado · Vista en Planta (Arriba)',
    category: 'Despiece',
    order: 8,
    description: 'Vista cenital del techo completo mostrando cumbreras, limatesas, limahoyas y caída de aguas.',
  },
  'casa-techo-separada.jpeg': {
    label: 'Casa y Techo Separados en Elevación',
    category: 'Despiece',
    order: 9,
    description: 'Vista explosionada vertical separando la cubierta completa del nivel de vigas corona.',
  },
  'casa-plano.jpg': {
    label: 'Render Original de la Vivienda Terminada',
    category: 'Referencia Final',
    order: 10,
    description: 'Fotografía de referencia de la casa terminada con cubierta de teja roja y cenefas.',
  },
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(body);
}

async function serveFile(res, filePath) {
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.readFile(filePath);
    const isCodeAsset = ['.html', '.css', '.js', '.mjs', '.json'].includes(ext);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': isCodeAsset ? 'no-store, no-cache, must-revalidate' : 'public, max-age=300',
    });
    res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      res.writeHead(404);
      res.end('Not found');
    } else {
      res.writeHead(500);
      res.end('Internal server error');
    }
  }
}

function safeResolve(baseDir, reqSubPath) {
  const normalized = path.normalize(reqSubPath).replace(/^([/\\])+/, '');
  const resolved = path.resolve(baseDir, normalized);
  if (!resolved.startsWith(baseDir + path.sep) && resolved !== baseDir) {
    return null;
  }
  return resolved;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad URL');
    return;
  }

  if (pathname === '/api/imagenes') {
    try {
      const entries = await fs.readdir(IMAGES_DIR, { withFileTypes: true });
      const images = [];
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;
        const stat = await fs.stat(path.join(IMAGES_DIR, entry.name));
        const meta = IMAGE_META[entry.name] || {
          label: entry.name,
          category: 'Referencia',
          order: 99,
          description: 'Imagen de referencia del proyecto.',
        };
        images.push({
          filename: entry.name,
          url: `/imagenes/${encodeURIComponent(entry.name)}`,
          sizeBytes: stat.size,
          ...meta,
        });
      }
      images.sort((a, b) => a.order - b.order || a.filename.localeCompare(b.filename));
      sendJson(res, 200, { folder: IMAGES_DIR, count: images.length, images });
    } catch (err) {
      sendJson(res, 500, { error: 'No se pudo leer la carpeta de imágenes', detail: err.message });
    }
    return;
  }

  if (pathname.startsWith('/imagenes/')) {
    const rawName = pathname.slice('/imagenes/'.length);
    const safeName = path.basename(rawName);
    if (!safeName || safeName !== rawName) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    const target = path.join(IMAGES_DIR, safeName);
    await serveFile(res, target);
    return;
  }

  if (pathname.startsWith('/three/')) {
    const sub = pathname.slice('/three/'.length);
    const target = safeResolve(THREE_DIR, sub);
    if (!target) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    await serveFile(res, target);
    return;
  }

  if (pathname === '/montaje-e04') {
    res.writeHead(302, { Location: '/montaje-e04/' });
    res.end();
    return;
  }

  let staticSub = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (staticSub.endsWith('/')) {
    staticSub += 'index.html';
  }
  const target = safeResolve(ROOT_DIR, staticSub);
  if (!target) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  await serveFile(res, target);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Visor Anterior (Despiece Atrás): http://localhost:${PORT}/`);
  console.log(`Visor Nuevo (Montaje E-04):      http://localhost:${PORT}/montaje-e04/`);
  console.log(`Sirviendo imágenes de: ${IMAGES_DIR}`);
});
