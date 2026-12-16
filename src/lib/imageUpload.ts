const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_BYTES = 8 * 1024 * 1024;
const TARGET_MAX_DIMENSION = 1400;
const RECOMPRESS_THRESHOLD_BYTES = 700 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result) {
        resolve(reader.result);
      } else {
        reject(new Error('No se pudo leer la fotografía seleccionada.'));
      }
    };
    reader.onerror = () => reject(new Error('No se pudo leer la fotografía seleccionada.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo procesar la fotografía seleccionada.'));
    img.src = src;
  });
}

/**
 * Validates an uploaded image (JPG, PNG, WebP <= 8 MB) and downscales large
 * camera photos so payloads stay well under serverless limits (4.5 MB on Vercel)
 * and upload rapidly on rural mobile connections.
 */
export async function readOptimizedImageFile(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Elige una fotografía en formato JPG, PNG o WebP.');
  }
  if (file.size === 0 || file.size > MAX_RAW_BYTES) {
    throw new Error('La fotografía debe pesar menos de 8 MB.');
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return readAsDataUrl(file);
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    const longestSide = Math.max(width, height);

    if (!width || !height || (longestSide <= TARGET_MAX_DIMENSION && file.size <= RECOMPRESS_THRESHOLD_BYTES)) {
      return await readAsDataUrl(file);
    }

    const scale = longestSide > TARGET_MAX_DIMENSION ? TARGET_MAX_DIMENSION / longestSide : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return await readAsDataUrl(file);
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressed = canvas.toDataURL('image/jpeg', 0.84);
    if (compressed.startsWith('data:image/jpeg;base64,')) {
      return compressed;
    }
    return await readAsDataUrl(file);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
