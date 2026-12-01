export interface Point {
  x: number;
  y: number;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png'): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode canvas image.'));
    }, type);
  });
}

export function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image blob.'));
    };
    img.src = url;
  });
}

/**
 * Decodes a user-selected image File into a size-normalized HTMLCanvasElement
 * ready for the Cat Cutout Studio.
 */
export async function loadImageFileToCanvas(
  file: File,
  maxSide = 760
): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, etc.).');
  }
  const img = await loadImageFromBlob(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (srcW === 0 || srcH === 0) {
    throw new Error('Selected image appears to be empty.');
  }

  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

/**
 * Runs @imgly/background-removal lazily in the browser.
 * Returns a transparent foreground Blob, or throws if unavailable/offline.
 */
export async function runAutoBackgroundRemoval(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (statusText: string) => void
): Promise<Blob> {
  const sourceBlob = await canvasToBlob(sourceCanvas, 'image/png');
  onProgress?.('Loading AI cat cutout...');
  const { removeBackground } = await import('@imgly/background-removal');

  const resultBlob = await removeBackground(sourceBlob, {
    model: 'isnet_quint8',
    output: { format: 'image/png' },
    progress: (key: string, current: number, total: number) => {
      if (!onProgress) return;
      if (total > 0) {
        const pct = Math.min(99, Math.round((current / total) * 100));
        if (key.includes('fetch')) {
          onProgress(`Preparing cutout model (${pct}%)...`);
        } else {
          onProgress(`Snipping out street cat (${pct}%)...`);
        }
      }
    },
  });
  return resultBlob;
}

/**
 * Flood-fills transparent alpha starting at (startX, startY) across similar colors.
 * Useful as a 1-tap Magic Eraser for pavement, grass, or walls around the cat.
 */
export function magicEraseAt(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance = 38
): boolean {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  const { width, height } = canvas;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return false;

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const startIdx = (sy * width + sx) * 4;
  if (data[startIdx + 3] < 12) return false;

  const targetR = data[startIdx];
  const targetG = data[startIdx + 1];
  const targetB = data[startIdx + 2];
  const maxDistSq = tolerance * tolerance * 3;

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const startPos = sy * width + sx;
  queue[tail++] = startPos;
  visited[startPos] = 1;

  let changed = 0;

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    if (data[idx + 3] < 12) continue;

    const dr = data[idx] - targetR;
    const dg = data[idx + 1] - targetG;
    const db = data[idx + 2] - targetB;
    const distSq = dr * dr + dg * dg + db * db;

    if (distSq > maxDistSq) continue;

    // Soften pixels right near the tolerance threshold
    if (distSq > maxDistSq * 0.72) {
      data[idx + 3] = Math.min(data[idx + 3], 70);
    } else {
      data[idx + 3] = 0;
    }
    changed++;

    const px = pos % width;
    const py = (pos - px) / width;

    if (px > 0 && !visited[pos - 1]) {
      visited[pos - 1] = 1;
      queue[tail++] = pos - 1;
    }
    if (px < width - 1 && !visited[pos + 1]) {
      visited[pos + 1] = 1;
      queue[tail++] = pos + 1;
    }
    if (py > 0 && !visited[pos - width]) {
      visited[pos - width] = 1;
      queue[tail++] = pos - width;
    }
    if (py < height - 1 && !visited[pos + width]) {
      visited[pos + width] = 1;
      queue[tail++] = pos + width;
    }
  }

  if (changed > 0) {
    ctx.putImageData(imgData, 0, 0);
    return true;
  }
  return false;
}

/**
 * Keeps only pixels inside the user's freehand lasso polygon (destination-in mask),
 * with slight edge softening so the cat sticker blends cleanly onto grass.
 */
export function applyLassoCutout(canvas: HTMLCanvasElement, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = canvas.width;
  maskCanvas.height = canvas.height;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) return false;

  maskCtx.fillStyle = '#000';
  maskCtx.filter = 'blur(1.5px)';
  maskCtx.beginPath();
  maskCtx.moveTo(polygon[0].x, polygon[0].y);
  for (let i = 1; i < polygon.length; i++) {
    maskCtx.lineTo(polygon[i].x, polygon[i].y);
  }
  maskCtx.closePath();
  maskCtx.fill();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.restore();
  return true;
}

/**
 * Paint transparency (erase) or paint pixels back from the original snapshot (restore).
 */
export function paintBrushStroke(
  workCanvas: HTMLCanvasElement,
  originalCanvas: HTMLCanvasElement,
  from: Point,
  to: Point,
  radius: number,
  mode: 'erase' | 'restore'
): void {
  const ctx = workCanvas.getContext('2d');
  if (!ctx) return;

  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.max(2, radius * 0.3)));

  if (mode === 'erase') {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Restore mode: clip to brush path and copy pixels from originalCanvas
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  ctx.clip();
  ctx.drawImage(originalCanvas, 0, 0);
  ctx.restore();
}

/**
 * Counts how many pixels are still opaque; returns 0..1 coverage ratio.
 */
export function getOpaqueCoverage(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let opaque = 0;
  const total = canvas.width * canvas.height;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 20) opaque++;
  }
  return total > 0 ? opaque / total : 0;
}

/**
 * Crops tightly around the non-transparent cat silhouette, normalizes output size
 * for crisp rendering in the garden, and returns a transparent PNG data URL + aspectRatio.
 */
export function exportTrimmedCutout(
  canvas: HTMLCanvasElement,
  maxOutputDim = 440
): { imageDataUrl: string; aspectRatio: number } {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error('The cutout is completely empty. Tap Reset or Restore to bring back your cat!');
  }

  const pad = 6;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

  const scale = Math.min(1, maxOutputDim / Math.max(sw, sh));
  const outW = Math.max(24, Math.round(sw * scale));
  const outH = Math.max(24, Math.round(sh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Could not initialize export canvas.');
  }

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, outW, outH);

  return {
    imageDataUrl: outCanvas.toDataURL('image/png'),
    aspectRatio: Number((outW / outH).toFixed(4)),
  };
}
