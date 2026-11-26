/**
 * PaperFlow - Helper pemrosesan & kompresi gambar di browser
 */

const TRANSPARENT_MIME_TYPES = new Set([
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar.'));
    img.src = src;
  });
}

export async function processUploadedImage(
  file: File,
  maxDimension = 1200,
): Promise<{ dataUrl: string; aspectRatio: number }> {
  const rawDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadImage(rawDataUrl);
    const origW = img.naturalWidth || img.width || 1;
    const origH = img.naturalHeight || img.height || 1;
    const aspectRatio = origH > 0 ? origW / origH : 1;

    let targetW = origW;
    let targetH = origH;
    if (origW > maxDimension || origH > maxDimension) {
      const scale = Math.min(maxDimension / origW, maxDimension / origH);
      targetW = Math.max(1, Math.round(origW * scale));
      targetH = Math.max(1, Math.round(origH * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { dataUrl: rawDataUrl, aspectRatio };
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const isPngLike = TRANSPARENT_MIME_TYPES.has(file.type.toLowerCase());
    const dataUrl = isPngLike
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.88);

    return { dataUrl, aspectRatio };
  } catch {
    return { dataUrl: rawDataUrl, aspectRatio: 1 };
  }
}
