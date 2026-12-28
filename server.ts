import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import {
  initDatabase,
  getSiteConfig,
  saveSiteConfig,
  getCategories,
  saveCategories,
  hashPassword,
  verifyPassword,
} from './lib/db.ts';
import {
  NOTIFICATION_SETTING_KEYS,
  getPublicNotificationSummary,
  sendOrderNotification,
  validateHttpUrl,
  validateOutboundWebhookUrl,
} from './lib/notifications.ts';

dotenv.config();

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const CUSTOM_UPLOADS_DIR = path.join(UPLOADS_DIR, 'custom');
const PUBLIC_UPLOADS_DIR = path.join(ROOT_DIR, 'public', 'uploads');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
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
  fs.mkdirSync(activeCustomUploadsDir, { recursive: true });
}
const db = initDatabase(ENV_ADMIN_PASSWORD || undefined);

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
  return crypto.createHmac('sha256', SESSION_SECRET).update(token).digest('hex');
}

function isAdminClaimed(): boolean {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash') as
    | { value: string }
    | undefined;
  return Boolean(row && row.value);
}

function verifyAdminPasswordInput(password: string): boolean {
  if (ENV_ADMIN_PASSWORD.length > 0) {
    const inputBuf = Buffer.from(password, 'utf8');
    const envBuf = Buffer.from(ENV_ADMIN_PASSWORD, 'utf8');
    if (inputBuf.length !== envBuf.length) {
      // Hash comparison fallback to keep timing consistent
      return false;
    }
    return crypto.timingSafeEqual(inputBuf, envBuf);
  }
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash') as
    | { value: string }
    | undefined;
  if (!row) return false;
  return verifyPassword(password, row.value);
}

function getAuthenticatedSession(req: Request) {
  const cookies = parseCookies(req);
  const rawToken = cookies.dkgfx_session;
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();
  db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(now);
  const row = db
    .prepare('SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ? AND expires_at > ?')
    .get(tokenHash, now);
  return row || null;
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
      `dkgfx_session=${encodeURIComponent(rawToken)}; HttpOnly; SameSite=None; Secure; Partitioned; Path=/; Max-Age=${maxAge}`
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
  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl || '');
  if (!match) {
    throw new Error('Unsupported image format. Use PNG, JPG, WEBP, or GIF.');
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error('Image size must be under 8 MB.');
  }
  const filename = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const fullPath = path.resolve(activeCustomUploadsDir, filename);
  if (!fullPath.startsWith(activeCustomUploadsDir + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/custom/${filename}`;
}

function normalizeImageInput(imageData: unknown, imageUrl: unknown, prefix = 'img'): string {
  if (typeof imageData === 'string' && imageData.startsWith('data:image/')) {
    return saveBase64Image(imageData, prefix);
  }
  const url = String(imageUrl || '').trim();
  if (!url) return '';
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/')) return url;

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
  return {
    siteConfig: getSiteConfig(db),
    categories: getCategories(db),
    portfolio: db
      .prepare(
        'SELECT id, title, category, row_group, image_url, sort_order, created_at FROM portfolio_items ORDER BY sort_order ASC, id ASC'
      )
      .all(),
    services: db
      .prepare('SELECT id, title, description, icon, service_option, sort_order FROM services ORDER BY sort_order ASC, id ASC')
      .all(),
    testimonials: db
      .prepare(
        'SELECT id, client_name, client_role, rating, review_text, avatar_url, is_sample, sort_order FROM testimonials ORDER BY sort_order ASC, id ASC'
      )
      .all(),
    faqs: db
      .prepare('SELECT id, question, answer, sort_order FROM faqs ORDER BY sort_order ASC, id ASC')
      .all(),
  };
}

// Serve uploaded custom and public/uploads assets safely with path traversal check
app.get('/uploads/*', (req, res) => {
  const rawRel = req.path.replace(/^\/uploads\//, '');
  let rel = '';
  try {
    rel = decodeURIComponent(rawRel);
  } catch {
    return res.status(400).json({ error: 'Invalid path' });
  }
  const candidateA = path.resolve(UPLOADS_DIR, rel);
  const candidateB = path.resolve(PUBLIC_UPLOADS_DIR, rel);
  const candidateC = path.resolve('/tmp/dkgfx-uploads', rel);

  if (
    candidateA.startsWith(UPLOADS_DIR + path.sep) &&
    fs.existsSync(candidateA) &&
    !fs.statSync(candidateA).isDirectory()
  ) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(candidateA);
  }
  if (
    candidateC.startsWith('/tmp/dkgfx-uploads' + path.sep) &&
    fs.existsSync(candidateC) &&
    !fs.statSync(candidateC).isDirectory()
  ) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(candidateC);
  }
  if (
    candidateB.startsWith(PUBLIC_UPLOADS_DIR + path.sep) &&
    fs.existsSync(candidateB) &&
    !fs.statSync(candidateB).isDirectory()
  ) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(candidateB);
  }
  return res.status(404).json({ error: 'Asset not found' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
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
    const info = db
      .prepare(
        'INSERT INTO orders (order_code, full_name, contact, service, project_description, video_topic) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(orderCode, fullName, contact, service, videoTopic, videoTopic);

    const savedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid) as {
      id: number;
      order_code: string;
      full_name: string;
      contact: string;
      service: string;
      project_description: string;
      video_topic: string;
      created_at: string;
    };

    const notifyResult = await sendOrderNotification(db, savedOrder, false);
    db.prepare('UPDATE orders SET notification_status = ?, notification_detail = ? WHERE id = ?').run(
      notifyResult.status,
      notifyResult.detail,
      savedOrder.id
    );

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

// Admin Auth & First-run setup
app.get('/api/admin/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const setupRequired = ENV_ADMIN_PASSWORD.length === 0 && !isAdminClaimed();
  return res.json({
    authenticated: Boolean(getAuthenticatedSession(req)),
    setupRequired,
    envManaged: ENV_ADMIN_PASSWORD.length > 0,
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
  if (password.length < 8) {
    return res.status(400).json({ error: 'Choose an admin password with at least 8 characters.' });
  }
  const existing = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash');
  if (existing) {
    return res.status(403).json({ error: 'Admin password is already configured.' });
  }
  db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(
    'admin_password_hash',
    hashPassword(password)
  );
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(tokenHash, expiresAt);
  setSessionCookie(req, res, rawToken);
  return res.status(201).json({ ok: true });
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
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(tokenHash, expiresAt);
  setSessionCookie(req, res, rawToken);
  return res.json({ ok: true });
});

app.post('/api/admin/logout', (req, res) => {
  const cookies = parseCookies(req);
  if (cookies.dkgfx_session) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(
      hashSessionToken(cookies.dkgfx_session)
    );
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
    orders: db.prepare('SELECT * FROM orders ORDER BY id DESC').all(),
    notifications: getPublicNotificationSummary(db),
  });
});

app.put('/api/admin/site-config', (req, res) => {
  const updated = saveSiteConfig(db, req.body || {});
  broadcastPortfolioUpdate('site-config');
  res.json({ ok: true, siteConfig: updated });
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
    const category = String(body.category || 'Thumbnails').trim().slice(0, 40) || 'Thumbnails';
    const rowGroup = [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : 1;
    const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
    const imageUrl = normalizeImageInput(body.imageData, body.image_url, 'work');
    if (!imageUrl) {
      return res.status(400).json({ error: 'Please upload an image or provide a valid image URL.' });
    }
    const info = db
      .prepare(
        'INSERT INTO portfolio_items (title, category, row_group, image_url, sort_order) VALUES (?, ?, ?, ?, ?)'
      )
      .run(title, category, rowGroup, imageUrl, sortOrder);
    broadcastPortfolioUpdate('portfolio-add');
    return res.status(201).json({
      ok: true,
      item: db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(info.lastInsertRowid),
    });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save item.' });
  }
});

app.put('/api/admin/portfolio/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id) as
      | { id: number; title: string; category: string; row_group: number; image_url: string; sort_order: number }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Portfolio item not found' });

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title;
    const category =
      body.category !== undefined ? String(body.category).trim().slice(0, 40) || existing.category : existing.category;
    const rowGroup = [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : existing.row_group;
    const sortOrder =
      body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
        ? Number(body.sort_order)
        : existing.sort_order;
    const nextImage =
      body.imageData || body.image_url
        ? normalizeImageInput(body.imageData, body.image_url, 'work')
        : existing.image_url;

    db.prepare(
      'UPDATE portfolio_items SET title = ?, category = ?, row_group = ?, image_url = ?, sort_order = ? WHERE id = ?'
    ).run(title, category, rowGroup, nextImage || existing.image_url, sortOrder, id);

    broadcastPortfolioUpdate('portfolio-update');
    return res.json({
      ok: true,
      item: db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id),
    });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update item.' });
  }
});

app.delete('/api/admin/portfolio/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id) as
    | { id: number; image_url: string }
    | undefined;
  if (!existing) return res.status(404).json({ error: 'Portfolio item not found' });

  db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(id);
  if (existing.image_url.startsWith('/uploads/custom/')) {
    const filename = existing.image_url.replace(/^\/uploads\/custom\//, '');
    const target = path.resolve(activeCustomUploadsDir, filename);
    if (target.startsWith(activeCustomUploadsDir + path.sep) && fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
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
  const info = db
    .prepare('INSERT INTO services (title, description, icon, service_option, sort_order) VALUES (?, ?, ?, ?, ?)')
    .run(title, description, icon, serviceOption, sortOrder);
  broadcastPortfolioUpdate('service-add');
  return res.status(201).json({
    ok: true,
    service: db.prepare('SELECT * FROM services WHERE id = ?').get(info.lastInsertRowid),
  });
});

app.put('/api/admin/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as
    | { id: number; title: string; description: string; icon: string; service_option: string; sort_order: number }
    | undefined;
  if (!existing) return res.status(404).json({ error: 'Service not found' });
  const body = req.body || {};
  db.prepare(
    'UPDATE services SET title = ?, description = ?, icon = ?, service_option = ?, sort_order = ? WHERE id = ?'
  ).run(
    String(body.title ?? existing.title).trim().slice(0, 120),
    String(body.description ?? existing.description).trim().slice(0, 500),
    String(body.icon ?? existing.icon).trim().slice(0, 40),
    String(body.service_option ?? existing.service_option).trim().slice(0, 80),
    Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
    id
  );
  broadcastPortfolioUpdate('service-update');
  return res.json({ ok: true, service: db.prepare('SELECT * FROM services WHERE id = ?').get(id) });
});

app.delete('/api/admin/services/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM services WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Service not found' });
  db.prepare('DELETE FROM services WHERE id = ?').run(id);
  broadcastPortfolioUpdate('service-delete');
  return res.json({ ok: true });
});

app.post('/api/admin/testimonials', (req, res) => {
  try {
    const body = req.body || {};
    const clientName = String(body.client_name || '').trim().slice(0, 100);
    const clientRole = String(body.client_role || '').trim().slice(0, 100);
    const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
    const reviewText = String(body.review_text || '').trim().slice(0, 800);
    const isSample = body.is_sample ? 1 : 0;
    const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
    const avatarUrl = normalizeImageInput(body.avatarData, body.avatar_url, 'avatar');
    if (!clientName || !reviewText) {
      return res.status(400).json({ error: 'Client name and review text are required.' });
    }
    const info = db
      .prepare(
        'INSERT INTO testimonials (client_name, client_role, rating, review_text, avatar_url, is_sample, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(clientName, clientRole, rating, reviewText, avatarUrl, isSample, sortOrder);
    broadcastPortfolioUpdate('testimonial-add');
    return res.status(201).json({
      ok: true,
      testimonial: db.prepare('SELECT * FROM testimonials WHERE id = ?').get(info.lastInsertRowid),
    });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add review.' });
  }
});

app.put('/api/admin/testimonials/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id) as
      | {
          id: number;
          client_name: string;
          client_role: string;
          rating: number;
          review_text: string;
          avatar_url: string;
          is_sample: number;
          sort_order: number;
        }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Testimonial not found' });
    const body = req.body || {};
    const avatarUrl =
      body.avatarData || body.avatar_url !== undefined
        ? normalizeImageInput(body.avatarData, body.avatar_url, 'avatar')
        : existing.avatar_url;
    db.prepare(
      'UPDATE testimonials SET client_name = ?, client_role = ?, rating = ?, review_text = ?, avatar_url = ?, is_sample = ?, sort_order = ? WHERE id = ?'
    ).run(
      String(body.client_name ?? existing.client_name).trim().slice(0, 100),
      String(body.client_role ?? existing.client_role).trim().slice(0, 100),
      Math.min(5, Math.max(1, Number(body.rating ?? existing.rating))),
      String(body.review_text ?? existing.review_text).trim().slice(0, 800),
      avatarUrl,
      body.is_sample !== undefined ? (body.is_sample ? 1 : 0) : existing.is_sample,
      Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
      id
    );
    broadcastPortfolioUpdate('testimonial-update');
    return res.json({
      ok: true,
      testimonial: db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id),
    });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update review.' });
  }
});

app.delete('/api/admin/testimonials/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM testimonials WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Testimonial not found' });
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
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
  const info = db
    .prepare('INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)')
    .run(question, answer, sortOrder);
  broadcastPortfolioUpdate('faq-add');
  return res.status(201).json({
    ok: true,
    faq: db.prepare('SELECT * FROM faqs WHERE id = ?').get(info.lastInsertRowid),
  });
});

app.put('/api/admin/faqs/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM faqs WHERE id = ?').get(id) as
    | { id: number; question: string; answer: string; sort_order: number }
    | undefined;
  if (!existing) return res.status(404).json({ error: 'FAQ not found' });
  const body = req.body || {};
  db.prepare('UPDATE faqs SET question = ?, answer = ?, sort_order = ? WHERE id = ?').run(
    String(body.question ?? existing.question).trim().slice(0, 240),
    String(body.answer ?? existing.answer).trim().slice(0, 1000),
    Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : existing.sort_order,
    id
  );
  broadcastPortfolioUpdate('faq-update');
  return res.json({ ok: true, faq: db.prepare('SELECT * FROM faqs WHERE id = ?').get(id) });
});

app.delete('/api/admin/faqs/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM faqs WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'FAQ not found' });
  db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
  broadcastPortfolioUpdate('faq-delete');
  return res.json({ ok: true });
});

app.put('/api/admin/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | { id: number; status: string }
    | undefined;
  if (!existing) return res.status(404).json({ error: 'Order not found' });
  const allowed = ['new', 'in_progress', 'completed', 'archived'];
  const status = allowed.includes(req.body?.status) ? req.body.status : existing.status;
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  return res.json({ ok: true, order: db.prepare('SELECT * FROM orders WHERE id = ?').get(id) });
});

app.delete('/api/admin/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found' });
  db.prepare('DELETE FROM orders WHERE id = ?').run(id);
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
  const upsert = db.prepare(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const key of NOTIFICATION_SETTING_KEYS) {
    if (body[key] !== undefined) {
      upsert.run(`notify_${key}`, String(body[key]).trim());
    }
  }
  return res.json({ ok: true, notifications: getPublicNotificationSummary(db) });
});

app.post('/api/admin/notifications/test', async (_req, res) => {
  const sampleOrder = {
    order_code: 'DK-TEST01',
    full_name: 'Test Creator',
    contact: '@test_creator',
    service: '3D Thumbnails',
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
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash') as
    | { value: string }
    | undefined;
  if (!row || !verifyPassword(currentPassword, row.value)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  db.prepare('UPDATE app_meta SET value = ? WHERE key = ?').run(
    hashPassword(newPassword),
    'admin_password_hash'
  );
  return res.json({ ok: true });
});

async function startServer() {
  const isProd =
    (process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE)) &&
    fs.existsSync(DIST_DIR);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found' });
      }
      return res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  app.listen(PORT, HOST, () => {
    console.log(`DK GFX Portfolio running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
