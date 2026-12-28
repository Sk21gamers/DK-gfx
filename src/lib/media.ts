import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type MediaKind = 'thumbnail' | 'logo' | 'avatar';

const MEDIA_PREFIX = 'media://';
const STORAGE_CACHE_PREFIX = 'dkgfx_media_v1_';
const MAX_DATA_URL_LEN = 740_000;
const MAX_BINARY_BYTES = 590_000;

const memoryCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<string | null>>();

export function isMediaRef(url: string | undefined | null): boolean {
  return typeof url === 'string' && /^media:\/\/[a-zA-Z0-9_\-]{1,128}$/.test(url.trim());
}

export function extractMediaId(url: string): string {
  return url.trim().slice(MEDIA_PREFIX.length);
}

function readLocalCache(assetId: string): string | null {
  try {
    return window.localStorage.getItem(STORAGE_CACHE_PREFIX + assetId);
  } catch {
    return null;
  }
}

function writeLocalCache(assetId: string, dataUrl: string): void {
  try {
    window.localStorage.setItem(STORAGE_CACHE_PREFIX + assetId, dataUrl);
  } catch {
    // Ignore storage quota errors (memory cache still serves the session)
  }
}

function removeLocalCache(assetId: string): void {
  try {
    window.localStorage.removeItem(STORAGE_CACHE_PREFIX + assetId);
  } catch {
    // Ignore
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

  // Preserve small animated GIFs or tiny PNGs verbatim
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

function generateAssetId(kind: MediaKind): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${kind}-${Date.now()}-${rand}`;
}

export async function uploadMediaAsset(file: File, kind: MediaKind): Promise<string> {
  const compressed = await compressImageForCloud(file, kind);
  const assetId = generateAssetId(kind);
  const path = `mediaAssets/${assetId}`;

  try {
    await setDoc(doc(db, 'mediaAssets', assetId), {
      dataUrl: compressed.dataUrl,
      mimeType: compressed.mimeType,
      byteSize: compressed.byteSize,
      kind,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  memoryCache.set(assetId, compressed.dataUrl);
  writeLocalCache(assetId, compressed.dataUrl);
  return `${MEDIA_PREFIX}${assetId}`;
}

export async function deleteMediaAssetIfManaged(url: string | undefined | null): Promise<void> {
  if (!isMediaRef(url)) return;
  const assetId = extractMediaId(url!);
  const path = `mediaAssets/${assetId}`;
  memoryCache.delete(assetId);
  removeLocalCache(assetId);
  try {
    await deleteDoc(doc(db, 'mediaAssets', assetId));
  } catch (err) {
    console.warn('Could not delete old media asset:', path, err);
  }
}

export function getCachedMediaUrl(url: string): string | null {
  if (!isMediaRef(url)) return url;
  const assetId = extractMediaId(url);
  const mem = memoryCache.get(assetId);
  if (mem) return mem;
  const stored = readLocalCache(assetId);
  if (stored) {
    memoryCache.set(assetId, stored);
    return stored;
  }
  return null;
}

export async function resolveMediaUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (!isMediaRef(url)) return url;

  const cached = getCachedMediaUrl(url);
  if (cached) return cached;

  const assetId = extractMediaId(url);
  const existing = inflightRequests.get(assetId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const snap = await getDoc(doc(db, 'mediaAssets', assetId));
      if (!snap.exists()) return null;
      const dataUrl = String(snap.data()?.dataUrl || '');
      if (!dataUrl.startsWith('data:image/')) return null;
      memoryCache.set(assetId, dataUrl);
      writeLocalCache(assetId, dataUrl);
      return dataUrl;
    } catch (err) {
      console.error('Failed to load cloud image:', assetId, err);
      return null;
    } finally {
      inflightRequests.delete(assetId);
    }
  })();

  inflightRequests.set(assetId, promise);
  return promise;
}
