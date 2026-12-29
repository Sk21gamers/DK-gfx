import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'data');
export const DB_PATH = path.join(DATA_DIR, 'dkgfx.json');
const TMP_DB_PATH = path.join('/tmp', 'dkgfx-data', 'dkgfx.json');

export const DEFAULT_CATEGORIES = ['Selected', 'Featured', 'Recent'];

export interface StatItem {
  value: string;
  label: string;
}

export type SectionId = 'work' | 'about' | 'testimonials';
export type RowDirection = 'left' | 'right';
export type FooterStyle = 'royal-amber' | 'monochrome';

export interface SiteConfig {
  brandName: string;
  designerName: string;
  instagramHandle: string;
  instagramUrl: string;
  contactEmail: string;
  contactPhone: string;
  navWorkLabel: string;
  navAboutLabel: string;
  navTestimonialsLabel: string;
  navServicesLabel: string;
  navFaqLabel: string;
  navCtaLabel: string;
  showHero: boolean;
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
  showWork: boolean;
  workIndexLabel: string;
  workEyebrow: string;
  workHeading: string;
  workSubtitle: string;
  workHint: string;
  marqueeSpeed: number;
  row1Direction: RowDirection;
  row2Direction: RowDirection;
  row3Direction: RowDirection;
  pauseOnHover: boolean;
  scrollParallaxEnabled: boolean;
  scrollParallaxStrength: number;
  heroParallaxEnabled: boolean;
  revealAnimationsEnabled: boolean;
  smoothScrollEnabled: boolean;
  sectionOrder: SectionId[];
  showAbout: boolean;
  aboutIndexLabel: string;
  aboutEyebrow: string;
  aboutHeading: string;
  aboutLogoUrl: string;
  aboutBody: string;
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
  showTestimonials: boolean;
  testimonialsIndexLabel: string;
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
  showFooter: boolean;
  showFooterInstagram: boolean;
  showFooterEmail: boolean;
  showFooterPhone: boolean;
  showFooterWhatsApp: boolean;
  footerStyle: FooterStyle;
  whatsappUrl: string;
  footerAvailability: string;
  footerCtaHeading: string;
  footerCtaSubtitle: string;
  footerCtaButtonLabel: string;
  footerCtaHref: string;
  footerTagline: string;
  footerCopyright: string;
  footerBackToTopLabel: string;
  bodyFont: string;
  headingFont: string;
  brandFont: string;
}

export interface PortfolioRow {
  id: number;
  title: string;
  category: string;
  row_group: number;
  image_url: string;
  sort_order: number;
  created_at: string;
}

export interface ServiceRow {
  id: number;
  title: string;
  description: string;
  icon: string;
  service_option: string;
  sort_order: number;
}

export interface FaqRow {
  id: number;
  question: string;
  answer: string;
  sort_order: number;
}

export interface TestimonialRow {
  id: number;
  client_name: string;
  client_role: string;
  rating: number;
  review_text: string;
  avatar_url: string;
  is_sample: number;
  sort_order: number;
  created_at: string;
}

export interface OrderRow {
  id: number;
  order_code: string;
  full_name: string;
  contact: string;
  service: string;
  project_description: string;
  video_topic: string;
  status: 'new' | 'in_progress' | 'completed' | 'archived';
  notification_status: 'sent' | 'not_configured' | 'failed';
  notification_detail: string;
  created_at: string;
}

interface SessionRow {
  token_hash: string;
  expires_at: number;
  created_at: string;
}

export interface MediaEntry {
  mimeType: string;
  dataBase64: string;
  created_at: string;
}

export interface StoreData {
  meta: Record<string, string>;
  categories: string[];
  portfolio: PortfolioRow[];
  services: ServiceRow[];
  faqs: FaqRow[];
  testimonials: TestimonialRow[];
  orders: OrderRow[];
  sessions: SessionRow[];
  media: Record<string, MediaEntry>;
  counters: {
    portfolio: number;
    services: number;
    faqs: number;
    testimonials: number;
    orders: number;
  };
}

export interface AppDatabase {
  filePath: string;
  writable: boolean;
  data: StoreData;
  onSave?: (data: StoreData) => void;
  save: (triggerHook?: boolean) => void;
}

export const DEFAULT_SECTION_ORDER: SectionId[] = ['work', 'about', 'testimonials'];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'DK GFX',
  designerName: 'Devansh Kapoor',
  instagramHandle: '@dk_gfxx',
  instagramUrl: 'https://instagram.com/dk_gfxx',
  contactEmail: '77pky0398reco@gmail.com',
  contactPhone: '',
  navWorkLabel: 'Work',
  navAboutLabel: 'About',
  navTestimonialsLabel: 'Reviews',
  navServicesLabel: 'Services',
  navFaqLabel: 'FAQ',
  navCtaLabel: 'Start a Project',
  showHero: true,
  heroBadge: 'Turning Ideas Into Thumbnails',
  heroTitleLine1: 'Thumbnails With',
  heroTitleLine2: 'Impact',
  heroTitleBefore: 'Thumbnails With Impact',
  heroTitleAccent: '',
  heroTitleAfter: '',
  heroDescription: '',
  heroPrimaryCta: 'View My Work',
  heroSecondaryCta: 'About Me',
  heroScrollHint: 'Scroll to explore',
  showStats: false,
  stats: [
    { value: '', label: '' },
    { value: '', label: '' },
    { value: '', label: '' },
  ],
  showWork: true,
  workIndexLabel: '01',
  workEyebrow: 'Work',
  workHeading: 'My Recent Work',
  workSubtitle:
    "Here are some thumbnails I've designed for different creators and channels. Need someone to handle your thumbnails? Feel free to reach out.",
  workHint: '',
  marqueeSpeed: 118,
  row1Direction: 'left',
  row2Direction: 'right',
  row3Direction: 'left',
  pauseOnHover: true,
  scrollParallaxEnabled: true,
  scrollParallaxStrength: 0.34,
  heroParallaxEnabled: true,
  revealAnimationsEnabled: true,
  smoothScrollEnabled: true,
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  showAbout: true,
  aboutIndexLabel: '02',
  aboutEyebrow: 'About',
  aboutHeading: 'About Me',
  aboutLogoUrl: '/assets/aistudio/Picsart_26-12-25_18-11-57-624_9c7d718c.png',
  aboutBody:
    "I'm Devansh Kapoor, the designer behind DK GFX. With 3 years of experience I understand what makes a thumbnail stand out, grab attention and give viewers a reason to click.",
  resultsEyebrow: '',
  resultsHeading: '',
  resultsSubtitle: '',
  resultsNote: '',
  resultsBeforeLabel: '',
  resultsBeforeCtr: '',
  resultsBeforeViews: '',
  resultsAfterLabel: '',
  resultsAfterCtr: '',
  resultsAfterViews: '',
  showServices: false,
  servicesEyebrow: 'Services',
  servicesHeading: 'What I Offer',
  servicesSubtitle: '',
  serviceCtaLabel: 'Select',
  showTestimonials: true,
  testimonialsIndexLabel: '03',
  testimonialsEyebrow: 'Reviews',
  testimonialsHeading: 'Reviews',
  testimonialsSubtitle: '',
  showFaq: false,
  faqEyebrow: 'FAQ',
  faqHeading: 'Frequently Asked Questions',
  faqSubtitle: '',
  showOrder: false,
  orderEyebrow: 'Contact',
  orderHeading: "Let's Work Together",
  orderSubtitle: '',
  orderNameLabel: 'Full Name',
  orderNamePlaceholder: 'Your name',
  orderContactLabel: 'Instagram ID',
  orderContactPlaceholder: '@username',
  orderServiceLabel: 'Project',
  orderButtonText: 'Send Request',
  showFooter: true,
  showFooterInstagram: true,
  showFooterEmail: true,
  showFooterPhone: false,
  showFooterWhatsApp: true,
  footerStyle: 'monochrome',
  whatsappUrl: 'https://wa.me/918368455167',
  footerAvailability: 'Available for projects',
  footerCtaHeading: "LET'S WORK TOGETHER",
  footerCtaSubtitle: 'Need someone to handle your thumbnails? Feel free to reach out.',
  footerCtaButtonLabel: 'Contact',
  footerCtaHref: '',
  footerTagline: 'YouTube Thumbnail Design',
  footerCopyright: 'All rights reserved.',
  footerBackToTopLabel: '',
  bodyFont: 'Plus Jakarta Sans',
  headingFont: 'Archivo',
  brandFont: 'Silkscreen',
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

function nowIso(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function buildInitialPortfolioSeed(): PortfolioRow[] {
  const driveDir = path.join(ROOT_DIR, 'public', 'uploads', 'drive');
  const knownNames: Record<string, { title: string; category: string }> = {
    '1BekySQd8HMN6zzWPZRiFTkI8ImEqDmEM.jpg': { title: 'Aish Crate Opening', category: 'Selected' },
    '1CQCcYc4ke1B4s0Ze0W6kaY-ET9Ymeqvq.jpg': { title: 'Aish Thumbnail I', category: 'Selected' },
    '14lzeTOuJOPq1VrGvNSJjn8iUAbQwv9CB.jpg': { title: 'Aish Thumbnail II', category: 'Selected' },
    '1uILlmoqYvrIpYYaUz4GuJpGqw5d50pUo.jpg': { title: 'Anchit Champion Title', category: 'Selected' },
    '1BL2ZIRGFajuYgffp_J7Z6h39t5E_kwu2.jpg': { title: 'Anchit Phantom Blade', category: 'Selected' },
    '1Yc6Elgufk5O5UsDHs5wyfBe5Q76vSZ19.jpg': { title: 'Anchit Stealing Cars', category: 'Selected' },
    '1f-THMUJnM0QfKjjH1NzkCFwrhhyv_O22.jpg': { title: 'Anchit Vice City', category: 'Selected' },
    '1O4qfUOZ4Avkuf3VMB9d1ALGOfUjlOvX-.jpg': { title: 'Harsha Radiant', category: 'Selected' },
    '1BSxgiiRfbmf6543Rymqj2jeyLZTqtaY5.jpg': { title: 'Khyati Update 4.7', category: 'Selected' },
    '19N8A92VHnT-oed41lNXQxQ0Zs3G-LVca.jpg': { title: 'Khyati Thumbnail #1', category: 'Selected' },
    '10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI.jpg': { title: 'Krupa Watchparty Special', category: 'Selected' },
    '1h22qxiihWBCfpXpvDYeRvJqZhyP_R7-N.jpg': { title: 'Selected Showcase I', category: 'Selected' },
    '1O25kvgsJWn7XNkeZ7iGubynSLc1fBDwB.jpg': { title: 'Selected Showcase II', category: 'Selected' },
    '19RcE0uQeS8pnLaC0qAAuumx6ShhhNXE-.jpg': { title: 'Selected Showcase III', category: 'Selected' },
    '1vImEkBHxCRMNyT57qNXySsaN7MBMsOdi.jpg': { title: 'Selected Showcase IV', category: 'Selected' },
    '1g1aZyd_P3UelQlGxgfMP6VwSFFAAVmup.jpg': { title: 'Selected Showcase V', category: 'Selected' },
    '1P2VR0It9EZ3-kkFplw5zElVdOaQY1sgO.jpg': { title: 'Selected Showcase VI', category: 'Selected' },
    '1hQdaVVLU82DOJtNZyoOlkRyaQUh2aWI5.jpg': { title: 'Selected Showcase VII', category: 'Selected' },
    '1ocHbI4BE5vl153wX8IdDr7elBH6nHOwL.jpg': { title: 'Shadow 4.6 Update', category: 'Selected' },
    '1UyJojW2yNq07FtkrWESobo_PXqUPgJUT.jpg': { title: 'Trooper Thumbnail V', category: 'Selected' },
    '1Iymwtap5JMCOt8QzaRk_9a83EvC1DLwL.jpg': { title: 'Uddeshya Onimusha', category: 'Selected' },
    '1MC1tc2ufdpTeA6TaOwqWPusdjJFXGVA9.jpg': { title: 'DK GFX Composition', category: 'Selected' },
  };

  let files = Object.keys(knownNames);
  if (fs.existsSync(driveDir)) {
    const found = fs.readdirSync(driveDir).filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f));
    if (found.length > 0) {
      files = found.filter((f) => !f.includes('1eOPOoh4m8mCmV2alPqT7uAwVCBkfYC0F'));
    }
  }
  files.sort();

  const created = nowIso();
  return files.map((file, idx) => {
    const info = knownNames[file] || {
      title:
        file
          .replace(/\.(jpg|jpeg|png|webp|gif)$/i, '')
          .replace(/[._-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim() || `Portfolio Work ${idx + 1}`,
      category: 'Selected',
    };
    return {
      id: idx + 1,
      title: info.title,
      category: info.category,
      row_group: (idx % 3) + 1,
      image_url: `/uploads/drive/${file}`,
      sort_order: idx + 1,
      created_at: created,
    };
  });
}

function createInitialStore(initialAdminPassword?: string): StoreData {
  const portfolio = buildInitialPortfolioSeed();
  const services: ServiceRow[] = [
    {
      id: 1,
      title: 'Custom Thumbnails',
      description: 'Clean, focused thumbnail compositions built to stand out across creator feeds.',
      icon: 'sparkles',
      service_option: 'Custom Thumbnails',
      sort_order: 1,
    },
    {
      id: 2,
      title: 'Channel Style Setup',
      description: 'Cohesive layout, color balance, and typography tailored to your channel look.',
      icon: 'cube',
      service_option: 'Channel Style Setup',
      sort_order: 2,
    },
    {
      id: 3,
      title: 'Thumbnail Redesign',
      description: 'Refresh underperforming thumbnails into sharper, clearer visuals ready for clicks.',
      icon: 'gamepad',
      service_option: 'Thumbnail Redesign',
      sort_order: 3,
    },
    {
      id: 4,
      title: 'Monthly Pack',
      description: 'Consistent thumbnail support for creators uploading on a regular schedule.',
      icon: 'layers',
      service_option: 'Monthly Pack',
      sort_order: 4,
    },
  ];
  const faqs: FaqRow[] = [
    {
      id: 1,
      question: 'How do I order a thumbnail?',
      answer:
        "Send a message on WhatsApp, Instagram, or email with your video idea. I'll reply quickly to confirm concepts and turnaround.",
      sort_order: 1,
    },
    {
      id: 2,
      question: 'How long does delivery take?',
      answer:
        'Standard turnaround is 24 to 48 hours depending on concept complexity. Express slots are available when scheduled ahead of time.',
      sort_order: 2,
    },
    {
      id: 3,
      question: 'Do you offer monthly packages?',
      answer:
        'Yes. Bulk and monthly packages are available for creators uploading consistently with unified channel visuals.',
      sort_order: 3,
    },
    {
      id: 4,
      question: 'Can I request revisions?',
      answer:
        'Yes, minor color, framing, and text adjustments are included so the final thumbnail matches your video before upload.',
      sort_order: 4,
    },
  ];
  const meta: Record<string, string> = {
    site_config: JSON.stringify(DEFAULT_SITE_CONFIG),
  };
  if (initialAdminPassword && initialAdminPassword.trim().length > 0) {
    meta.admin_password_hash = hashPassword(initialAdminPassword.trim());
  }

  const testimonials: TestimonialRow[] = [
    {
      id: 1,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: 'Thumbnail looks really good bro',
      avatar_url: '',
      is_sample: 1,
      sort_order: 1,
      created_at: nowIso(),
    },
    {
      id: 2,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: 'Bhai thumbnail ekdum mast bana hai',
      avatar_url: '',
      is_sample: 1,
      sort_order: 2,
      created_at: nowIso(),
    },
    {
      id: 3,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: "I'd rate this a solid 9 by 10 Amazing work",
      avatar_url: '',
      is_sample: 1,
      sort_order: 3,
      created_at: nowIso(),
    },
    {
      id: 4,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: '10 by 10 bro the thumbnail looks fire',
      avatar_url: '',
      is_sample: 1,
      sort_order: 4,
      created_at: nowIso(),
    },
    {
      id: 5,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: 'The quality is amazing. Keep it up',
      avatar_url: '',
      is_sample: 1,
      sort_order: 5,
      created_at: nowIso(),
    },
    {
      id: 6,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: 'Great work bro exactly what I wanted',
      avatar_url: '',
      is_sample: 1,
      sort_order: 6,
      created_at: nowIso(),
    },
    {
      id: 7,
      client_name: '',
      client_role: '',
      rating: 5,
      review_text: 'Really liked the overall look Great job',
      avatar_url: '',
      is_sample: 1,
      sort_order: 7,
      created_at: nowIso(),
    },
  ];

  return {
    meta,
    categories: [...DEFAULT_CATEGORIES],
    portfolio,
    services,
    faqs,
    testimonials,
    orders: [],
    sessions: [],
    media: {},
    counters: {
      portfolio: portfolio.length,
      services: services.length,
      faqs: faqs.length,
      testimonials: testimonials.length,
      orders: 0,
    },
  };
}

function writeStoreAtomic(filePath: string, data: StoreData): boolean {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmpFile = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, filePath);
    return true;
  } catch (err) {
    console.warn(`Could not persist store to ${filePath}:`, err);
    return false;
  }
}

export function initDatabase(initialAdminPassword?: string, rootDir = ROOT_DIR): AppDatabase {
  const localDbPath = path.join(rootDir, 'data', 'dkgfx.json');
  let filePath = localDbPath;
  let loaded: StoreData | null = null;

  for (const candidate of [localDbPath, TMP_DB_PATH]) {
    if (fs.existsSync(candidate)) {
      try {
        const raw = fs.readFileSync(candidate, 'utf8');
        const parsed = JSON.parse(raw) as StoreData;
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.portfolio)) {
          loaded = parsed;
          filePath = candidate;
          break;
        }
      } catch (err) {
        console.warn(`Could not read store from ${candidate}:`, err);
      }
    }
  }

  const data: StoreData = loaded || createInitialStore(initialAdminPassword);
  if (!data.meta) data.meta = {};
  if (!Array.isArray(data.categories) || data.categories.length === 0) {
    data.categories = [...DEFAULT_CATEGORIES];
  }
  if (!Array.isArray(data.services)) data.services = [];
  if (!Array.isArray(data.faqs)) data.faqs = [];
  if (!Array.isArray(data.testimonials)) data.testimonials = [];
  if (!Array.isArray(data.orders)) data.orders = [];
  if (!Array.isArray(data.sessions)) data.sessions = [];
  if (!data.media || typeof data.media !== 'object') data.media = {};
  if (!data.counters) {
    data.counters = {
      portfolio: data.portfolio.reduce((m, r) => Math.max(m, r.id), 0),
      services: data.services.reduce((m, r) => Math.max(m, r.id), 0),
      faqs: data.faqs.reduce((m, r) => Math.max(m, r.id), 0),
      testimonials: data.testimonials.reduce((m, r) => Math.max(m, r.id), 0),
      orders: data.orders.reduce((m, r) => Math.max(m, r.id), 0),
    };
  }
  if (!data.meta.admin_password_hash && initialAdminPassword && initialAdminPassword.trim().length > 0) {
    data.meta.admin_password_hash = hashPassword(initialAdminPassword.trim());
  }

  // Test persistence once, falling back cleanly to /tmp if root FS is read-only
  let writable = writeStoreAtomic(filePath, data);
  if (!writable && filePath !== TMP_DB_PATH) {
    filePath = TMP_DB_PATH;
    writable = writeStoreAtomic(filePath, data);
  }

  const db: AppDatabase = {
    filePath,
    writable,
    data,
    save(triggerHook = true) {
      if (writeStoreAtomic(db.filePath, db.data)) {
        db.writable = true;
      } else if (db.filePath !== TMP_DB_PATH) {
        db.filePath = TMP_DB_PATH;
        db.writable = writeStoreAtomic(db.filePath, db.data);
      }
      if (triggerHook && db.onSave) {
        db.onSave(db.data);
      }
    },
  };

  return db;
}

export function setDatabaseOnSaveHook(db: AppDatabase, hook: (data: StoreData) => void): void {
  db.onSave = hook;
}

export function replaceStoreData(
  db: AppDatabase,
  remote: Partial<StoreData>,
  initialAdminPassword?: string
): void {
  if (!remote || typeof remote !== 'object' || !Array.isArray(remote.portfolio)) {
    return;
  }
  const currentSecret = db.data.meta?.session_secret;
  const currentSessions = Array.isArray(db.data.sessions) ? db.data.sessions : [];
  db.data = {
    meta: remote.meta && typeof remote.meta === 'object' ? { ...remote.meta } : {},
    categories:
      Array.isArray(remote.categories) && remote.categories.length > 0
        ? [...remote.categories]
        : [...DEFAULT_CATEGORIES],
    portfolio: Array.isArray(remote.portfolio) ? remote.portfolio : [],
    services: Array.isArray(remote.services) ? remote.services : [],
    faqs: Array.isArray(remote.faqs) ? remote.faqs : [],
    testimonials: Array.isArray(remote.testimonials) ? remote.testimonials : [],
    orders: Array.isArray(remote.orders) ? remote.orders : [],
    sessions: Array.isArray(remote.sessions) ? remote.sessions : currentSessions,
    media: remote.media && typeof remote.media === 'object' ? remote.media : {},
    counters: remote.counters || {
      portfolio: remote.portfolio.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0),
      services: (remote.services || []).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0),
      faqs: (remote.faqs || []).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0),
      testimonials: (remote.testimonials || []).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0),
      orders: (remote.orders || []).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0),
    },
  };
  if (!db.data.meta.session_secret && currentSecret) {
    db.data.meta.session_secret = currentSecret;
  }
  if (!db.data.meta.admin_password_hash && initialAdminPassword && initialAdminPassword.trim().length > 0) {
    db.data.meta.admin_password_hash = hashPassword(initialAdminPassword.trim());
  }
  db.save(false);
}

export function saveMedia(
  db: AppDatabase,
  id: string,
  mimeType: string,
  dataBase64: string
): void {
  if (!db.data.media) db.data.media = {};
  db.data.media[id] = {
    mimeType,
    dataBase64,
    created_at: nowIso(),
  };
  db.save();
}

export function getMedia(db: AppDatabase, id: string): MediaEntry | null {
  return db.data.media?.[id] || null;
}

export function deleteMedia(db: AppDatabase, id: string): boolean {
  if (!db.data.media || !db.data.media[id]) return false;
  delete db.data.media[id];
  db.save();
  return true;
}

export function getMeta(db: AppDatabase, key: string): string | undefined {
  return db.data.meta[key];
}

export function setMeta(db: AppDatabase, key: string, value: string): void {
  db.data.meta[key] = value;
  db.save();
}

function normalizeDirection(val: unknown, fallback: RowDirection): RowDirection {
  return val === 'left' || val === 'right' ? val : fallback;
}

function normalizeSectionOrder(val: unknown): SectionId[] {
  const valid: SectionId[] = ['work', 'about', 'testimonials'];
  if (!Array.isArray(val)) return [...DEFAULT_SECTION_ORDER];
  const filtered = val.filter((x): x is SectionId => valid.includes(x as SectionId));
  const unique = [...new Set(filtered)];
  for (const id of valid) {
    if (!unique.includes(id)) unique.push(id);
  }
  return unique;
}

export function getSiteConfig(db: AppDatabase): SiteConfig {
  const raw = db.data.meta.site_config;
  if (!raw) return { ...DEFAULT_SITE_CONFIG };
  try {
    const parsed = JSON.parse(raw) as Partial<SiteConfig>;
    return {
      ...DEFAULT_SITE_CONFIG,
      ...parsed,
      marqueeSpeed:
        typeof parsed.marqueeSpeed === 'number' && Number.isFinite(parsed.marqueeSpeed)
          ? Math.max(10, Math.min(200, parsed.marqueeSpeed))
          : DEFAULT_SITE_CONFIG.marqueeSpeed,
      row1Direction: normalizeDirection(parsed.row1Direction, 'left'),
      row2Direction: normalizeDirection(parsed.row2Direction, 'right'),
      row3Direction: normalizeDirection(parsed.row3Direction, 'left'),
      pauseOnHover:
        typeof parsed.pauseOnHover === 'boolean'
          ? parsed.pauseOnHover
          : DEFAULT_SITE_CONFIG.pauseOnHover,
      scrollParallaxEnabled:
        typeof parsed.scrollParallaxEnabled === 'boolean'
          ? parsed.scrollParallaxEnabled
          : DEFAULT_SITE_CONFIG.scrollParallaxEnabled,
      scrollParallaxStrength:
        typeof parsed.scrollParallaxStrength === 'number' &&
        Number.isFinite(parsed.scrollParallaxStrength)
          ? Math.max(0, Math.min(1, parsed.scrollParallaxStrength))
          : DEFAULT_SITE_CONFIG.scrollParallaxStrength,
      heroParallaxEnabled:
        typeof parsed.heroParallaxEnabled === 'boolean'
          ? parsed.heroParallaxEnabled
          : DEFAULT_SITE_CONFIG.heroParallaxEnabled,
      revealAnimationsEnabled:
        typeof parsed.revealAnimationsEnabled === 'boolean'
          ? parsed.revealAnimationsEnabled
          : DEFAULT_SITE_CONFIG.revealAnimationsEnabled,
      smoothScrollEnabled:
        typeof parsed.smoothScrollEnabled === 'boolean'
          ? parsed.smoothScrollEnabled
          : DEFAULT_SITE_CONFIG.smoothScrollEnabled,
      sectionOrder: normalizeSectionOrder(parsed.sectionOrder),
      showHero:
        typeof parsed.showHero === 'boolean' ? parsed.showHero : DEFAULT_SITE_CONFIG.showHero,
      showWork:
        typeof parsed.showWork === 'boolean' ? parsed.showWork : DEFAULT_SITE_CONFIG.showWork,
      showAbout:
        typeof parsed.showAbout === 'boolean' ? parsed.showAbout : DEFAULT_SITE_CONFIG.showAbout,
      showTestimonials:
        typeof parsed.showTestimonials === 'boolean'
          ? parsed.showTestimonials
          : DEFAULT_SITE_CONFIG.showTestimonials,
      showStats:
        typeof parsed.showStats === 'boolean' ? parsed.showStats : DEFAULT_SITE_CONFIG.showStats,
      showServices:
        typeof parsed.showServices === 'boolean'
          ? parsed.showServices
          : DEFAULT_SITE_CONFIG.showServices,
      showFaq: typeof parsed.showFaq === 'boolean' ? parsed.showFaq : DEFAULT_SITE_CONFIG.showFaq,
      showOrder:
        typeof parsed.showOrder === 'boolean' ? parsed.showOrder : DEFAULT_SITE_CONFIG.showOrder,
      showFooter:
        typeof parsed.showFooter === 'boolean' ? parsed.showFooter : DEFAULT_SITE_CONFIG.showFooter,
      showFooterInstagram:
        typeof parsed.showFooterInstagram === 'boolean'
          ? parsed.showFooterInstagram
          : DEFAULT_SITE_CONFIG.showFooterInstagram,
      showFooterEmail:
        typeof parsed.showFooterEmail === 'boolean'
          ? parsed.showFooterEmail
          : DEFAULT_SITE_CONFIG.showFooterEmail,
      showFooterPhone:
        typeof parsed.showFooterPhone === 'boolean'
          ? parsed.showFooterPhone
          : DEFAULT_SITE_CONFIG.showFooterPhone,
      showFooterWhatsApp:
        typeof parsed.showFooterWhatsApp === 'boolean'
          ? parsed.showFooterWhatsApp
          : DEFAULT_SITE_CONFIG.showFooterWhatsApp,
      footerStyle:
        parsed.footerStyle === 'monochrome' || parsed.footerStyle === 'royal-amber'
          ? parsed.footerStyle
          : DEFAULT_SITE_CONFIG.footerStyle,
      stats:
        Array.isArray(parsed.stats) && parsed.stats.length === 3
          ? parsed.stats
          : DEFAULT_SITE_CONFIG.stats,
      bodyFont:
        typeof parsed.bodyFont === 'string' && parsed.bodyFont.trim()
          ? parsed.bodyFont.trim().slice(0, 60)
          : DEFAULT_SITE_CONFIG.bodyFont,
      headingFont:
        typeof parsed.headingFont === 'string' && parsed.headingFont.trim()
          ? parsed.headingFont.trim().slice(0, 60)
          : DEFAULT_SITE_CONFIG.headingFont,
      brandFont:
        typeof parsed.brandFont === 'string' && parsed.brandFont.trim()
          ? parsed.brandFont.trim().slice(0, 60)
          : DEFAULT_SITE_CONFIG.brandFont,
    };
  } catch {
    return { ...DEFAULT_SITE_CONFIG };
  }
}

export function saveSiteConfig(db: AppDatabase, nextConfig: Partial<SiteConfig>): SiteConfig {
  const current = getSiteConfig(db);
  const sanitized: Partial<SiteConfig> = {};
  const stringKeys: (keyof Omit<
    SiteConfig,
    | 'stats'
    | 'marqueeSpeed'
    | 'row1Direction'
    | 'row2Direction'
    | 'row3Direction'
    | 'pauseOnHover'
    | 'scrollParallaxEnabled'
    | 'scrollParallaxStrength'
    | 'heroParallaxEnabled'
    | 'revealAnimationsEnabled'
    | 'smoothScrollEnabled'
    | 'sectionOrder'
    | 'showHero'
    | 'showWork'
    | 'showAbout'
    | 'showTestimonials'
    | 'showStats'
    | 'showServices'
    | 'showFaq'
    | 'showOrder'
    | 'showFooter'
    | 'showFooterInstagram'
    | 'showFooterEmail'
    | 'showFooterPhone'
    | 'showFooterWhatsApp'
    | 'footerStyle'
  >)[] = [
    'brandName',
    'designerName',
    'instagramHandle',
    'instagramUrl',
    'contactEmail',
    'contactPhone',
    'navWorkLabel',
    'navAboutLabel',
    'navTestimonialsLabel',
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
    'workIndexLabel',
    'workEyebrow',
    'workHeading',
    'workSubtitle',
    'workHint',
    'aboutIndexLabel',
    'aboutEyebrow',
    'aboutHeading',
    'aboutLogoUrl',
    'aboutBody',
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
    'testimonialsIndexLabel',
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
    'whatsappUrl',
    'footerAvailability',
    'footerCtaHeading',
    'footerCtaSubtitle',
    'footerCtaButtonLabel',
    'footerCtaHref',
    'footerTagline',
    'footerCopyright',
    'footerBackToTopLabel',
    'bodyFont',
    'headingFont',
    'brandFont',
  ];
  for (const key of stringKeys) {
    if (nextConfig[key] !== undefined) {
      const limit = key === 'aboutBody' ? 1200 : 500;
      sanitized[key] = String(nextConfig[key]).trim().slice(0, limit);
    }
  }
  const boolKeys: (
    | 'pauseOnHover'
    | 'scrollParallaxEnabled'
    | 'heroParallaxEnabled'
    | 'revealAnimationsEnabled'
    | 'smoothScrollEnabled'
    | 'showHero'
    | 'showWork'
    | 'showAbout'
    | 'showTestimonials'
    | 'showStats'
    | 'showServices'
    | 'showFaq'
    | 'showOrder'
    | 'showFooter'
    | 'showFooterInstagram'
    | 'showFooterEmail'
    | 'showFooterPhone'
    | 'showFooterWhatsApp'
  )[] = [
    'pauseOnHover',
    'scrollParallaxEnabled',
    'heroParallaxEnabled',
    'revealAnimationsEnabled',
    'smoothScrollEnabled',
    'showHero',
    'showWork',
    'showAbout',
    'showTestimonials',
    'showStats',
    'showServices',
    'showFaq',
    'showOrder',
    'showFooter',
    'showFooterInstagram',
    'showFooterEmail',
    'showFooterPhone',
    'showFooterWhatsApp',
  ];
  for (const key of boolKeys) {
    if (typeof nextConfig[key] === 'boolean') {
      sanitized[key] = nextConfig[key];
    }
  }
  if (nextConfig.marqueeSpeed !== undefined && Number.isFinite(Number(nextConfig.marqueeSpeed))) {
    sanitized.marqueeSpeed = Math.max(10, Math.min(200, Number(nextConfig.marqueeSpeed)));
  }
  if (
    nextConfig.scrollParallaxStrength !== undefined &&
    Number.isFinite(Number(nextConfig.scrollParallaxStrength))
  ) {
    sanitized.scrollParallaxStrength = Math.max(
      0,
      Math.min(1, Number(nextConfig.scrollParallaxStrength))
    );
  }
  if (nextConfig.row1Direction !== undefined) {
    sanitized.row1Direction = normalizeDirection(nextConfig.row1Direction, current.row1Direction);
  }
  if (nextConfig.row2Direction !== undefined) {
    sanitized.row2Direction = normalizeDirection(nextConfig.row2Direction, current.row2Direction);
  }
  if (nextConfig.row3Direction !== undefined) {
    sanitized.row3Direction = normalizeDirection(nextConfig.row3Direction, current.row3Direction);
  }
  if (nextConfig.sectionOrder !== undefined) {
    sanitized.sectionOrder = normalizeSectionOrder(nextConfig.sectionOrder);
  }
  if (nextConfig.footerStyle === 'monochrome' || nextConfig.footerStyle === 'royal-amber') {
    sanitized.footerStyle = nextConfig.footerStyle;
  }
  if (Array.isArray(nextConfig.stats) && nextConfig.stats.length === 3) {
    sanitized.stats = nextConfig.stats.map((s) => ({
      value: String(s?.value ?? '').trim().slice(0, 40),
      label: String(s?.label ?? '').trim().slice(0, 80),
    }));
  }
  const merged: SiteConfig = { ...current, ...sanitized };
  db.data.meta.site_config = JSON.stringify(merged);
  db.save();
  return merged;
}

export function getCategories(db: AppDatabase): string[] {
  return db.data.categories.length > 0 ? [...db.data.categories] : [...DEFAULT_CATEGORIES];
}

export function saveCategories(db: AppDatabase, catList: unknown): string[] {
  if (!Array.isArray(catList) || catList.length === 0) return getCategories(db);
  const cleaned = catList
    .map((c) => String(c).trim().slice(0, 40))
    .filter((c) => c.length > 0 && c.toLowerCase() !== 'all');
  const unique = [...new Set(cleaned)];
  if (unique.length === 0) return getCategories(db);
  db.data.categories = unique;
  db.save();
  return unique;
}

export function listPortfolio(db: AppDatabase): PortfolioRow[] {
  return [...db.data.portfolio].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export function addPortfolio(
  db: AppDatabase,
  input: Omit<PortfolioRow, 'id' | 'created_at'>
): PortfolioRow {
  const id = ++db.data.counters.portfolio;
  const row: PortfolioRow = { ...input, id, created_at: nowIso() };
  db.data.portfolio.push(row);
  db.save();
  return row;
}

export function updatePortfolio(
  db: AppDatabase,
  id: number,
  patch: Partial<Omit<PortfolioRow, 'id' | 'created_at'>>
): PortfolioRow | null {
  const row = db.data.portfolio.find((p) => p.id === id);
  if (!row) return null;
  Object.assign(row, patch);
  db.save();
  return row;
}

export function deletePortfolio(db: AppDatabase, id: number): PortfolioRow | null {
  const idx = db.data.portfolio.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = db.data.portfolio.splice(idx, 1);
  db.save();
  return removed;
}

export function listServices(db: AppDatabase): ServiceRow[] {
  return [...db.data.services].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export function addService(db: AppDatabase, input: Omit<ServiceRow, 'id'>): ServiceRow {
  const id = ++db.data.counters.services;
  const row: ServiceRow = { ...input, id };
  db.data.services.push(row);
  db.save();
  return row;
}

export function updateService(
  db: AppDatabase,
  id: number,
  patch: Partial<Omit<ServiceRow, 'id'>>
): ServiceRow | null {
  const row = db.data.services.find((s) => s.id === id);
  if (!row) return null;
  Object.assign(row, patch);
  db.save();
  return row;
}

export function deleteService(db: AppDatabase, id: number): boolean {
  const idx = db.data.services.findIndex((s) => s.id === id);
  if (idx === -1) return false;
  db.data.services.splice(idx, 1);
  db.save();
  return true;
}

export function listFaqs(db: AppDatabase): FaqRow[] {
  return [...db.data.faqs].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export function addFaq(db: AppDatabase, input: Omit<FaqRow, 'id'>): FaqRow {
  const id = ++db.data.counters.faqs;
  const row: FaqRow = { ...input, id };
  db.data.faqs.push(row);
  db.save();
  return row;
}

export function updateFaq(
  db: AppDatabase,
  id: number,
  patch: Partial<Omit<FaqRow, 'id'>>
): FaqRow | null {
  const row = db.data.faqs.find((f) => f.id === id);
  if (!row) return null;
  Object.assign(row, patch);
  db.save();
  return row;
}

export function deleteFaq(db: AppDatabase, id: number): boolean {
  const idx = db.data.faqs.findIndex((f) => f.id === id);
  if (idx === -1) return false;
  db.data.faqs.splice(idx, 1);
  db.save();
  return true;
}

export function listTestimonials(db: AppDatabase): TestimonialRow[] {
  return [...db.data.testimonials].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
}

export function addTestimonial(
  db: AppDatabase,
  input: Omit<TestimonialRow, 'id' | 'created_at'>
): TestimonialRow {
  const id = ++db.data.counters.testimonials;
  const row: TestimonialRow = { ...input, id, created_at: nowIso() };
  db.data.testimonials.push(row);
  db.save();
  return row;
}

export function updateTestimonial(
  db: AppDatabase,
  id: number,
  patch: Partial<Omit<TestimonialRow, 'id' | 'created_at'>>
): TestimonialRow | null {
  const row = db.data.testimonials.find((t) => t.id === id);
  if (!row) return null;
  Object.assign(row, patch);
  db.save();
  return row;
}

export function deleteTestimonial(db: AppDatabase, id: number): boolean {
  const idx = db.data.testimonials.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  db.data.testimonials.splice(idx, 1);
  db.save();
  return true;
}

export function listOrders(db: AppDatabase): OrderRow[] {
  return [...db.data.orders].sort((a, b) => b.id - a.id);
}

export function addOrder(
  db: AppDatabase,
  input: Omit<OrderRow, 'id' | 'status' | 'notification_status' | 'notification_detail' | 'created_at'>
): OrderRow {
  const id = ++db.data.counters.orders;
  const row: OrderRow = {
    ...input,
    id,
    status: 'new',
    notification_status: 'not_configured',
    notification_detail: '',
    created_at: nowIso(),
  };
  db.data.orders.push(row);
  db.save();
  return row;
}

export function updateOrder(
  db: AppDatabase,
  id: number,
  patch: Partial<Pick<OrderRow, 'status' | 'notification_status' | 'notification_detail'>>
): OrderRow | null {
  const row = db.data.orders.find((o) => o.id === id);
  if (!row) return null;
  Object.assign(row, patch);
  db.save();
  return row;
}

export function deleteOrder(db: AppDatabase, id: number): boolean {
  const idx = db.data.orders.findIndex((o) => o.id === id);
  if (idx === -1) return false;
  db.data.orders.splice(idx, 1);
  db.save();
  return true;
}

export function createSession(db: AppDatabase, tokenHash: string, expiresAt: number): void {
  const now = Date.now();
  db.data.sessions = db.data.sessions.filter((s) => s.expires_at > now);
  db.data.sessions.push({ token_hash: tokenHash, expires_at: expiresAt, created_at: nowIso() });
  db.save();
}

export function findValidSession(db: AppDatabase, tokenHash: string): SessionRow | null {
  const now = Date.now();
  const prevLen = db.data.sessions.length;
  db.data.sessions = db.data.sessions.filter((s) => s.expires_at > now);
  if (db.data.sessions.length !== prevLen) {
    db.save();
  }
  return db.data.sessions.find((s) => s.token_hash === tokenHash) || null;
}

export function deleteSession(db: AppDatabase, tokenHash: string): void {
  db.data.sessions = db.data.sessions.filter((s) => s.token_hash !== tokenHash);
  db.save();
}
