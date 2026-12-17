export const MAX_UPLOAD_IMAGE_BYTES = 2 * 1024 * 1024;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|bmp|heic|heif)$/i;
const SIDE_STEPS = [1920, 1440, 1280, 960, 720, 560];
const QUALITY_STEPS = [0.84, 0.7, 0.56, 0.42];

export const isImageFile = (file) => {
  if (!file || typeof file !== 'object') return false;
  const type = String(file.type || '').toLowerCase();
  if (type.startsWith('image/')) return true;
  return IMAGE_EXT_RE.test(String(file.name || ''));
};

const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });

const canvasToBlob = (canvas, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

export async function compressImageUnderLimit(file, maxBytes = MAX_UPLOAD_IMAGE_BYTES) {
  if (!file || !isImageFile(file) || Number(file.size || 0) <= maxBytes) {
    return file;
  }
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const naturalW = img.naturalWidth || img.width || 0;
    const naturalH = img.naturalHeight || img.height || 0;
    if (!naturalW || !naturalH) return file;

    const maxDim = Math.max(naturalW, naturalH);
    const baseName = String(file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
    let bestBlob = null;

    for (const targetSide of SIDE_STEPS) {
      const scale = Math.min(1, targetSide / maxDim);
      const w = Math.max(120, Math.round(naturalW * scale));
      const h = Math.max(120, Math.round(naturalH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of QUALITY_STEPS) {
        const blob = await canvasToBlob(canvas, quality);
        if (!blob) continue;
        if (!bestBlob || blob.size < bestBlob.size) {
          bestBlob = blob;
        }
        if (blob.size <= maxBytes) {
          return new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
        }
      }
    }

    if (bestBlob && bestBlob.size < file.size) {
      return new File([bestBlob], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
    }
    return file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressFormDataFiles(formData, maxBytes = MAX_UPLOAD_IMAGE_BYTES) {
  if (!(formData instanceof FormData)) return formData;
  const entries = Array.from(formData.entries());
  const needsWork = entries.some(
    ([, val]) => val instanceof File && isImageFile(val) && Number(val.size || 0) > maxBytes,
  );
  if (!needsWork) return formData;

  const next = new FormData();
  for (const [key, val] of entries) {
    if (val instanceof File && isImageFile(val) && Number(val.size || 0) > maxBytes) {
      const compressed = await compressImageUnderLimit(val, maxBytes);
      next.append(key, compressed, compressed.name);
    } else {
      next.append(key, val);
    }
  }
  return next;
}
