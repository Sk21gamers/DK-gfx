export type MediaKind = 'thumbnail' | 'logo' | 'avatar';

const ADMIN_TOKEN_KEY = 'dkgfx_admin_token';
const MAX_DATA_URL_LEN = 740_000;
const MAX_BINARY_BYTES = 590_000;

function getStoredAdminToken(): string {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function estimateBase64Bytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return dataUrl.length;
  const b64 = dataUrl.slice(comma + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(1, Math.floor((b64.length * 3) / 4) - padding);
}

function getMimeFromDataUrl(dataUrl: string): 'image/webp' | 'image/jpeg' | 'image/png' | 'image/gif' {
  const match = /^data:(image\/(?:webp|jpeg|png|gif));base64,/i.exec(dataUrl);
  const raw = (match?.[1] || 'image/jpeg').toLowerCase();
  if (raw === 'image/webp' || raw === 'image/jpeg' || raw === 'image/png' || raw === 'image/gif') {
    return raw;
  }
  return 'image/jpeg';
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image. Please choose a JPG, PNG, WEBP, or GIF file.'));
    };
    img.src = objectUrl;
  });
}

function renderToDataUrl(
  img: HTMLImageElement,
  maxDim: number,
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png',
  quality: number
): string {
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processor unavailable in this browser.');
  }
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return mimeType === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL(mimeType, quality);
}

function readRawDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageForCloud(
  file: File,
  kind: MediaKind
): Promise<{ dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' | 'image/png' | 'image/gif'; byteSize: number }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, WEBP, or GIF).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Please pick an image smaller than 15 MB.');
  }

  if (file.type === 'image/gif' && file.size <= MAX_BINARY_BYTES) {
    const raw = await readRawDataUrl(file);
    const bytes = estimateBase64Bytes(raw);
    if (raw.length <= MAX_DATA_URL_LEN && bytes <= MAX_BINARY_BYTES) {
      return { dataUrl: raw, mimeType: 'image/gif', byteSize: bytes };
    }
  }

  const img = await loadImageElement(file);
  const keepAlpha = kind === 'logo' || file.type === 'image/png' || file.type === 'image/webp';

  const attempts: Array<{ maxDim: number; mime: 'image/webp' | 'image/jpeg' | 'image/png'; quality: number }> =
    kind === 'logo'
      ? [
          { maxDim: 640, mime: 'image/webp', quality: 0.88 },
          { maxDim: 512, mime: 'image/webp', quality: 0.82 },
          { maxDim: 480, mime: 'image/png', quality: 1 },
          { maxDim: 384, mime: 'image/webp', quality: 0.72 },
          { maxDim: 512, mime: 'image/jpeg', quality: 0.82 },
        ]
      : kind === 'avatar'
      ? [
          { maxDim: 256, mime: 'image/webp', quality: 0.82 },
          { maxDim: 256, mime: 'image/jpeg', quality: 0.8 },
          { maxDim: 160, mime: 'image/jpeg', quality: 0.72 },
        ]
      : keepAlpha
      ? [
          { maxDim: 1280, mime: 'image/webp', quality: 0.82 },
          { maxDim: 1280, mime: 'image/webp', quality: 0.72 },
          { maxDim: 1024, mime: 'image/webp', quality: 0.74 },
          { maxDim: 1024, mime: 'image/jpeg', quality: 0.78 },
          { maxDim: 860, mime: 'image/jpeg', quality: 0.72 },
          { maxDim: 720, mime: 'image/jpeg', quality: 0.65 },
        ]
      : [
          { maxDim: 1280, mime: 'image/webp', quality: 0.82 },
          { maxDim: 1280, mime: 'image/jpeg', quality: 0.8 },
          { maxDim: 1120, mime: 'image/jpeg', quality: 0.74 },
          { maxDim: 960, mime: 'image/jpeg', quality: 0.7 },
          { maxDim: 800, mime: 'image/jpeg', quality: 0.65 },
          { maxDim: 680, mime: 'image/jpeg', quality: 0.6 },
        ];

  for (const attempt of attempts) {
    const dataUrl = renderToDataUrl(img, attempt.maxDim, attempt.mime, attempt.quality);
    const mimeType = getMimeFromDataUrl(dataUrl);
    const byteSize = estimateBase64Bytes(dataUrl);
    if (
      dataUrl.startsWith(`data:${mimeType};base64,`) &&
      dataUrl.length <= MAX_DATA_URL_LEN &&
      byteSize <= MAX_BINARY_BYTES
    ) {
      return { dataUrl, mimeType, byteSize };
    }
  }

  throw new Error('Image is still too large after compression. Try a smaller JPG or WEBP file.');
}

export async function uploadMediaAsset(file: File, kind: MediaKind): Promise<string> {
  const compressed = await compressImageForCloud(file, kind);
  const token = getStoredAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'fetch',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch('/api/admin/upload-image', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({
      imageData: compressed.dataUrl,
      prefix: kind === 'thumbnail' ? 'work' : kind,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || 'Could not upload image right now.');
  }
  return payload.url;
}
