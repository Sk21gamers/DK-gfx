import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'data');
export const DB_PATH = path.join(DATA_DIR, 'dkgfx.sqlite');

export const DEFAULT_CATEGORIES = ['Gaming', '3D', 'Redesign'];

export interface StatItem {
  value: string;
  label: string;
}

export interface SiteConfig {
  brandName: string;
  designerName: string;
  instagramHandle: string;
  instagramUrl: string;
  navWorkLabel: string;
  navServicesLabel: string;
  navFaqLabel: string;
  navCtaLabel: string;
  heroBadge: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroTitleBefore: string;
  heroTitleAccent: string;
  heroTitleAfter: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroScrollHint: string;
  showStats: boolean;
  stats: StatItem[];
  workEyebrow: string;
  workHeading: string;
  workSubtitle: string;
  workHint: string;
  marqueeSpeed: number;
  scrollParallaxEnabled: boolean;
  resultsEyebrow: string;
  resultsHeading: string;
  resultsSubtitle: string;
  resultsNote: string;
  resultsBeforeLabel: string;
  resultsBeforeCtr: string;
  resultsBeforeViews: string;
  resultsAfterLabel: string;
  resultsAfterCtr: string;
  resultsAfterViews: string;
  showServices: boolean;
  servicesEyebrow: string;
  servicesHeading: string;
  servicesSubtitle: string;
  serviceCtaLabel: string;
  testimonialsEyebrow: string;
  testimonialsHeading: string;
  testimonialsSubtitle: string;
  showFaq: boolean;
  faqEyebrow: string;
  faqHeading: string;
  faqSubtitle: string;
  showOrder: boolean;
  orderEyebrow: string;
  orderHeading: string;
  orderSubtitle: string;
  orderNameLabel: string;
  orderNamePlaceholder: string;
  orderContactLabel: string;
  orderContactPlaceholder: string;
  orderServiceLabel: string;
  orderButtonText: string;
  footerTagline: string;
  footerCopyright: string;
  footerBackToTopLabel: string;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'DK GFX',
  designerName: 'Devansh Kapoor',
  instagramHandle: '@dk_gfxx',
  instagramUrl: 'https://instagram.com/dk_gfxx',
  navWorkLabel: 'Work',
  navServicesLabel: 'Services',
  navFaqLabel: 'FAQ',
  navCtaLabel: 'Start a Project',
  heroBadge: 'Turning Ideas Into Visuals',
  heroTitleLine1: 'Thumbnails that get clicked,',
  heroTitleLine2: 'not scrolled past',
  heroTitleBefore: 'Thumbnails that get',
  heroTitleAccent: 'clicked',
  heroTitleAfter: ', not scrolled past',
  heroDescription:
    "I'm Devansh Kapoor — thumbnail designer helping creators turn viewers into clicks with bold, clean, high-CTR designs.",
  heroPrimaryCta: 'Start a Project',
  heroSecondaryCta: 'View My Work',
  heroScrollHint: 'Scroll to explore work',
  showStats: true,
  stats: [
    { value: '200+', label: 'Happy Clients' },
    { value: '1M+', label: 'Views Generated' },
    { value: '3D', label: 'Minecraft · GTA · BGMI' },
  ],
  workEyebrow: 'Portfolio Showcase',
  workHeading: 'My Recent Work',
  workSubtitle: 'High-CTR YouTube thumbnails designed to stand out in crowded feeds.',
  workHint: 'Scroll to glide rows · Drag or swipe · Click any thumbnail to preview full size.',
  marqueeSpeed: 36,
  scrollParallaxEnabled: true,
  resultsEyebrow: 'Performance',
  resultsHeading: 'Before vs After',
  resultsSubtitle: "Design is not just about looks. It's about measurable click-through performance.",
  resultsNote: '',
  resultsBeforeLabel: 'Before',
  resultsBeforeCtr: '2.1%',
  resultsBeforeViews: '12K',
  resultsAfterLabel: 'After DK GFX',
  resultsAfterCtr: '8.4%',
  resultsAfterViews: '1M+',
  showServices: true,
  servicesEyebrow: 'Services',
  servicesHeading: 'What I Offer',
  servicesSubtitle: 'Focused thumbnail packages tailored for growing YouTube creators.',
  serviceCtaLabel: 'Select service',
  testimonialsEyebrow: 'Reviews',
  testimonialsHeading: 'What Clients Say',
  testimonialsSubtitle: '',
  showFaq: true,
  faqEyebrow: 'FAQ',
  faqHeading: 'Frequently Asked Questions',
  faqSubtitle: 'Clear answers before we start your next project.',
  showOrder: true,
  orderEyebrow: 'Start a Project',
  orderHeading: "Let's Work Together",
  orderSubtitle: 'Share your contact and service choice and I will get back to you quickly.',
  orderNameLabel: 'Full Name',
  orderNamePlaceholder: 'Your name',
  orderContactLabel: 'Instagram ID / WhatsApp Number',
  orderContactPlaceholder: '@username or +91 ...',
  orderServiceLabel: 'Service',
  orderButtonText: 'Order Bhejo',
  footerTagline: 'YouTube Thumbnail Design & Visual Identity',
  footerCopyright: 'All rights reserved.',
  footerBackToTopLabel: 'Back to top',
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function getSiteConfig(db: DatabaseSync): SiteConfig {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('site_config') as
    | { value: string }
    | undefined;
  if (!row) return { ...DEFAULT_SITE_CONFIG };
  try {
    const parsed = JSON.parse(row.value) as Partial<SiteConfig>;
    return {
      ...DEFAULT_SITE_CONFIG,
      ...parsed,
      marqueeSpeed:
        typeof parsed.marqueeSpeed === 'number' && Number.isFinite(parsed.marqueeSpeed)
          ? Math.max(10, Math.min(120, parsed.marqueeSpeed))
          : DEFAULT_SITE_CONFIG.marqueeSpeed,
      scrollParallaxEnabled:
        typeof parsed.scrollParallaxEnabled === 'boolean'
          ? parsed.scrollParallaxEnabled
          : DEFAULT_SITE_CONFIG.scrollParallaxEnabled,
      showStats:
        typeof parsed.showStats === 'boolean' ? parsed.showStats : DEFAULT_SITE_CONFIG.showStats,
      showServices:
        typeof parsed.showServices === 'boolean'
          ? parsed.showServices
          : DEFAULT_SITE_CONFIG.showServices,
      showFaq: typeof parsed.showFaq === 'boolean' ? parsed.showFaq : DEFAULT_SITE_CONFIG.showFaq,
      showOrder:
        typeof parsed.showOrder === 'boolean' ? parsed.showOrder : DEFAULT_SITE_CONFIG.showOrder,
      stats:
        Array.isArray(parsed.stats) && parsed.stats.length === 3
          ? parsed.stats
          : DEFAULT_SITE_CONFIG.stats,
    };
  } catch {
    return { ...DEFAULT_SITE_CONFIG };
  }
}

export function saveSiteConfig(db: DatabaseSync, nextConfig: Partial<SiteConfig>): SiteConfig {
  const current = getSiteConfig(db);
  const sanitized: Partial<SiteConfig> = {};
  const stringKeys: (keyof Omit<
    SiteConfig,
    'stats' | 'marqueeSpeed' | 'scrollParallaxEnabled' | 'showStats' | 'showServices' | 'showFaq' | 'showOrder'
  >)[] = [
    'brandName',
    'designerName',
    'instagramHandle',
    'instagramUrl',
    'navWorkLabel',
    'navServicesLabel',
    'navFaqLabel',
    'navCtaLabel',
    'heroBadge',
    'heroTitleLine1',
    'heroTitleLine2',
    'heroTitleBefore',
    'heroTitleAccent',
    'heroTitleAfter',
    'heroDescription',
    'heroPrimaryCta',
    'heroSecondaryCta',
    'heroScrollHint',
    'workEyebrow',
    'workHeading',
    'workSubtitle',
    'workHint',
    'resultsEyebrow',
    'resultsHeading',
    'resultsSubtitle',
    'resultsNote',
    'resultsBeforeLabel',
    'resultsBeforeCtr',
    'resultsBeforeViews',
    'resultsAfterLabel',
    'resultsAfterCtr',
    'resultsAfterViews',
    'servicesEyebrow',
    'servicesHeading',
    'servicesSubtitle',
    'serviceCtaLabel',
    'testimonialsEyebrow',
    'testimonialsHeading',
    'testimonialsSubtitle',
    'faqEyebrow',
    'faqHeading',
    'faqSubtitle',
    'orderEyebrow',
    'orderHeading',
    'orderSubtitle',
    'orderNameLabel',
    'orderNamePlaceholder',
    'orderContactLabel',
    'orderContactPlaceholder',
    'orderServiceLabel',
    'orderButtonText',
    'footerTagline',
    'footerCopyright',
    'footerBackToTopLabel',
  ];
  for (const key of stringKeys) {
    if (nextConfig[key] !== undefined) {
      sanitized[key] = String(nextConfig[key]).trim().slice(0, 500);
    }
  }
  const boolKeys: ('scrollParallaxEnabled' | 'showStats' | 'showServices' | 'showFaq' | 'showOrder')[] = [
    'scrollParallaxEnabled',
    'showStats',
    'showServices',
    'showFaq',
    'showOrder',
  ];
  for (const key of boolKeys) {
    if (typeof nextConfig[key] === 'boolean') {
      sanitized[key] = nextConfig[key];
    }
  }
  if (nextConfig.marqueeSpeed !== undefined && Number.isFinite(Number(nextConfig.marqueeSpeed))) {
    sanitized.marqueeSpeed = Math.max(10, Math.min(120, Number(nextConfig.marqueeSpeed)));
  }
  if (Array.isArray(nextConfig.stats) && nextConfig.stats.length === 3) {
    sanitized.stats = nextConfig.stats.map((s) => ({
      value: String(s?.value ?? '').trim().slice(0, 40),
      label: String(s?.label ?? '').trim().slice(0, 80),
    }));
  }
  const merged: SiteConfig = { ...current, ...sanitized };
  db.prepare(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run('site_config', JSON.stringify(merged));
  return merged;
}

export function getCategories(db: DatabaseSync): string[] {
  const rows = db.prepare('SELECT name FROM categories ORDER BY sort_order ASC, id ASC').all() as {
    name: string;
  }[];
  if (rows && rows.length > 0) {
    return rows.map((r) => r.name);
  }
  return DEFAULT_CATEGORIES;
}

export function saveCategories(db: DatabaseSync, catList: unknown): string[] {
  if (!Array.isArray(catList) || catList.length === 0) return getCategories(db);
  const cleaned = catList
    .map((c) => String(c).trim().slice(0, 40))
    .filter((c) => c.length > 0 && c.toLowerCase() !== 'all');
  const unique = [...new Set(cleaned)];
  if (unique.length === 0) return getCategories(db);

  db.exec('DELETE FROM categories');
  const insert = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)');
  unique.forEach((name, idx) => {
    insert.run(name, idx + 1);
  });
  return unique;
}

function buildInitialPortfolioSeed() {
  const driveDir = path.join(ROOT_DIR, 'public', 'uploads', 'drive');
  const driveItems: {
    title: string;
    category: string;
    row_group: number;
    image_url: string;
    sort_order: number;
  }[] = [];

  const knownNames: Record<string, { title: string; category: string }> = {
    '1BekySQd8HMN6zzWPZRiFTkI8ImEqDmEM.jpg': { title: 'Aish Crate Opening', category: 'Gaming' },
    '1CQCcYc4ke1B4s0Ze0W6kaY-ET9Ymeqvq.jpg': { title: 'Aish General Thumbnail I', category: '3D' },
    '14lzeTOuJOPq1VrGvNSJjn8iUAbQwv9CB.jpg': { title: 'Aish General Thumbnail II', category: 'Gaming' },
    '1uILlmoqYvrIpYYaUz4GuJpGqw5d50pUo.jpg': { title: 'Anchit Champion Title', category: '3D' },
    '1BL2ZIRGFajuYgffp_J7Z6h39t5E_kwu2.jpg': { title: 'Anchit Phantom Blade', category: 'Gaming' },
    '1Yc6Elgufk5O5UsDHs5wyfBe5Q76vSZ19.jpg': { title: 'Anchit Stealing Cars GTA VI', category: 'Gaming' },
    '1f-THMUJnM0QfKjjH1NzkCFwrhhyv_O22.jpg': { title: 'Anchit Vice City', category: 'Gaming' },
    '1O4qfUOZ4Avkuf3VMB9d1ALGOfUjlOvX-.jpg': { title: 'Harsha Valo Radiant', category: 'Gaming' },
    '1BSxgiiRfbmf6543Rymqj2jeyLZTqtaY5.jpg': { title: 'Khyati New Update 4.7', category: 'Redesign' },
    '19N8A92VHnT-oed41lNXQxQ0Zs3G-LVca.jpg': { title: 'Khyati Thumbnail #1', category: '3D' },
    '10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI.jpg': { title: 'Krupa Watchparty Special', category: 'Gaming' },
    '1h22qxiihWBCfpXpvDYeRvJqZhyP_R7-N.jpg': { title: '3D Action Showcase I', category: '3D' },
    '1O25kvgsJWn7XNkeZ7iGubynSLc1fBDwB.jpg': { title: '3D Action Showcase II', category: '3D' },
    '19RcE0uQeS8pnLaC0qAAuumx6ShhhNXE-.jpg': { title: '3D Action Showcase III', category: '3D' },
    '1vImEkBHxCRMNyT57qNXySsaN7MBMsOdi.jpg': { title: '3D Action Showcase IV', category: '3D' },
    '1g1aZyd_P3UelQlGxgfMP6VwSFFAAVmup.jpg': { title: '3D Action Showcase V', category: '3D' },
    '1P2VR0It9EZ3-kkFplw5zElVdOaQY1sgO.jpg': { title: '3D Action Showcase VI', category: 'Gaming' },
    '1hQdaVVLU82DOJtNZyoOlkRyaQUh2aWI5.jpg': { title: '3D Action Showcase VII', category: 'Redesign' },
    '1ocHbI4BE5vl153wX8IdDr7elBH6nHOwL.jpg': { title: 'Shadow 4.6 Update', category: 'Gaming' },
    '1UyJojW2yNq07FtkrWESobo_PXqUPgJUT.jpg': { title: 'Trooper 5th Thumbnail', category: 'Redesign' },
    '1Iymwtap5JMCOt8QzaRk_9a83EvC1DLwL.jpg': { title: 'Uddeshya Onimusha', category: 'Gaming' },
    '1MC1tc2ufdpTeA6TaOwqWPusdjJFXGVA9.jpg': { title: 'DK GFX Master Composition', category: '3D' },
  };

  if (fs.existsSync(driveDir)) {
    const files = fs.readdirSync(driveDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
    files.sort();
    files.forEach((file, idx) => {
      const info = knownNames[file] || {
        title:
          file
            .replace(/\.(jpg|jpeg|png|webp|gif)$/i, '')
            .replace(/[._-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim() || `Portfolio Work ${idx + 1}`,
        category: 'Gaming',
      };
      driveItems.push({
        title: info.title,
        category: info.category,
        row_group: (idx % 3) + 1,
        image_url: `/uploads/drive/${file}`,
        sort_order: idx + 1,
      });
    });
  }

  return driveItems;
}

export function initDatabase(initialAdminPassword?: string): DatabaseSync {
  let dbPath = DB_PATH;
  let db: DatabaseSync;

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL;');
  } catch (err) {
    console.warn('Primary SQLite path failed, falling back to /tmp:', err);
    const tmpDir = '/tmp/dkgfx-data';
    fs.mkdirSync(tmpDir, { recursive: true });
    dbPath = path.join(tmpDir, 'dkgfx.sqlite');
    if (fs.existsSync(DB_PATH) && !fs.existsSync(dbPath)) {
      fs.copyFileSync(DB_PATH, dbPath);
    }
    db = new DatabaseSync(dbPath);
    try {
      db.exec('PRAGMA journal_mode = DELETE;');
    } catch {
      // Ignore pragma fallback failure
    }
  }

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS portfolio_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Gaming',
      row_group INTEGER NOT NULL DEFAULT 1 CHECK (row_group IN (1, 2, 3)),
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'sparkles',
      service_option TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_name TEXT NOT NULL,
      client_role TEXT NOT NULL DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5 CHECK (rating >= 1 AND rating <= 5),
      review_text TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      is_sample INTEGER NOT NULL DEFAULT 1 CHECK (is_sample IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      contact TEXT NOT NULL,
      service TEXT NOT NULL,
      project_description TEXT NOT NULL DEFAULT '',
      video_topic TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'completed', 'archived')),
      notification_status TEXT NOT NULL DEFAULT 'not_configured' CHECK (notification_status IN ('sent', 'not_configured', 'failed')),
      notification_detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const existingHash = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get('admin_password_hash') as { value: string } | undefined;
  if (!existingHash && initialAdminPassword && initialAdminPassword.trim().length > 0) {
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(
      'admin_password_hash',
      hashPassword(initialAdminPassword.trim())
    );
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('site_config')) {
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(
      'site_config',
      JSON.stringify(DEFAULT_SITE_CONFIG)
    );
  }

  const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (!catCount || catCount.count === 0) {
    const insertCat = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)');
    DEFAULT_CATEGORIES.forEach((cat, idx) => {
      insertCat.run(cat, idx + 1);
    });
  }

  const syncedDriveV4 = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('synced_drive_v4');
  const currentPortfolioCount =
    (db.prepare('SELECT COUNT(*) as count FROM portfolio_items').get() as { count: number })?.count || 0;
  if (!syncedDriveV4 || currentPortfolioCount === 0) {
    const seedItems = buildInitialPortfolioSeed();
    if (seedItems.length > 0) {
      db.exec("DELETE FROM portfolio_items WHERE image_url LIKE '/src/assets/images/%' OR LOWER(category) = 'logos'");
      const existingUrls = new Set(
        (db.prepare('SELECT image_url FROM portfolio_items').all() as { image_url: string }[]).map(
          (r) => r.image_url
        )
      );
      const insertItem = db.prepare(
        'INSERT INTO portfolio_items (title, category, row_group, image_url, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      for (const item of seedItems) {
        if (existingUrls.has(item.image_url)) continue;
        insertItem.run(item.title, item.category, item.row_group, item.image_url, item.sort_order);
      }
      db.exec("DELETE FROM categories WHERE LOWER(name) IN ('logos', 'vlog')");
      db.prepare(
        'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      ).run('synced_drive_v4', '1');
    }
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('remove_vlog_v5')) {
    db.exec("UPDATE portfolio_items SET category = 'Gaming' WHERE image_url LIKE '%10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI%'");
    db.exec("UPDATE portfolio_items SET category = '3D' WHERE image_url LIKE '%1eOPOoh4m8mCmV2alPqT7uAwVCBkfYC0F%'");
    db.exec("UPDATE portfolio_items SET category = 'Gaming' WHERE LOWER(category) = 'vlog'");
    db.exec("DELETE FROM categories WHERE LOWER(name) IN ('logos', 'vlog')");
    db.prepare(
      'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run('remove_vlog_v5', '1');
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('remove_dk_logo_v6')) {
    db.exec(
      "DELETE FROM portfolio_items WHERE image_url LIKE '%1eOPOoh4m8mCmV2alPqT7uAwVCBkfYC0F%' OR title = '3D Action Showcase VIII'"
    );
    db.prepare(
      'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run('remove_dk_logo_v6', '1');
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('seeded_services_v1')) {
    const initialServices = [
      {
        title: 'Gaming Thumbnails',
        description: 'Bold and eye-catching gaming thumbnails built for Minecraft, GTA, BGMI, and FPS feeds.',
        icon: 'gamepad',
        service_option: 'Gaming Thumbnails',
        sort_order: 1,
      },
      {
        title: '3D Thumbnails',
        description: 'Cinematic 3D compositions with dramatic lighting, depth, and clean focal separation.',
        icon: 'cube',
        service_option: '3D Thumbnails',
        sort_order: 2,
      },
      {
        title: 'Thumbnail Redesign',
        description: 'Transform underperforming thumbnails into sharp, high-contrast concepts engineered for clicks.',
        icon: 'sparkles',
        service_option: 'Thumbnail Redesign',
        sort_order: 3,
      },
      {
        title: 'Bulk / Monthly Pack',
        description: 'Consistent, reliable thumbnail design support for active weekly YouTube creators.',
        icon: 'layers',
        service_option: 'Bulk / Monthly Pack',
        sort_order: 4,
      },
    ];
    const insertSvc = db.prepare(
      'INSERT INTO services (title, description, icon, service_option, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    for (const svc of initialServices) {
      insertSvc.run(svc.title, svc.description, svc.icon, svc.service_option, svc.sort_order);
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('seeded_services_v1', '1');
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('seeded_faqs_v1')) {
    const initialFaqs = [
      {
        question: 'How do I order a thumbnail?',
        answer:
          "Fill out the order form below with your name, Instagram or WhatsApp contact, service choice, and video topic. I'll reply quickly to confirm concepts and turnaround.",
        sort_order: 1,
      },
      {
        question: 'How long does delivery take?',
        answer:
          'Standard turnaround is 24 to 48 hours depending on 3D scene complexity. Express delivery slots are available when scheduled ahead of time.',
        sort_order: 2,
      },
      {
        question: 'Do you offer bulk thumbnail packages?',
        answer:
          'Yes. Monthly and bulk packages are available for creators uploading consistently who want unified channel branding and priority turnaround.',
        sort_order: 3,
      },
      {
        question: 'Can I request revisions?',
        answer:
          'Yes, minor color, framing, and text adjustments are included so the final thumbnail matches your video hook before upload.',
        sort_order: 4,
      },
    ];
    const insertFaq = db.prepare('INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)');
    for (const faq of initialFaqs) {
      insertFaq.run(faq.question, faq.answer, faq.sort_order);
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('seeded_faqs_v1', '1');
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('seeded_testimonials_v1')) {
    const sampleTestimonials = [
      {
        client_name: 'Aarav Mehta',
        client_role: 'FPS Gaming Creator',
        rating: 5,
        review_text:
          'Switching to cleaner thumbnails lifted our browse-page click-through within the first week. Sharp lighting, clear subject focus, and quick turnaround.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 1,
      },
      {
        client_name: 'Liam Vance',
        client_role: 'Tech & Hardware Channel',
        rating: 5,
        review_text:
          'Strong composition and contrast that stays readable even on tiny mobile screens. Every concept feels intentional rather than cluttered.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 2,
      },
      {
        client_name: 'Kabir Sharma',
        client_role: 'Challenge & IRL Creator',
        rating: 5,
        review_text:
          'Moving onto a monthly pack after trying one redesign made uploads effortless. Direct communication and consistent visual identity across every episode.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 3,
      },
      {
        client_name: 'Elena Brooks',
        client_role: 'Documentary Storyteller',
        rating: 5,
        review_text:
          'Stripping away noisy text and leaning on a single strong visual hook completely changed how our videos stand next to larger channels.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 4,
      },
      {
        client_name: 'Rohan Verma',
        client_role: 'Minecraft & 3D Creator',
        rating: 5,
        review_text:
          'The 3D depth and color grading on our survival series thumbnails looked like key art from a game launch. Fast revisions and dependable delivery.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 5,
      },
    ];
    const insertReview = db.prepare(
      'INSERT INTO testimonials (client_name, client_role, rating, review_text, avatar_url, is_sample, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const review of sampleTestimonials) {
      insertReview.run(
        review.client_name,
        review.client_role,
        review.rating,
        review.review_text,
        review.avatar_url,
        review.is_sample,
        review.sort_order
      );
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('seeded_testimonials_v1', '1');
  }

  return db;
}
