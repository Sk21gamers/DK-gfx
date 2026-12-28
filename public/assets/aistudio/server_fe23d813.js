'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { URL } = require('node:url');

const {
  initDatabase,
  getSiteConfig,
  saveSiteConfig,
  hashPassword,
  verifyPassword
} = require('./db');
const {
  NOTIFICATION_SETTING_KEYS,
  getPublicNotificationSummary,
  sendOrderNotification,
  validateHttpUrl
} = require('./notifications');
const { syncDriveFolder } = require('./scripts/sync-drive-folder');

const ROOT_DIR = __dirname;
const ENV_PATH = path.join(ROOT_DIR, '.env');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const CUSTOM_UPLOADS_DIR = path.join(UPLOADS_DIR, 'custom');

const MAX_BODY_BYTES = 12 * 1024 * 1024; // 12 MB for base64 image uploads
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const LOGIN_RATE_WINDOW_MS = 1000 * 60 * 15;
const LOGIN_MAX_ATTEMPTS = 10;

const loginAttempts = new Map();

/**
 * Load .env file into process.env and auto-create secure defaults on first run.
 */
function ensureEnvConfig() {
  if (fs.existsSync(ENV_PATH)) {
    const raw = fs.readFileSync(ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } else {
    const generatedPassword = `DK-${crypto.randomBytes(6).toString('hex')}`;
    const generatedSecret = crypto.randomBytes(32).toString('hex');
    const content = [
      'PORT=3000',
      'HOST=127.0.0.1',
      `ADMIN_PASSWORD=${generatedPassword}`,
      `SESSION_SECRET=${generatedSecret}`,
      ''
    ].join('\n');
    fs.writeFileSync(ENV_PATH, content, 'utf8');
    process.env.PORT = process.env.PORT || '3000';
    process.env.HOST = process.env.HOST || '127.0.0.1';
    process.env.ADMIN_PASSWORD = generatedPassword;
    process.env.SESSION_SECRET = generatedSecret;
    console.log('====================================================');
    console.log('Initialized .env with first-run admin credentials:');
    console.log(`Admin URL:      http://127.0.0.1:${process.env.PORT}/admin.html`);
    console.log(`Admin Password: ${generatedPassword}`);
    console.log('(Change this anytime inside Admin > Security)');
    console.log('====================================================');
  }

  if (!process.env.SESSION_SECRET) {
    process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
  }
}

ensureEnvConfig();
fs.mkdirSync(CUSTOM_UPLOADS_DIR, { recursive: true });
const db = initDatabase(process.env.ADMIN_PASSWORD);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function sendFile(res, filePath, cacheControl = 'no-cache') {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff'
  });
  fs.createReadStream(filePath).pipe(res);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = Object.create(null);
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[k] = v;
  }
  return cookies;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large (max 12MB)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON request body'));
      }
    });
    req.on('error', reject);
  });
}

function hashSessionToken(token) {
  return crypto
    .createHmac('sha256', process.env.SESSION_SECRET)
    .update(token)
    .digest('hex');
}

function getAuthenticatedSession(req) {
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

function requireAdmin(req, res) {
  const session = getAuthenticatedSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'Authentication required' });
    return false;
  }
  return true;
}

function saveBase64Image(dataUrl, prefix = 'img') {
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
  const fullPath = path.join(CUSTOM_UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/custom/${filename}`;
}

function normalizeImageInput(imageData, imageUrl, prefix = 'img') {
  if (imageData && typeof imageData === 'string' && imageData.startsWith('data:image/')) {
    return saveBase64Image(imageData, prefix);
  }
  const url = String(imageUrl || '').trim();
  if (!url) return '';
  if (url.startsWith('/uploads/')) return url;

  // Convert Google Drive share links into direct high-res thumbnail URLs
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

function extractDriveFolderId(input) {
  const raw = String(input || '').trim();
  const match = /folders\/([A-Za-z0-9_-]+)/i.exec(raw);
  if (match) return match[1];
  if (/^[A-Za-z0-9_-]{15,60}$/.test(raw)) return raw;
  return '';
}

function checkRateLimit(ip) {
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
    portfolio: db
      .prepare('SELECT id, title, category, row_group, image_url, sort_order, created_at FROM portfolio_items ORDER BY sort_order ASC, id ASC')
      .all(),
    services: db
      .prepare('SELECT id, title, description, icon, service_option, sort_order FROM services ORDER BY sort_order ASC, id ASC')
      .all(),
    testimonials: db
      .prepare('SELECT id, client_name, client_role, rating, review_text, avatar_url, is_sample, sort_order FROM testimonials ORDER BY sort_order ASC, id ASC')
      .all(),
    faqs: db
      .prepare('SELECT id, question, answer, sort_order FROM faqs ORDER BY sort_order ASC, id ASC')
      .all()
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);
    const method = req.method.toUpperCase();

    // Serve main single-file portfolio & hidden admin page
    if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      return sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }
    if (method === 'GET' && (pathname === '/admin' || pathname === '/admin.html')) {
      return sendFile(res, path.join(PUBLIC_DIR, 'admin.html'));
    }

    // Serve uploaded assets safely
    if (method === 'GET' && pathname.startsWith('/uploads/')) {
      const rel = pathname.replace(/^\/uploads\//, '');
      const resolved = path.resolve(UPLOADS_DIR, rel);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
        return sendJson(res, 404, { error: 'Asset not found' });
      }
      return sendFile(res, resolved, 'public, max-age=604800');
    }

    // Public portfolio content API
    if (method === 'GET' && pathname === '/api/portfolio-data') {
      return sendJson(res, 200, getPublicPortfolioPayload());
    }

    // Public order submission endpoint
    if (method === 'POST' && pathname === '/api/orders') {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const contact = String(body.contact || '').trim();
      const service = String(body.service || '').trim();
      const videoTopic = String(body.videoTopic || '').trim();

      if (fullName.length < 2 || fullName.length > 100) {
        return sendJson(res, 400, { error: 'Please enter your full name (2–100 characters).' });
      }
      if (contact.length < 3 || contact.length > 100) {
        return sendJson(res, 400, { error: 'Please enter a valid Instagram ID or WhatsApp number.' });
      }
      if (!service || service.length > 80) {
        return sendJson(res, 400, { error: 'Please select a service.' });
      }
      if (videoTopic.length < 5 || videoTopic.length > 2000) {
        return sendJson(res, 400, { error: 'Please describe your video topic or project (at least 5 characters).' });
      }

      const orderCode = `DK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const info = db
        .prepare(
          'INSERT INTO orders (order_code, full_name, contact, service, video_topic) VALUES (?, ?, ?, ?, ?)'
        )
        .run(orderCode, fullName, contact, service, videoTopic);

      const savedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid);
      const notifyResult = await sendOrderNotification(db, savedOrder, false);

      db.prepare('UPDATE orders SET notification_status = ?, notification_detail = ? WHERE id = ?').run(
        notifyResult.status,
        notifyResult.detail,
        savedOrder.id
      );

      return sendJson(res, 201, {
        ok: true,
        orderCode: savedOrder.order_code,
        notificationStatus: notifyResult.status,
        notificationDetail: notifyResult.detail
      });
    }

    // Admin Auth
    if (method === 'GET' && pathname === '/api/admin/session') {
      return sendJson(res, 200, { authenticated: Boolean(getAuthenticatedSession(req)) });
    }

    if (method === 'POST' && pathname === '/api/admin/login') {
      const ip = req.socket.remoteAddress || 'unknown';
      if (!checkRateLimit(ip)) {
        return sendJson(res, 429, { error: 'Too many login attempts. Please wait 15 minutes.' });
      }
      const body = await readJsonBody(req);
      const password = String(body.password || '');
      const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash');
      if (!row || !verifyPassword(password, row.value)) {
        return sendJson(res, 401, { error: 'Incorrect password.' });
      }

      loginAttempts.delete(ip);
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = Date.now() + SESSION_TTL_MS;
      db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)').run(tokenHash, expiresAt);

      return sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': `dkgfx_session=${encodeURIComponent(rawToken)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
        }
      );
    }

    if (method === 'POST' && pathname === '/api/admin/logout') {
      const cookies = parseCookies(req);
      if (cookies.dkgfx_session) {
        db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashSessionToken(cookies.dkgfx_session));
      }
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': 'dkgfx_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' }
      );
    }

    // Protected Admin Routes
    if (pathname.startsWith('/api/admin/')) {
      if (!requireAdmin(req, res)) return;

      if (method === 'GET' && pathname === '/api/admin/dashboard') {
        return sendJson(res, 200, {
          ...getPublicPortfolioPayload(),
          orders: db.prepare('SELECT * FROM orders ORDER BY id DESC').all(),
          notifications: getPublicNotificationSummary(db)
        });
      }

      // Site Config (Brand, Hero, Stats, Headings, Results, Order Section, Footer)
      if (method === 'PUT' && pathname === '/api/admin/site-config') {
        const body = await readJsonBody(req);
        const updated = saveSiteConfig(db, body);
        return sendJson(res, 200, { ok: true, siteConfig: updated });
      }

      // Portfolio CRUD + Drive Sync
      if (method === 'POST' && pathname === '/api/admin/portfolio/sync-drive') {
        const body = await readJsonBody(req);
        const folderId = extractDriveFolderId(body.folderUrl || body.folderId);
        if (!folderId) {
          return sendJson(res, 400, { error: 'Please provide a valid Google Drive folder URL or ID.' });
        }
        const synced = await syncDriveFolder(folderId);
        if (synced.length === 0) {
          return sendJson(res, 400, { error: 'No public image files were found in that Google Drive folder.' });
        }
        const existingUrls = new Set(
          db.prepare('SELECT image_url FROM portfolio_items').all().map((r) => r.image_url)
        );
        const maxSortRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_sort FROM portfolio_items').get();
        let nextSort = (maxSortRow?.max_sort || 0) + 1;
        const insert = db.prepare(
          'INSERT INTO portfolio_items (title, category, row_group, image_url, sort_order) VALUES (?, ?, ?, ?, ?)'
        );
        let added = 0;
        for (let i = 0; i < synced.length; i += 1) {
          const item = synced[i];
          if (existingUrls.has(item.image_url)) continue;
          const rowGroup = body.rowGroup ? Number(body.rowGroup) : (i % 3) + 1;
          insert.run(item.title, item.category, [1, 2, 3].includes(rowGroup) ? rowGroup : 1, item.image_url, nextSort++);
          added += 1;
        }
        return sendJson(res, 200, {
          ok: true,
          found: synced.length,
          added,
          portfolio: db.prepare('SELECT * FROM portfolio_items ORDER BY sort_order ASC, id ASC').all()
        });
      }

      if (method === 'POST' && pathname === '/api/admin/portfolio') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        const category = body.category === 'Logos' ? 'Logos' : 'Thumbnails';
        const rowGroup = [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : 1;
        const sortOrder = Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 0;
        const imageUrl = normalizeImageInput(body.imageData, body.image_url, 'work');
        if (!imageUrl) {
          return sendJson(res, 400, { error: 'Please upload an image or provide an image URL.' });
        }
        const info = db
          .prepare('INSERT INTO portfolio_items (title, category, row_group, image_url, sort_order) VALUES (?, ?, ?, ?, ?)')
          .run(title, category, rowGroup, imageUrl, sortOrder);
        return sendJson(res, 201, {
          ok: true,
          item: db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(info.lastInsertRowid)
        });
      }

      const portfolioIdMatch = /^\/api\/admin\/portfolio\/(\d+)$/.exec(pathname);
      if (portfolioIdMatch) {
        const id = Number(portfolioIdMatch[1]);
        const existing = db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: 'Portfolio item not found' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const title = body.title !== undefined ? String(body.title).trim() : existing.title;
          const category = body.category === 'Logos' ? 'Logos' : body.category === 'Thumbnails' ? 'Thumbnails' : existing.category;
          const rowGroup = [1, 2, 3].includes(Number(body.row_group)) ? Number(body.row_group) : existing.row_group;
          const sortOrder = body.sort_order !== undefined ? Number(body.sort_order) : existing.sort_order;
          const nextImage =
            body.imageData || body.image_url
              ? normalizeImageInput(body.imageData, body.image_url, 'work')
              : existing.image_url;
          db.prepare('UPDATE portfolio_items SET title = ?, category = ?, row_group = ?, image_url = ?, sort_order = ? WHERE id = ?')
            .run(title, category, rowGroup, nextImage || existing.image_url, sortOrder, id);
          return sendJson(res, 200, {
            ok: true,
            item: db.prepare('SELECT * FROM portfolio_items WHERE id = ?').get(id)
          });
        }

        if (method === 'DELETE') {
          db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(id);
          if (existing.image_url.startsWith('/uploads/custom/')) {
            const target = path.join(ROOT_DIR, existing.image_url.slice(1));
            if (fs.existsSync(target)) fs.unlinkSync(target);
          }
          return sendJson(res, 200, { ok: true });
        }
      }

      // Services CRUD
      if (method === 'POST' && pathname === '/api/admin/services') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        const description = String(body.description || '').trim();
        const icon = String(body.icon || 'sparkles').trim();
        const serviceOption = String(body.service_option || title).trim();
        const sortOrder = Number(body.sort_order || 0);
        if (!title || !description) {
          return sendJson(res, 400, { error: 'Service title and description are required.' });
        }
        const info = db
          .prepare('INSERT INTO services (title, description, icon, service_option, sort_order) VALUES (?, ?, ?, ?, ?)')
          .run(title, description, icon, serviceOption, sortOrder);
        return sendJson(res, 201, {
          ok: true,
          service: db.prepare('SELECT * FROM services WHERE id = ?').get(info.lastInsertRowid)
        });
      }

      const serviceIdMatch = /^\/api\/admin\/services\/(\d+)$/.exec(pathname);
      if (serviceIdMatch) {
        const id = Number(serviceIdMatch[1]);
        const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: 'Service not found' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          db.prepare('UPDATE services SET title = ?, description = ?, icon = ?, service_option = ?, sort_order = ? WHERE id = ?')
            .run(
              String(body.title ?? existing.title).trim(),
              String(body.description ?? existing.description).trim(),
              String(body.icon ?? existing.icon).trim(),
              String(body.service_option ?? existing.service_option).trim(),
              Number(body.sort_order ?? existing.sort_order),
              id
            );
          return sendJson(res, 200, {
            ok: true,
            service: db.prepare('SELECT * FROM services WHERE id = ?').get(id)
          });
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM services WHERE id = ?').run(id);
          return sendJson(res, 200, { ok: true });
        }
      }

      // Testimonials CRUD
      if (method === 'POST' && pathname === '/api/admin/testimonials') {
        const body = await readJsonBody(req);
        const clientName = String(body.client_name || '').trim();
        const clientRole = String(body.client_role || '').trim();
        const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
        const reviewText = String(body.review_text || '').trim();
        const isSample = body.is_sample ? 1 : 0;
        const sortOrder = Number(body.sort_order || 0);
        const avatarUrl = normalizeImageInput(body.avatarData, body.avatar_url, 'avatar');
        if (!clientName || !reviewText) {
          return sendJson(res, 400, { error: 'Client name and review text are required.' });
        }
        const info = db
          .prepare('INSERT INTO testimonials (client_name, client_role, rating, review_text, avatar_url, is_sample, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(clientName, clientRole, rating, reviewText, avatarUrl, isSample, sortOrder);
        return sendJson(res, 201, {
          ok: true,
          testimonial: db.prepare('SELECT * FROM testimonials WHERE id = ?').get(info.lastInsertRowid)
        });
      }

      const testimonialIdMatch = /^\/api\/admin\/testimonials\/(\d+)$/.exec(pathname);
      if (testimonialIdMatch) {
        const id = Number(testimonialIdMatch[1]);
        const existing = db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: 'Testimonial not found' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const avatarUrl =
            body.avatarData || body.avatar_url !== undefined
              ? normalizeImageInput(body.avatarData, body.avatar_url, 'avatar')
              : existing.avatar_url;
          db.prepare('UPDATE testimonials SET client_name = ?, client_role = ?, rating = ?, review_text = ?, avatar_url = ?, is_sample = ?, sort_order = ? WHERE id = ?')
            .run(
              String(body.client_name ?? existing.client_name).trim(),
              String(body.client_role ?? existing.client_role).trim(),
              Math.min(5, Math.max(1, Number(body.rating ?? existing.rating))),
              String(body.review_text ?? existing.review_text).trim(),
              avatarUrl,
              body.is_sample !== undefined ? (body.is_sample ? 1 : 0) : existing.is_sample,
              Number(body.sort_order ?? existing.sort_order),
              id
            );
          return sendJson(res, 200, {
            ok: true,
            testimonial: db.prepare('SELECT * FROM testimonials WHERE id = ?').get(id)
          });
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM testimonials WHERE id = ?').run(id);
          return sendJson(res, 200, { ok: true });
        }
      }

      // FAQs CRUD
      if (method === 'POST' && pathname === '/api/admin/faqs') {
        const body = await readJsonBody(req);
        const question = String(body.question || '').trim();
        const answer = String(body.answer || '').trim();
        const sortOrder = Number(body.sort_order || 0);
        if (!question || !answer) {
          return sendJson(res, 400, { error: 'Question and answer are required.' });
        }
        const info = db
          .prepare('INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)')
          .run(question, answer, sortOrder);
        return sendJson(res, 201, {
          ok: true,
          faq: db.prepare('SELECT * FROM faqs WHERE id = ?').get(info.lastInsertRowid)
        });
      }

      const faqIdMatch = /^\/api\/admin\/faqs\/(\d+)$/.exec(pathname);
      if (faqIdMatch) {
        const id = Number(faqIdMatch[1]);
        const existing = db.prepare('SELECT * FROM faqs WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: 'FAQ not found' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          db.prepare('UPDATE faqs SET question = ?, answer = ?, sort_order = ? WHERE id = ?')
            .run(
              String(body.question ?? existing.question).trim(),
              String(body.answer ?? existing.answer).trim(),
              Number(body.sort_order ?? existing.sort_order),
              id
            );
          return sendJson(res, 200, {
            ok: true,
            faq: db.prepare('SELECT * FROM faqs WHERE id = ?').get(id)
          });
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
          return sendJson(res, 200, { ok: true });
        }
      }

      // Orders management
      const orderIdMatch = /^\/api\/admin\/orders\/(\d+)$/.exec(pathname);
      if (orderIdMatch) {
        const id = Number(orderIdMatch[1]);
        const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!existing) return sendJson(res, 404, { error: 'Order not found' });

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const allowed = ['new', 'in_progress', 'completed', 'archived'];
          const status = allowed.includes(body.status) ? body.status : existing.status;
          db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
          return sendJson(res, 200, {
            ok: true,
            order: db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
          });
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM orders WHERE id = ?').run(id);
          return sendJson(res, 200, { ok: true });
        }
      }

      // Notification settings & test dispatch
      if (method === 'PUT' && pathname === '/api/admin/notifications') {
        const body = await readJsonBody(req);
        const upsert = db.prepare(
          'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
        );
        for (const key of NOTIFICATION_SETTING_KEYS) {
          if (body[key] !== undefined) {
            upsert.run(`notify_${key}`, String(body[key]).trim());
          }
        }
        return sendJson(res, 200, { ok: true, notifications: getPublicNotificationSummary(db) });
      }

      if (method === 'POST' && pathname === '/api/admin/notifications/test') {
        const sampleOrder = {
          order_code: 'DK-TEST01',
          full_name: 'Test Creator',
          contact: '@test_creator',
          service: '3D Thumbnail',
          video_topic: 'Test notification from DK GFX Admin Panel',
          created_at: new Date().toISOString()
        };
        const result = await sendOrderNotification(db, sampleOrder, true);
        return sendJson(res, 200, { ok: result.status === 'sent', result });
      }

      // Password change
      if (method === 'PUT' && pathname === '/api/admin/password') {
        const body = await readJsonBody(req);
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash');
        if (!row || !verifyPassword(currentPassword, row.value)) {
          return sendJson(res, 400, { error: 'Current password is incorrect.' });
        }
        if (newPassword.length < 8) {
          return sendJson(res, 400, { error: 'New password must be at least 8 characters.' });
        }
        db.prepare('UPDATE app_meta SET value = ? WHERE key = ?').run(hashPassword(newPassword), 'admin_password_hash');
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 404, { error: 'Admin endpoint not found' });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('Server error:', err);
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

server.listen(PORT, HOST, () => {
  console.log(`DK GFX Portfolio server running at http://${HOST}:${PORT}`);
});
