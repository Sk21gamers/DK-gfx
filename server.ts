import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import {
  initDatabase,
  getMeta,
  setMeta,
  getSiteConfig,
  saveSiteConfig,
  getCategories,
  saveCategories,
  listPortfolio,
  addPortfolio,
  updatePortfolio,
  deletePortfolio,
  listServices,
  addService,
  updateService,
  deleteService,
  listTestimonials,
  addTestimonial,
  updateTestimonial,
  deleteTestimonial,
  listFaqs,
  addFaq,
  updateFaq,
  deleteFaq,
  listOrders,
  addOrder,
  updateOrder,
  deleteOrder,
  createSession,
  findValidSession,
  deleteSession,
  hashPassword,
  verifyPassword,
  setDatabaseOnSaveHook,
  replaceStoreData,
  saveMedia,
  getMedia,
  deleteMedia,
  type StoreData,
} from './lib/db.ts';
import {
  getGitHubSyncStatus,
  pullStoreFromGitHub,
  scheduleGitHubPush,
} from './lib/github-sync.ts';
import {
  NOTIFICATION_SETTING_KEYS,
  getPublicNotificationSummary,
  sendOrderNotification,
  validateHttpUrl,
  validateOutboundWebhookUrl,
} from './lib/notifications.ts';

try {
  dotenv.config();
} catch (err) {
  console.warn('dotenv.config skipped:', err);
}

const THIS_FILE = fileURLToPath(import.meta.url);
const THIS_DIR = path.dirname(THIS_FILE);
const RUNNING_FROM_DIST = path.basename(THIS_DIR) === 'dist';
const ROOT_DIR = RUNNING_FROM_DIST ? path.resolve(THIS_DIR, '..') : process.cwd();
const DIST_DIR = RUNNING_FROM_DIST ? THIS_DIR : path.join(ROOT_DIR, 'dist');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const CUSTOM_UPLOADS_DIR = path.join(UPLOADS_DIR, 'custom');
const PUBLIC_UPLOADS_DIR = path.join(ROOT_DIR, 'public', 'uploads');

const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const LOGIN_RATE_WINDOW_MS = 1000 * 60 * 15;
const LOGIN_MAX_ATTEMPTS = 10;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

let activeCustomUploadsDir = CUSTOM_UPLOADS_DIR;
try {
  fs.mkdirSync(activeCustomUploadsDir, { recursive: true });
} catch {
  activeCustomUploadsDir = '/tmp/dkgfx-uploads/custom';
  try {
    fs.mkdirSync(activeCustomUploadsDir, { recursive: true });
  } catch (err) {
    console.warn('Could not create fallback uploads dir:', err);
  }
}

const db = initDatabase(ENV_ADMIN_PASSWORD || undefined, ROOT_DIR);

function getSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;
  let stored = getMeta(db, 'session_secret');
  if (!stored) {
    stored = crypto.randomBytes(32).toString('hex');
    setMeta(db, 'session_secret', stored);
  }
  return stored;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const cookies: Record<string, string> = Object.create(null);
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      cookies[k] = decodeURIComponent(v);
    } catch {
      cookies[k] = v;
    }
  }
  return cookies;
}

function hashSessionToken(token: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(token).digest('hex');
}

function isAdminClaimed(): boolean {
  return Boolean(getMeta(db, 'admin_password_hash'));
}

function verifyAdminPasswordInput(password: string): boolean {
  if (ENV_ADMIN_PASSWORD.length > 0) {
    const inputBuf = Buffer.from(password, 'utf8');
    const envBuf = Buffer.from(ENV_ADMIN_PASSWORD, 'utf8');
    if (inputBuf.length !== envBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(inputBuf, envBuf);
  }
  const storedHash = getMeta(db, 'admin_password_hash');
  if (!storedHash) return false;
  return verifyPassword(password, storedHash);
}

function extractRawToken(req: Request): string {
  const authHeader = String(req.headers.authorization || '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req);
  return cookies.dkgfx_session || '';
}

function getAuthenticatedSession(req: Request) {
  const rawToken = extractRawToken(req);
  if (!rawToken) return null;
  return findValidSession(db, hashSessionToken(rawToken));
}

function verifyMutationOrigin(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest' || req.headers['x-requested-with'] === 'fetch') {
    return true;
  }
  const origin = req.headers.origin;
  if (!origin) return true;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!hostHeader) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === hostHeader;
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (isMutation && !verifyMutationOrigin(req)) {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  const session = getAuthenticatedSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  return next();
}

function setSessionCookie(req: Request, res: Response, rawToken: string) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isSecure) {
    res.setHeader(
      'Set-Cookie',
      `dkgfx_session=${encodeURIComponent(rawToken)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAge}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `dkgfx_session=${encodeURIComponent(rawToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`
    );
  }
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    'dkgfx_session=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0'
  );
}

function saveBase64Image(dataUrl: string, prefix = 'img'): string {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl || '');
  if (!match) {
    throw new Error('Unsupported image format. Use PNG, JPG, WEBP, or GIF.');
  }
  let mimeType = match[1].toLowerCase();
  if (mimeType === 'image/jpg') mimeType = 'image/jpeg';
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    throw new Error('Image size must be under 4 MB.');
  }
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'img';
  const mediaId = `${safePrefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  saveMedia(db, mediaId, mimeType, base64Data);
  return `/api/media/${mediaId}`;
}

function cleanupManagedImage(imageUrl: string | undefined | null) {
  if (!imageUrl) return;
  if (imageUrl.startsWith('/api/media/')) {
    const mediaId = imageUrl.replace(/^\/api\/media\//, '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (mediaId) deleteMedia(db, mediaId);
    return;
  }
  if (imageUrl.startsWith('/uploads/custom/')) {
    const filename = imageUrl.replace(/^\/uploads\/custom\//, '');
    const target = path.resolve(activeCustomUploadsDir, filename);
    if (target.startsWith(activeCustomUploadsDir + path.sep) && fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
}

function normalizeImageInput(imageData: unknown, imageUrl: unknown, prefix = 'img'): string {
  if (typeof imageData === 'string' && imageData.startsWith('data:image/')) {
    return saveBase64Image(imageData, prefix);
  }
  const url = String(imageUrl || '').trim();
  if (!url) return '';
  if (
    url.startsWith('/api/media/') ||
    url.startsWith('/uploads/') ||
    url.startsWith('/assets/') ||
    url.startsWith('/src/assets/')
  ) {
    return url;
  }

  const driveFileMatch =
    /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i.exec(url) ||
    /drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/i.exec(url);
  if (driveFileMatch) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1280`;
  }

  if (!validateHttpUrl(url)) {
    throw new Error('Invalid image URL. Provide an http(s) URL or upload an image file.');
  }
  return url;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + LOGIN_RATE_WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + LOGIN_RATE_WINDOW_MS;
  }
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  loginAttempts.set(ip, entry);
  return true;
}

function getPublicPortfolioPayload() {
  const categories = getCategories(db);
  return {
    siteConfig: { ...getSiteConfig(db), categories },
    categories,
    portfolio: listPortfolio(db),
    services: listServices(db),
    testimonials: listTestimonials(db),
    faqs: listFaqs(db),
  };
}

// Health check & downloadable clean archive
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/healthz', (_req, res) => {
  res.status(200).send('ok');
});

app.get('/download/dk-gfx-portfolio.zip', (_req, res) => {
  const zipPath = path.resolve(ROOT_DIR, 'exports', 'dk-gfx-portfolio.zip');
  if (!fs.existsSync(zipPath)) {
    return res.status(404).json({ error: 'Zip archive not found' });
  }
  return res.download(zipPath, 'dk-gfx-portfolio.zip');
});

// Serve uploaded media images stored in DB (persists across Render restarts & GitHub sync)
app.get('/api/media/:id', (req, res) => {
  const id = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!id) {
    return res.status(400).json({ error: 'Invalid media id' });
  }
  const entry = getMedia(db, id);
  if (!entry) {
    return res.status(404).json({ error: 'Media asset not found' });
  }
  const buf = Buffer.from(entry.dataBase64, 'base64');
  res.setHeader('Content-Type', entry.mimeType || 'image/webp');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(buf);
});

// Serve uploaded custom and public/uploads assets safely with path traversal check
app.get('/uploads/*', (req, res) => {
  const rawRel = req.path.replace(/^\/uploads\//, '');
  let rel = '';
  try {
    rel = decodeURIComponent(rawRel);
  } catch {
    return res.status(400).json({ error: 'Invalid path' });
  }
  const candidates: Array<[string, string]> = [
    [UPLOADS_DIR, path.resolve(UPLOADS_DIR, rel)],
    ['/tmp/dkgfx-uploads', path.resolve('/tmp/dkgfx-uploads', rel)],
    [PUBLIC_UPLOADS_DIR, path.resolve(PUBLIC_UPLOADS_DIR, rel)],
    [path.join(DIST_DIR, 'uploads'), path.resolve(DIST_DIR, 'uploads', rel)],
  ];

  for (const [base, full] of candidates) {
    if (full.startsWith(base + path.sep) && fs.existsSync(full) && !fs.statSync(full).isDirectory()) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.sendFile(full);
    }
  }
  return res.status(404).json({ error: 'Asset not found' });
});

// Real-time public content sync via Server-Sent Events
const portfolioEventClients = new Set<Response>();
let portfolioVersion = Date.now();

function broadcastPortfolioUpdate(reason: string) {
  portfolioVersion = Date.now();
  const payload = `event: update\ndata: ${JSON.stringify({ version: portfolioVersion, reason })}\n\n`;
  for (const client of portfolioEventClients) {
    try {
      client.write(payload);
    } catch {
      portfolioEventClients.delete(client);
    }
  }
}

app.get('/api/portfolio-events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ version: portfolioVersion })}\n\n`);
  portfolioEventClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      portfolioEventClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    portfolioEventClients.delete(res);
  });
});

// Public portfolio content API
app.get('/api/portfolio-data', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json({ ...getPublicPortfolioPayload(), version: portfolioVersion });
});

// Public order submission endpoint
app.post('/api/orders', async (req, res) => {
  try {
    const body = req.body || {};
    const fullName = String(body.fullName || '').trim();
    const contact = String(body.contact || '').trim();
    const service = String(body.service || '').trim();
    const videoTopic = String(body.videoTopic || body.projectDescription || '').trim();

    if (fullName.length < 2 || fullName.length > 100) {
      return res.status(400).json({ error: 'Please enter your full name (2–100 characters).' });
    }
    if (contact.length < 3 || contact.length > 100) {
      return res.status(400).json({ error: 'Please enter a valid Instagram ID or WhatsApp number.' });
    }
    if (!service || service.length > 80) {
      return res.status(400).json({ error: 'Please select a service.' });
    }
    if (videoTopic.length > 2000) {
      return res.status(400).json({ error: 'Project description is too long (max 2000 characters).' });
    }

    const orderCode = `DK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const savedOrder = addOrder(db, {
      order_code: orderCode,
      full_name: fullName,
      contact,
      service,
      project_description: videoTopic,
      video_topic: videoTopic,
    });

    const notifyResult = await sendOrderNotification(db, savedOrder, false);
    updateOrder(db, savedOrder.id, {
      notification_status: notifyResult.status,
      notification_detail: notifyResult.detail,
    });

    return res.status(201).json({
      ok: true,
      orderCode: savedOrder.order_code,
      notificationStatus: notifyResult.status,
      notificationDetail: notifyResult.detail,
    });
  } catch (err) {
    console.error('Order submit error:', err);
    return res.status(500).json({ error: 'Could not save order right now.' });
  }
});

// Admin Auth & First-run setup (simple direct password login, GitHub/JSON persisted)
app.get('/api/admin/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const setupRequired = ENV_ADMIN_PASSWORD.length === 0 && !isAdminClaimed();
  return res.json({
    authenticated: Boolean(getAuthenticatedSession(req)),
    setupRequired,
    envManaged: ENV_ADMIN_PASSWORD.length > 0,
    githubSync: getGitHubSyncStatus(),
  });
});

app.post('/api/admin/setup', (req, res) => {
  if (!verifyMutationOrigin(req)) {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  if (ENV_ADMIN_PASSWORD.length > 0 || isAdminClaimed()) {
    return res.status(403).json({ error: 'Admin password is already configured.' });
  }
  const password = String(req.body?.password || '');
  if (password.length < 6) {
    return res.status(400).json({ error: 'Choose an admin password with at least 6 characters.' });
  }
  setMeta(db, 'admin_password_hash', hashPassword(password));
  const rawToken = crypto.randomBytes(32).toString('hex');
  createSession(db, hashSessionToken(rawToken), Date.now() + SESSION_TTL_MS);
  setSessionCookie(req, res, rawToken);
  return res.status(201).json({ ok: true, token: rawToken });
});

app.post('/api/admin/login', (req, res) => {
  if (!verifyMutationOrigin(req)) {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
  }
  const password = String(req.body?.password || '');
  if (!verifyAdminPasswordInput(password)) {
    return res.status(401).json({ error: 'Incorrect password.' });
  }
  loginAttempts.delete(ip);
  const rawToken = crypto.randomBytes(32).toString('hex');
  createSession(db, hashSessionToken(rawToken), Date.now() + SESSION_TTL_MS);
  setSessionCookie(req, res, rawToken);
  return res.json({ ok: true, token: rawToken });
});

app.post('/api/admin/logout', (req, res) => {
  const rawToken = extractRawToken(req);
  if (rawToken) {
    deleteSession(db, hashSessionToken(rawToken));
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

// Protected Admin CMS routes
app.use('/api/admin', requireAdmin);

app.get('/api/admin/dashboard', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ...getPublicPortfolioPayload(),
    orders: listOrders(db),
    notifications: getPublicNotificationSummary(db),
    githubSync: getGitHubSyncStatus(),
  });
});

app.put('/api/admin/site-config', (req, res) => {
  const previousLogo = getSiteConfig(db).aboutLogoUrl;
  const body = req.body || {};
  if (Array.isArray(body.categories)) {
    saveCategories(db, body.categories);
  }
  const updated = saveSiteConfig(db, body);
  if (previousLogo && previousLogo !== updated.aboutLogoUrl) {
    cleanupManagedImage(previousLogo);
  }
  broadcastPortfolioUpdate('site-config');
  res.json({
    ok: true,
    siteConfig: { ...updated, categories: getCategories(db) },
  });
});

app.post('/api/admin/upload-image', (req, res) => {
  try {
    const body = req.body || {};
    const prefix = String(body.prefix || 'logo').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'asset';
    const url = normalizeImageInput(body.imageData, body.image_url, prefix);
    if (!url) {
      return res.status(400).json({ error: 'Please select an image file to upload.' });
    }
    return res.status(201).json({ ok: true, url });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
  }
});

app.put('/api/admin/categories', (req, res) => {
  const categories = saveCategories(db, req.body?.categories);
  broadcastPortfolioUpdate('categories');
  res.json({ ok: true, categories });
});

app.post('/api/admin/portfolio', (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 120);
    const category = String(body.category || 'Selected').trim().slice(0, 40) || 'Selected';
    const rowGroup = [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : 1;
    const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
    const imageUrl = normalizeImageInput(body.imageData, body.image_url, 'work');
    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload an image or provide a valid image URL.' });
    }
    const item = addPortfolio(db, {
      title,
      category,
      row_group: rowGroup,
      image_url: imageUrl,
      sort_order: sortOrder,
    });
    broadcastPortfolioUpdate('portfolio-add');
    return res.status(201).json({ ok: true, item });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save item.' });
  }
});

app.put('/api/admin/portfolio/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = listPortfolio(db).find((p) => p.id === id);
    if (!existing) return res.status(404).json({ error: 'Portfolio item not found' });

    const body = req.body || {};
    const nextImage =
      body.imageData || body.image_url
        ? normalizeImageInput(body.imageData, body.image_url, 'work')
        : existing.image_url;

    const item = updatePortfolio(db, id, {
      title: body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title,
      category:
        body.category !== undefined ? String(body.category).trim().slice(0, 40) || existing.category : existing.category,
      row_group: [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : existing.row_group,
      sort_order:
        body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
          ? Number(body.sort_order)
          : existing.sort_order,
      image_url: nextImage || existing.image_url,
    });

    if (nextImage && existing.image_url !== nextImage) {
      cleanupManagedImage(existing.image_url);
    }

    broadcastPortfolioUpdate('portfolio-update');
    return res.json({ ok: true, item });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update item.' });
  }
});

app.delete('/api/admin/portfolio/:id', (req, res) => {
  const id = Number(req.params.id);
  const removed = deletePortfolio(db, id);
  if (!removed) return res.status(404).json({ error: 'Portfolio item not found' });

  cleanupManagedImage(removed.image_url);
  broadcastPortfolioUpdate('portfolio-delete');
  return res.json({ ok: true });
});

app.post('/api/admin/services', (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim().slice(0, 120);
  const description = String(body.description || '').trim().slice(0, 500);
  const icon = String(body.icon || 'sparkles').trim().slice(0, 40);
  const serviceOption = String(body.service_option || title).trim().slice(0, 80);
  const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
  if (!title || !description) {
    return res.status(400).json({ error: 'Service title and description are required.' });
  }
  const service = addService(db, {
    title,
    description,
    icon,
    service_option: serviceOption,
    sort_order: sortOrder,
  });
  broadcastPortfolioUpdate('service-add');
  return res.status(201).json({ ok: true, service });
});

app.put('/api/admin/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = listServices(db).find((s) => s.id === id);
  if (!existing) return res.status(404).json({ error: 'Service not found' });
  const body = req.body || {};
  const service = updateService(db, id, {
    title: String(body.title ?? existing.title).trim().slice(0, 120),
    description: String(body.description ?? existing.description).trim().slice(0, 500),
    icon: String(body.icon ?? existing.icon).trim().slice(0, 40),
    service_option: String(body.service_option ?? existing.service_option).trim().slice(0, 80),
    sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
  });
  broadcastPortfolioUpdate('service-update');
  return res.json({ ok: true, service });
});

app.delete('/api/admin/services/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!deleteService(db, id)) return res.status(404).json({ error: 'Service not found' });
  broadcastPortfolioUpdate('service-delete');
  return res.json({ ok: true });
});

app.post('/api/admin/testimonials', (req, res) => {
  try {
    const body = req.body || {};
    const clientName = String(body.client_name || '').trim().slice(0, 100);
    const reviewText = String(body.review_text || '').trim().slice(0, 800);
    if (!reviewText) {
      return res.status(400).json({ error: 'Review text is required.' });
    }
    const testimonial = addTestimonial(db, {
      client_name: clientName,
      client_role: String(body.client_role || '').trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Number(body.rating || 5))),
      review_text: reviewText,
      avatar_url: normalizeImageInput(body.avatarData, body.avatar_url, 'avatar'),
      is_sample: body.is_sample ? 1 : 0,
      sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0,
    });
    broadcastPortfolioUpdate('testimonial-add');
    return res.status(201).json({ ok: true, testimonial });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add review.' });
  }
});

app.put('/api/admin/testimonials/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = listTestimonials(db).find((t) => t.id === id);
    if (!existing) return res.status(404).json({ error: 'Testimonial not found' });
    const body = req.body || {};
    const avatarUrl =
      body.avatarData || body.avatar_url !== undefined
        ? normalizeImageInput(body.avatarData, body.avatar_url, 'avatar')
        : existing.avatar_url;
    const testimonial = updateTestimonial(db, id, {
      client_name: String(body.client_name ?? existing.client_name).trim().slice(0, 100),
      client_role: String(body.client_role ?? existing.client_role).trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Number(body.rating ?? existing.rating))),
      review_text: String(body.review_text ?? existing.review_text).trim().slice(0, 800),
      avatar_url: avatarUrl,
      is_sample: body.is_sample !== undefined ? (body.is_sample ? 1 : 0) : existing.is_sample,
      sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
    });
    broadcastPortfolioUpdate('testimonial-update');
    return res.json({ ok: true, testimonial });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update review.' });
  }
});

app.delete('/api/admin/testimonials/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!deleteTestimonial(db, id)) return res.status(404).json({ error: 'Testimonial not found' });
  broadcastPortfolioUpdate('testimonial-delete');
  return res.json({ ok: true });
});

app.post('/api/admin/faqs', (req, res) => {
  const body = req.body || {};
  const question = String(body.question || '').trim().slice(0, 240);
  const answer = String(body.answer || '').trim().slice(0, 1000);
  const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
  if (!question || !answer) {
    return res.status(400).json({ error: 'Question and answer are required.' });
  }
  const faq = addFaq(db, { question, answer, sort_order: sortOrder });
  broadcastPortfolioUpdate('faq-add');
  return res.status(201).json({ ok: true, faq });
});

app.put('/api/admin/faqs/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = listFaqs(db).find((f) => f.id === id);
  if (!existing) return res.status(404).json({ error: 'FAQ not found' });
  const body = req.body || {};
  const faq = updateFaq(db, id, {
    question: String(body.question ?? existing.question).trim().slice(0, 240),
    answer: String(body.answer ?? existing.answer).trim().slice(0, 1000),
    sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
  });
  broadcastPortfolioUpdate('faq-update');
  return res.json({ ok: true, faq });
});

app.delete('/api/admin/faqs/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!deleteFaq(db, id)) return res.status(404).json({ error: 'FAQ not found' });
  broadcastPortfolioUpdate('faq-delete');
  return res.json({ ok: true });
});

app.put('/api/admin/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  const allowed = ['new', 'in_progress', 'completed', 'archived'] as const;
  const existing = listOrders(db).find((o) => o.id === id);
  if (!existing) return res.status(404).json({ error: 'Order not found' });
  const status = allowed.includes(req.body?.status) ? req.body.status : existing.status;
  const order = updateOrder(db, id, { status });
  return res.json({ ok: true, order });
});

app.delete('/api/admin/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!deleteOrder(db, id)) return res.status(404).json({ error: 'Order not found' });
  return res.json({ ok: true });
});

app.put('/api/admin/notifications', (req, res) => {
  const body = req.body || {};
  if (body.discord_webhook_url && !validateOutboundWebhookUrl(String(body.discord_webhook_url).trim(), ['discord.com', 'discordapp.com'])) {
    return res.status(400).json({ error: 'Invalid Discord webhook URL.' });
  }
  if (body.custom_webhook_url && !validateOutboundWebhookUrl(String(body.custom_webhook_url).trim())) {
    return res.status(400).json({ error: 'Invalid or restricted custom webhook URL.' });
  }
  for (const key of NOTIFICATION_SETTING_KEYS) {
    if (body[key] !== undefined) {
      setMeta(db, `notify_${key}`, String(body[key]).trim());
    }
  }
  return res.json({ ok: true, notifications: getPublicNotificationSummary(db) });
});

app.post('/api/admin/notifications/test', async (_req, res) => {
  const sampleOrder = {
    order_code: 'DK-TEST01',
    full_name: 'Test Creator',
    contact: '@test_creator',
    service: 'Custom Thumbnails',
    video_topic: 'Test notification from DK GFX Admin Panel',
    created_at: new Date().toISOString(),
  };
  const result = await sendOrderNotification(db, sampleOrder, true);
  return res.json({ ok: result.status === 'sent', result });
});

app.put('/api/admin/password', (req, res) => {
  if (ENV_ADMIN_PASSWORD.length > 0) {
    return res.status(400).json({
      error: 'Admin password is managed by the ADMIN_PASSWORD environment secret.',
    });
  }
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const storedHash = getMeta(db, 'admin_password_hash');
  if (!storedHash || !verifyPassword(currentPassword, storedHash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  setMeta(db, 'admin_password_hash', hashPassword(newPassword));
  return res.json({ ok: true });
});

async function startServer() {
  const remoteStore = await pullStoreFromGitHub<StoreData>();
  if (remoteStore) {
    replaceStoreData(db, remoteStore, ENV_ADMIN_PASSWORD || undefined);
    console.log('Loaded latest portfolio database from GitHub sync.');
  }
  // Ensure session secret exists before enabling automatic GitHub pushes
  getSessionSecret();
  setDatabaseOnSaveHook(db, (data) => {
    scheduleGitHubPush(data);
  });

  const isCloudRuntime =
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.RENDER) ||
    Boolean(process.env.RAILWAY_ENVIRONMENT);
  const isProd =
    process.env.NODE_ENV === 'production' ||
    isCloudRuntime ||
    RUNNING_FROM_DIST;

  const hasBuiltIndex = fs.existsSync(path.join(DIST_DIR, 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasBuiltIndex) {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found' });
      }
      return res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    console.warn(`Production dist directory not found at ${DIST_DIR}; serving API only.`);
  }

  const parsedPort = Number.parseInt(process.env.PORT || '', 10);
  const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
  const HOST = isCloudRuntime ? '0.0.0.0' : process.env.HOST || '0.0.0.0';
  const server = app.listen(PORT, HOST, () => {
    console.log(
      `DK GFX Portfolio running at http://${HOST}:${PORT} (mode=${isProd ? 'production' : 'dev'}, dist=${hasBuiltIndex}, dbWritable=${db.writable}, githubSync=${getGitHubSyncStatus().enabled}, node=${process.version})`
    );
  });
  server.on('error', (err) => {
    console.error('Server listen error:', err);
    process.exit(1);
  });
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
