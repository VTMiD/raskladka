// js/qr-barcode.js

export function makeQrSvg(text, opts = {}) {
  if (typeof qrcode === 'undefined') {
    console.warn('QR: библиотека qrcode-generator не загружена');
    return '';
  }
  try {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();

    const cellSize = Math.max(1, Number(opts.cellSize) || 3);
    const margin = opts.margin != null ? Math.max(0, Number(opts.margin)) : 2;
    const modules = qr.getModuleCount();
    const size = (modules + margin * 2) * cellSize;

    let svg = qr.createSvgTag({
      cellSize,
      margin,
      scalable: false,
    });

    if (!/\bxmlns\s*=/i.test(svg)) {
      svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    svg = ensureSvgDimensions(svg, size, size);
    svg = ensureWhiteBackground(svg, size, size);

    return svg;
  } catch (e) {
    console.warn('QR generation failed:', e);
    return '';
  }
}

export function makeBarcodeSvg(text, opts = {}) {
  if (typeof JsBarcode === 'undefined') {
    console.warn('Barcode: библиотека JsBarcode не загружена');
    return '';
  }
  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svg, String(text), {
      format: opts.format || 'CODE128',
      width: opts.width || 1.2,
      height: opts.height || 36,
      displayValue: false,
      margin: 0,
      background: '#ffffff',
      lineColor: '#000000',
    });
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

    let out = svg.outerHTML;
    const w = Number(svg.getAttribute('width')) || 240;
    const h = Number(svg.getAttribute('height')) || 60;
    out = ensureSvgDimensions(out, w, h);
    out = ensureWhiteBackground(out, w, h);
    return out;
  } catch (e) {
    console.warn('Barcode generation failed:', e);
    return '';
  }
}

/**
 * Синхронно рисует QR прямо на canvas и возвращает PNG data-URI.
 * Надёжнее, чем SVG → Image → canvas, особенно для html2canvas / jsPDF.
 */
export function makeQrPngDataUri(text, opts = {}) {
  if (typeof qrcode === 'undefined') {
    console.warn('QR: библиотека qrcode-generator не загружена');
    return '';
  }
  try {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();

    const count = qr.getModuleCount();
    const margin = opts.margin != null ? Math.max(0, Number(opts.margin)) : 2;
    const cellSize = Math.max(1, Number(opts.cellSize) || 8);
    const size = (count + margin * 2) * cellSize;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#000000';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(
            (c + margin) * cellSize,
            (r + margin) * cellSize,
            cellSize,
            cellSize
          );
        }
      }
    }

    return canvas.toDataURL('image/png');
  } catch (e) {
    console.warn('QR PNG generation failed:', e);
    return '';
  }
}

function ensureSvgDimensions(svgString, fallbackW, fallbackH) {
  const openTagMatch = svgString.match(/<svg\b[^>]*>/i);
  if (!openTagMatch) return svgString;

  let openTag = openTagMatch[0];
  const hasNumericW = /\bwidth\s*=\s*["']?\d+(?:\.\d+)?(?:px)?["']?/i.test(openTag);
  const hasNumericH = /\bheight\s*=\s*["']?\d+(?:\.\d+)?(?:px)?["']?/i.test(openTag);

  let targetW = fallbackW || 256;
  let targetH = fallbackH || 256;

  const vbMatch = openTag.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vbMatch) {
    targetW = Math.max(1, Math.round(parseFloat(vbMatch[1])));
    targetH = Math.max(1, Math.round(parseFloat(vbMatch[2])));
  }

  if (!hasNumericW) {
    if (/\bwidth\s*=/i.test(openTag)) {
      openTag = openTag.replace(/\bwidth\s*=\s*["'][^"']*["']/i, `width="${targetW}"`);
    } else {
      openTag = openTag.replace(/<svg\b/i, `<svg width="${targetW}"`);
    }
  }

  if (!hasNumericH) {
    if (/\bheight\s*=/i.test(openTag)) {
      openTag = openTag.replace(/\bheight\s*=\s*["'][^"']*["']/i, `height="${targetH}"`);
    } else {
      openTag = openTag.replace(/<svg\b/i, `<svg height="${targetH}"`);
    }
  }

  return svgString.replace(openTagMatch[0], openTag);
}

function ensureWhiteBackground(svgString, fallbackW, fallbackH) {
  const openTagMatch = svgString.match(/<svg\b[^>]*>/i);
  if (!openTagMatch) return svgString;

  const openTag = openTagMatch[0];
  const afterOpen = svgString.slice(openTagMatch.index + openTag.length);

  if (/^\s*<(?:rect|path)\b[^>]*fill\s*=\s*["'](?:#fff|#ffffff|white|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))["']/i.test(afterOpen)) {
    return svgString;
  }

  const bgRect = `<rect x="0" y="0" width="100%" height="100%" fill="#ffffff"/>`;
  const idx = openTagMatch.index + openTag.length;
  return svgString.slice(0, idx) + bgRect + svgString.slice(idx);
}

// ═══ Конвертация SVG → PNG (dataURL) ═══
export async function svgToPngDataUri(svgString, width = 256, height = 256) {
  return new Promise((resolve, reject) => {
    if (!svgString) {
      reject(new Error('empty svg'));
      return;
    }

    const outW = Math.max(1, Math.round(Number(width) || 256));
    const outH = Math.max(1, Math.round(Number(height) || 256));

    let normalized = String(svgString).trim();

    if (!/\bxmlns\s*=/i.test(normalized)) {
      normalized = normalized.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    normalized = ensureSvgDimensions(normalized, outW, outH);
    normalized = ensureWhiteBackground(normalized, outW, outH);

    const img = new Image();
    img.width = outW;
    img.height = outH;

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('svgToPngDataUri timeout'));
      }
    }, 8000);

    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      try {
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('canvas 2d context unavailable');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);

        const natW = img.naturalWidth || outW;
        const natH = img.naturalHeight || outH;
        const scale = Math.min(outW / natW, outH / natH);
        const drawW = Math.max(1, Math.round(natW * scale));
        const drawH = Math.max(1, Math.round(natH * scale));
        const dx = Math.round((outW - drawW) / 2);
        const dy = Math.round((outH - drawH) / 2);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, dx, dy, drawW, drawH);

        resolve(canvas.toDataURL('image/png'));
      } catch (e) {
        reject(e);
      }
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error('svg image load error'));
    };

    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(normalized);
  });
}