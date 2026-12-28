'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');

const req = createRequire(__filename);
const { DatabaseSync } = req('node:sqlite');

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'dkgfx.sqlite');

const DEFAULT_CATEGORIES = ['Gaming', '3D', 'Redesign', 'Vlog'];

const DEFAULT_SITE_CONFIG = {
  brandName: 'DK GFX',
  designerName: 'Devansh Kapoor',
  instagramHandle: '@dk_gfxx',
  instagramUrl: 'https://instagram.com/dk_gfxx',
  heroBadge: 'AVAILABLE 2026',
  heroTitleLine1: 'CRAFTED TO',
  heroTitleLine2: 'CAPTURE ATTENTION',
  heroTitleBefore: 'CRAFTED TO ',
  heroTitleAccent: 'CAPTURE',
  heroTitleAfter: ' ATTENTION',
  heroDescription: 'Thumbnails designed to make people click.',
  heroPrimaryCta: 'Start a Project',
  heroSecondaryCta: 'View My Work',
  stats: [
    { value: '200+', label: 'Happy Clients' },
    { value: '1M+', label: 'Views Generated' },
    { value: '3D', label: 'Minecraft · GTA · BGMI' }
  ],
  workEyebrow: 'PORTFOLIO SHOWCASE',
  workHeading: 'My Recent Work',
  workSubtitle: 'High-CTR YouTube thumbnails designed to grab attention and drive views.',
  resultsEyebrow: 'PERFORMANCE',
  resultsHeading: 'Real Results, Real Impact',
  resultsSubtitle: "Design is not just about looks. It's about performance.",
  resultsNote: 'Representative portfolio showcase metrics.',
  resultsBeforeLabel: 'BEFORE DK GFX',
  resultsBeforeCtr: '2.1%',
  resultsBeforeViews: '12K',
  resultsAfterLabel: 'AFTER DK GFX',
  resultsAfterCtr: '8.4%',
  resultsAfterViews: '1M+',
  servicesEyebrow: 'SERVICES',
  servicesHeading: 'What I Offer',
  servicesSubtitle: 'Creative thumbnail solutions to make your content stand out.',
  testimonialsEyebrow: 'REVIEWS',
  testimonialsHeading: 'What Clients Say',
  testimonialsSubtitle: "Don't just take my word for it.",
  faqEyebrow: 'FAQ',
  faqHeading: 'Frequently Asked Questions',
  faqSubtitle: 'Clear answers before we start your next project.',
  orderHeading: "Let's Work Together",
  orderSubtitle: "Have a project in mind? Let's create something amazing.",
  orderButtonText: 'Order Bhejo',
  footerTagline: 'YouTube Thumbnail Design & Visual Identity'
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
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

function getSiteConfig(db) {
  const row = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('site_config');
  if (!row) return { ...DEFAULT_SITE_CONFIG };
  try {
    const parsed = JSON.parse(row.value);
    return {
      ...DEFAULT_SITE_CONFIG,
      ...parsed,
      stats: Array.isArray(parsed.stats) && parsed.stats.length === 3 ? parsed.stats : DEFAULT_SITE_CONFIG.stats
    };
  } catch {
    return { ...DEFAULT_SITE_CONFIG };
  }
}

function saveSiteConfig(db, nextConfig) {
  const merged = {
    ...getSiteConfig(db),
    ...nextConfig
  };
  db.prepare(
    'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run('site_config', JSON.stringify(merged));
  return merged;
}

function getCategories(db) {
  const rows = db.prepare('SELECT name FROM categories ORDER BY sort_order ASC, id ASC').all();
  if (rows && rows.length > 0) {
    return rows.map((r) => r.name);
  }
  return DEFAULT_CATEGORIES;
}

function saveCategories(db, catList) {
  if (!Array.isArray(catList) || catList.length === 0) return getCategories(db);
  const cleaned = catList.map((c) => String(c).trim()).filter((c) => c.length > 0 && c.toLowerCase() !== 'all');
  const unique = [...new Set(cleaned)];
  if (unique.length === 0) return getCategories(db);

  db.exec('DELETE FROM categories');
  const insert = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)');
  unique.forEach((name, idx) => {
    insert.run(name, idx + 1);
  });
  return unique;
}

function cleanDriveFilename(filename) {
  return filename
    .replace(/\.(jpg|jpeg|png|webp|gif)$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildInitialPortfolioSeed() {
  const driveDir = path.join(ROOT_DIR, 'public', 'uploads', 'drive');
  const driveItems = [];

  if (fs.existsSync(driveDir)) {
    const knownNames = {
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
      '10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI.jpg': { title: 'Krupa Watchparty Special', category: 'Vlog' },
      '1h22qxiihWBCfpXpvDYeRvJqZhyP_R7-N.jpg': { title: '3D Action Showcase I', category: '3D' },
      '1O25kvgsJWn7XNkeZ7iGubynSLc1fBDwB.jpg': { title: '3D Action Showcase II', category: '3D' },
      '19RcE0uQeS8pnLaC0qAAuumx6ShhhNXE-.jpg': { title: '3D Action Showcase III', category: '3D' },
      '1vImEkBHxCRMNyT57qNXySsaN7MBMsOdi.jpg': { title: '3D Action Showcase IV', category: '3D' },
      '1g1aZyd_P3UelQlGxgfMP6VwSFFAAVmup.jpg': { title: '3D Action Showcase V', category: '3D' },
      '1P2VR0It9EZ3-kkFplw5zElVdOaQY1sgO.jpg': { title: '3D Action Showcase VI', category: 'Gaming' },
      '1hQdaVVLU82DOJtNZyoOlkRyaQUh2aWI5.jpg': { title: '3D Action Showcase VII', category: 'Redesign' },
      '1eOPOoh4m8mCmV2alPqT7uAwVCBkfYC0F.jpg': { title: '3D Action Showcase VIII', category: 'Vlog' },
      '1ocHbI4BE5vl153wX8IdDr7elBH6nHOwL.jpg': { title: 'Shadow 4.6 Update', category: 'Gaming' },
      '1UyJojW2yNq07FtkrWESobo_PXqUPgJUT.jpg': { title: 'Trooper 5th Thumbnail', category: 'Redesign' },
      '1Iymwtap5JMCOt8QzaRk_9a83EvC1DLwL.jpg': { title: 'Uddeshya Onimusha', category: 'Gaming' },
      '1MC1tc2ufdpTeA6TaOwqWPusdjJFXGVA9.jpg': { title: 'DK GFX Master Composition', category: '3D' }
    };

    const files = fs.readdirSync(driveDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
    files.sort();
    files.forEach((file, idx) => {
      const info = knownNames[file] || { title: cleanDriveFilename(file), category: 'Gaming' };
      driveItems.push({
        title: info.title,
        category: info.category,
        row_group: (idx % 3) + 1,
        image_url: `/uploads/drive/${file}`,
        sort_order: idx + 1
      });
    });
  }

  return driveItems;
}

function initDatabase(initialAdminPassword) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA journal_mode = WAL;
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

  const existingHash = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('admin_password_hash');
  if (!existingHash && initialAdminPassword) {
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(
      'admin_password_hash',
      hashPassword(initialAdminPassword)
    );
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('site_config')) {
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(
      'site_config',
      JSON.stringify(DEFAULT_SITE_CONFIG)
    );
  }

  const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  if (!catCount || catCount.count === 0) {
    const insertCat = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)');
    DEFAULT_CATEGORIES.forEach((cat, idx) => {
      insertCat.run(cat, idx + 1);
    });
  }

  const seededV3 = db.prepare('SELECT value FROM app_meta WHERE key = ?').get('seeded_portfolio_v3');
  const currentPortfolioCount = db.prepare('SELECT COUNT(*) as count FROM portfolio_items').get()?.count || 0;
  if (!seededV3 || currentPortfolioCount === 0) {
    const seedItems = buildInitialPortfolioSeed();
    if (seedItems.length > 0) {
      db.exec('DELETE FROM portfolio_items');
      const insertItem = db.prepare(
        'INSERT INTO portfolio_items (title, category, row_group, image_url, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      for (const item of seedItems) {
        insertItem.run(item.title, item.category, item.row_group, item.image_url, item.sort_order);
      }
      db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run('seeded_portfolio_v3', '1');
    }
  } else {
    db.prepare("UPDATE portfolio_items SET category = 'Gaming' WHERE category = 'Logos'").run();
  }

  if (!db.prepare('SELECT value FROM app_meta WHERE key = ?').get('seeded_services_v1')) {
    const initialServices = [
      {
        title: 'Gaming Thumbnails',
        description: 'Bold and eye-catching gaming thumbnails designed to attract more viewers.',
        icon: 'gamepad',
        service_option: 'Gaming Thumbnail',
        sort_order: 1
      },
      {
        title: '3D Thumbnails',
        description: 'Premium 3D visuals with depth, lighting, and cinematic effects.',
        icon: 'cube',
        service_option: '3D Thumbnail',
        sort_order: 2
      },
      {
        title: 'Thumbnail Redesign',
        description: 'Transform outdated thumbnails into modern, clickable designs.',
        icon: 'sparkles',
        service_option: 'Thumbnail Redesign',
        sort_order: 3
      },
      {
        title: 'Bulk / Monthly Pack',
        description: 'Consistent thumbnail design support for active YouTube creators.',
        icon: 'layers',
        service_option: 'Bulk / Monthly Pack',
        sort_order: 4
      }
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
          "Fill out the order form with your details, select a service, and describe your project. I'll contact you to discuss details.",
        sort_order: 1
      },
      {
        question: 'How long does delivery take?',
        answer:
          'Delivery time depends on the complexity of the design and the project requirements. Fast delivery is available.',
        sort_order: 2
      },
      {
        question: 'Do you offer bulk thumbnail packages?',
        answer:
          'Yes! Monthly and bulk packages are available for creators who need consistent thumbnail designs.',
        sort_order: 3
      },
      {
        question: 'Can I request revisions?',
        answer: 'Yes, revision details can be discussed before starting your project.',
        sort_order: 4
      }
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
          'Switching to DK GFX thumbnails noticeably lifted our browse-page click-through within the first week. Clean lighting, strong focal hierarchy, and fast turnaround.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 1
      },
      {
        client_name: 'Liam Vance',
        client_role: 'Tech & Hardware Channel',
        rating: 5,
        review_text:
          'Devansh understands composition and contrast better than anyone we have hired. Every 3D render feels sharp, uncluttered, and unmistakable on mobile feeds.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 2
      },
      {
        client_name: 'Kabir Sharma',
        client_role: 'Challenge & IRL Creator',
        rating: 5,
        review_text:
          'We moved onto the monthly thumbnail pack after testing one redesign. Communication is direct, feedback rounds are effortless, and every upload looks cohesive.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 3
      },
      {
        client_name: 'Elena Brooks',
        client_role: 'Documentary Storyteller',
        rating: 5,
        review_text:
          'Most designers overstuff thumbnails with noisy text. Devansh stripped ours down to a single dramatic visual hook that boosted retention right from the first frame.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 4
      },
      {
        client_name: 'Rohan Verma',
        client_role: 'Minecraft & 3D Creator',
        rating: 5,
        review_text:
          'The 3D depth and color grading on our survival series thumbnails looked straight out of a studio poster. Worth every rupee for serious channel growth.',
        avatar_url: '',
        is_sample: 1,
        sort_order: 5
      }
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

module.exports = {
  DB_PATH,
  DEFAULT_SITE_CONFIG,
  DEFAULT_CATEGORIES,
  initDatabase,
  getSiteConfig,
  saveSiteConfig,
  getCategories,
  saveCategories,
  hashPassword,
  verifyPassword
};
