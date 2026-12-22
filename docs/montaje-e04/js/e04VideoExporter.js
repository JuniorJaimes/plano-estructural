/**
 * Grabador de video HD (1280×720, 30 fps) de la secuencia animada de montaje optimizado.
 * Compone en tiempo real el viewport 3D WebGL junto con el HUD técnico (etapa, paso,
 * perfil/color, altura ΔH, acero total FFD y tipo de cubierta).
 */

export function pickSupportedVideoMime() {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, ext: c.ext };
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
  ctx.closePath();
}

function truncateText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 4 && ctx.measureText(`${s}...`).width > maxW) {
    s = s.slice(0, -1);
  }
  return `${s}...`;
}

export async function recordE04AssemblyVideo({
  getWebGLCanvas,
  renderFrame,
  setStep,
  getStepInfo,
  getHudSummary,
  totalSteps,
  stepDurationMs = 950,
  onProgress,
  signal,
}) {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Este navegador no soporta MediaRecorder para grabar video.');
  }

  const width = 1280;
  const height = 720;
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');

  if (!offscreen.captureStream) {
    throw new Error('Este navegador no soporta canvas.captureStream().');
  }

  const { mimeType, ext } = pickSupportedVideoMime();
  const stream = offscreen.captureStream(30);
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_200_000 })
    : new MediaRecorder(stream, { videoBitsPerSecond: 4_200_000 });

  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      if (signal?.aborted) {
        reject(new DOMException('Grabación cancelada por el usuario', 'AbortError'));
        return;
      }
      const finalMime = recorder.mimeType || mimeType || `video/${ext}`;
      const blob = new Blob(chunks, { type: finalMime });
      const url = URL.createObjectURL(blob);
      const filename = `montaje-techo-E05.${ext}`;
      resolve({ blob, url, filename, mimeType: finalMime });
    };
    recorder.onerror = (ev) => {
      for (const track of stream.getTracks()) track.stop();
      reject(ev.error || new Error('Error durante la grabación de video'));
    };
  });

  const finalHoldMs = 1800;
  const totalDurationMs = totalSteps * stepDurationMs + finalHoldMs;

  let currentRecordedStep = -1;
  let lastFrameMs = performance.now();
  const startMs = lastFrameMs;

  if (signal) {
    signal.addEventListener(
      'abort',
      () => {
        if (recorder.state !== 'inactive') recorder.stop();
      },
      { once: true }
    );
  }

  setStep(0);
  currentRecordedStep = 0;
  recorder.start(250);

  const hudSummaryText = getHudSummary
    ? getHudSummary()
    : '19 Col. C1 · 3 Capas · Correas 80×40 + Lámina Directa';

  const drawFrameLoop = () => {
    if (signal?.aborted) return;

    const now = performance.now();
    const dt = Math.min((now - lastFrameMs) / 1000, 0.06);
    lastFrameMs = now;
    const elapsed = now - startMs;

    const targetStep = Math.min(totalSteps - 1, Math.floor(elapsed / stepDurationMs));
    if (targetStep !== currentRecordedStep) {
      currentRecordedStep = targetStep;
      setStep(targetStep);
    }

    renderFrame(dt);
    const glCanvas = getWebGLCanvas();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    const glAspect = glCanvas.width / Math.max(1, glCanvas.height);
    const targetAspect = width / height;
    let dw = width;
    let dh = height;
    let dx = 0;
    let dy = 0;
    if (glAspect > targetAspect) {
      dh = width / glAspect;
      dy = (height - dh) * 0.5;
    } else {
      dw = height * glAspect;
      dx = (width - dw) * 0.5;
    }
    ctx.drawImage(glCanvas, dx, dy, dw, dh);

    // Banda superior técnica
    ctx.fillStyle = 'rgba(11, 17, 27, 0.86)';
    ctx.fillRect(0, 0, width, 46);
    ctx.fillStyle = '#1d4ed8';
    drawRoundedRect(ctx, 16, 10, 102, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12.5px system-ui, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PLANO E-05', 67, 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14.5px system-ui, Segoe UI, sans-serif';
    ctx.fillText('MONTAJE LÁMINA DIRECTA (3 CAPAS) · 10.30 × 14.40 m · 19 COL. C1', 130, 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fcd34d';
    ctx.font = 'bold 12.5px system-ui, Segoe UI, sans-serif';
    ctx.fillText(truncateText(ctx, hudSummaryText, 440), width - 16, 28);

    // Banda inferior técnica
    const info = getStepInfo(currentRecordedStep);
    ctx.fillStyle = 'rgba(11, 17, 27, 0.88)';
    ctx.fillRect(0, height - 104, width, 104);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    drawRoundedRect(ctx, 18, height - 90, 118, 24, 999);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 12px system-ui, Segoe UI, sans-serif';
    ctx.fillText(info.stageCode, 77, height - 74);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16.5px system-ui, Segoe UI, sans-serif';
    ctx.fillText(
      truncateText(ctx, `Paso ${currentRecordedStep + 1}/${totalSteps}: ${info.title}`, width - 290),
      148,
      height - 72
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px system-ui, Segoe UI, sans-serif';
    ctx.fillText(
      truncateText(ctx, `Ejes: ${info.axes}  |  Material: ${info.material}`, width - 36),
      18,
      height - 46
    );

    const pct = Math.min(1, elapsed / totalDurationMs);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    drawRoundedRect(ctx, 18, height - 26, width - 36, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    drawRoundedRect(ctx, 18, height - 26, Math.max(12, (width - 36) * pct), 10, 5);
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 14px system-ui, Segoe UI, sans-serif';
    ctx.fillText(`${Math.round(pct * 100)}%`, width - 18, height - 72);

    if (onProgress) {
      onProgress({
        stepIndex: currentRecordedStep,
        totalSteps,
        pct: Math.round(pct * 100),
        stepTitle: info.title,
      });
    }

    if (elapsed >= totalDurationMs) {
      if (recorder.state !== 'inactive') recorder.stop();
      return;
    }

    requestAnimationFrame(drawFrameLoop);
  };

  requestAnimationFrame(drawFrameLoop);

  const result = await stopPromise;
  const durationSec = Number((totalDurationMs / 1000).toFixed(1));

  const a = document.createElement('a');
  a.href = result.url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  return { ...result, durationSec };
}
