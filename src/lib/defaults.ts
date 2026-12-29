import type { FaqItem, FooterStyle, PortfolioItem, RowDirection, SectionId, ServiceItem, SiteConfig, TestimonialItem } from '../types';

export const DEFAULT_CATEGORIES = ['Selected', 'Featured', 'Recent'];
export const DEFAULT_SECTION_ORDER: SectionId[] = ['work', 'about', 'testimonials'];

export const DK_LOGO_URL = '/assets/aistudio/Picsart_26-12-25_18-11-57-624_9c7d718c.png';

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
  categories: [...DEFAULT_CATEGORIES],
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
  aboutLogoUrl: DK_LOGO_URL,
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

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'test-1',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: 'Thumbnail looks really good bro',
    avatar_url: '',
    is_sample: 1,
    sort_order: 1,
  },
  {
    id: 'test-2',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: 'Bhai thumbnail ekdum mast bana hai',
    avatar_url: '',
    is_sample: 1,
    sort_order: 2,
  },
  {
    id: 'test-3',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: "I'd rate this a solid 9 by 10 Amazing work",
    avatar_url: '',
    is_sample: 1,
    sort_order: 3,
  },
  {
    id: 'test-4',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: '10 by 10 bro the thumbnail looks fire',
    avatar_url: '',
    is_sample: 1,
    sort_order: 4,
  },
  {
    id: 'test-5',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: 'The quality is amazing. Keep it up',
    avatar_url: '',
    is_sample: 1,
    sort_order: 5,
  },
  {
    id: 'test-6',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: 'Great work bro exactly what I wanted',
    avatar_url: '',
    is_sample: 1,
    sort_order: 6,
  },
  {
    id: 'test-7',
    client_name: '',
    client_role: '',
    rating: 5,
    review_text: 'Really liked the overall look Great job',
    avatar_url: '',
    is_sample: 1,
    sort_order: 7,
  },
];

export const DEFAULT_PORTFOLIO_ITEMS: PortfolioItem[] = [
  { id: 'drive-01', title: 'Krupa Watchparty Special', category: 'Selected', row_group: 1, image_url: '/uploads/drive/10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI.jpg', sort_order: 1 },
  { id: 'drive-02', title: 'Aish Thumbnail II', category: 'Selected', row_group: 2, image_url: '/uploads/drive/14lzeTOuJOPq1VrGvNSJjn8iUAbQwv9CB.jpg', sort_order: 2 },
  { id: 'drive-03', title: 'Khyati Thumbnail #1', category: 'Selected', row_group: 3, image_url: '/uploads/drive/19N8A92VHnT-oed41lNXQxQ0Zs3G-LVca.jpg', sort_order: 3 },
  { id: 'drive-04', title: 'Selected Showcase III', category: 'Selected', row_group: 1, image_url: '/uploads/drive/19RcE0uQeS8pnLaC0qAAuumx6ShhhNXE-.jpg', sort_order: 4 },
  { id: 'drive-05', title: 'Anchit Phantom Blade', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1BL2ZIRGFajuYgffp_J7Z6h39t5E_kwu2.jpg', sort_order: 5 },
  { id: 'drive-06', title: 'Khyati Update 4.7', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1BSxgiiRfbmf6543Rymqj2jeyLZTqtaY5.jpg', sort_order: 6 },
  { id: 'drive-07', title: 'Aish Crate Opening', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1BekySQd8HMN6zzWPZRiFTkI8ImEqDmEM.jpg', sort_order: 7 },
  { id: 'drive-08', title: 'Aish Thumbnail I', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1CQCcYc4ke1B4s0Ze0W6kaY-ET9Ymeqvq.jpg', sort_order: 8 },
  { id: 'drive-09', title: 'Uddeshya Onimusha', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1Iymwtap5JMCOt8QzaRk_9a83EvC1DLwL.jpg', sort_order: 9 },
  { id: 'drive-10', title: 'DK GFX Composition', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1MC1tc2ufdpTeA6TaOwqWPusdjJFXGVA9.jpg', sort_order: 10 },
  { id: 'drive-11', title: 'Selected Showcase II', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1O25kvgsJWn7XNkeZ7iGubynSLc1fBDwB.jpg', sort_order: 11 },
  { id: 'drive-12', title: 'Harsha Radiant', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1O4qfUOZ4Avkuf3VMB9d1ALGOfUjlOvX-.jpg', sort_order: 12 },
  { id: 'drive-13', title: 'Selected Showcase VI', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1P2VR0It9EZ3-kkFplw5zElVdOaQY1sgO.jpg', sort_order: 13 },
  { id: 'drive-14', title: 'Trooper Thumbnail V', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1UyJojW2yNq07FtkrWESobo_PXqUPgJUT.jpg', sort_order: 14 },
  { id: 'drive-15', title: 'Anchit Stealing Cars', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1Yc6Elgufk5O5UsDHs5wyfBe5Q76vSZ19.jpg', sort_order: 15 },
  { id: 'drive-16', title: 'Anchit Vice City', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1f-THMUJnM0QfKjjH1NzkCFwrhhyv_O22.jpg', sort_order: 16 },
  { id: 'drive-17', title: 'Selected Showcase V', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1g1aZyd_P3UelQlGxgfMP6VwSFFAAVmup.jpg', sort_order: 17 },
  { id: 'drive-18', title: 'Selected Showcase I', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1h22qxiihWBCfpXpvDYeRvJqZhyP_R7-N.jpg', sort_order: 18 },
  { id: 'drive-19', title: 'Selected Showcase VII', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1hQdaVVLU82DOJtNZyoOlkRyaQUh2aWI5.jpg', sort_order: 19 },
  { id: 'drive-20', title: 'Shadow 4.6 Update', category: 'Selected', row_group: 2, image_url: '/uploads/drive/1ocHbI4BE5vl153wX8IdDr7elBH6nHOwL.jpg', sort_order: 20 },
  { id: 'drive-21', title: 'Anchit Champion Title', category: 'Selected', row_group: 3, image_url: '/uploads/drive/1uILlmoqYvrIpYYaUz4GuJpGqw5d50pUo.jpg', sort_order: 21 },
  { id: 'drive-22', title: 'Selected Showcase IV', category: 'Selected', row_group: 1, image_url: '/uploads/drive/1vImEkBHxCRMNyT57qNXySsaN7MBMsOdi.jpg', sort_order: 22 },
];

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'svc-custom',
    title: 'Custom Thumbnails',
    description: 'Clean, focused thumbnail compositions built to stand out across creator feeds.',
    icon: 'sparkles',
    service_option: 'Custom Thumbnails',
    sort_order: 1,
  },
  {
    id: 'svc-branding',
    title: 'Channel Style Setup',
    description: 'Cohesive layout, color balance, and typography tailored to your channel look.',
    icon: 'cube',
    service_option: 'Channel Style Setup',
    sort_order: 2,
  },
  {
    id: 'svc-redesign',
    title: 'Thumbnail Redesign',
    description: 'Refresh underperforming thumbnails into sharper, clearer visuals ready for clicks.',
    icon: 'gamepad',
    service_option: 'Thumbnail Redesign',
    sort_order: 3,
  },
  {
    id: 'svc-bulk',
    title: 'Monthly Pack',
    description: 'Consistent thumbnail support for creators uploading on a regular schedule.',
    icon: 'layers',
    service_option: 'Monthly Pack',
    sort_order: 4,
  },
];

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'How do I order a thumbnail?',
    answer:
      "Send a message on WhatsApp, Instagram, or email with your video idea. I'll reply quickly to confirm concepts and turnaround.",
    sort_order: 1,
  },
  {
    id: 'faq-2',
    question: 'How long does delivery take?',
    answer:
      'Standard turnaround is 24 to 48 hours depending on concept complexity. Express slots are available when scheduled ahead of time.',
    sort_order: 2,
  },
  {
    id: 'faq-3',
    question: 'Do you offer monthly packages?',
    answer:
      'Yes. Bulk and monthly packages are available for creators uploading consistently with unified channel visuals.',
    sort_order: 3,
  },
  {
    id: 'faq-4',
    question: 'Can I request revisions?',
    answer:
      'Yes, minor color, framing, and text adjustments are included so the final thumbnail matches your video before upload.',
    sort_order: 4,
  },
];

export function normalizeImageUrl(raw: string): string {
  const url = String(raw || '').trim();
  if (!url) return '';
  if (url.startsWith('/api/media/') || url.startsWith('/uploads/') || url.startsWith('/assets/')) {
    return url.slice(0, 1000);
  }

  const driveFileMatch =
    /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i.exec(url) ||
    /drive\.google\.com\/open\?id=([A-Za-z0-9_-]+)/i.exec(url);
  if (driveFileMatch) {
    return `https://drive.google.com/thumbnail?id=${driveFileMatch[1]}&sz=w1280`;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    return '';
  }
  return '';
}

export function buildWhatsAppUrl(whatsappInput?: string, fallbackPhone?: string): string {
  const raw = String(whatsappInput || '').trim();
  if (raw) {
    if (/^https?:\/\//i.test(raw)) {
      try {
        const parsed = new URL(raw);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.toString();
        }
      } catch {
        // Fall through to digits extraction
      }
    }
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 7) {
      return `https://wa.me/${digits}`;
    }
  }
  const phoneDigits = String(fallbackPhone || '').replace(/\D/g, '');
  if (phoneDigits.length >= 7) {
    return `https://wa.me/${phoneDigits}`;
  }
  return '';
}

function clampStr(value: unknown, fallback: string, maxLen: number): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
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

export function mergeSiteConfig(raw?: Partial<SiteConfig> | null): SiteConfig {
  if (!raw) return { ...DEFAULT_SITE_CONFIG };
  return {
    ...DEFAULT_SITE_CONFIG,
    ...raw,
    categories:
      Array.isArray(raw.categories) && raw.categories.length > 0
        ? raw.categories
            .map((c) => String(c).trim().slice(0, 40))
            .filter((c) => c.length > 0 && c.toLowerCase() !== 'all')
            .slice(0, 20)
        : [...DEFAULT_CATEGORIES],
    stats:
      Array.isArray(raw.stats) && raw.stats.length === 3
        ? raw.stats.map((s) => ({
            value: String(s?.value ?? '').trim().slice(0, 40),
            label: String(s?.label ?? '').trim().slice(0, 80),
          }))
        : DEFAULT_SITE_CONFIG.stats.map((s) => ({ ...s })),
    marqueeSpeed:
      typeof raw.marqueeSpeed === 'number' && Number.isFinite(raw.marqueeSpeed)
        ? Math.max(10, Math.min(200, raw.marqueeSpeed))
        : DEFAULT_SITE_CONFIG.marqueeSpeed,
    row1Direction: normalizeDirection(raw.row1Direction, 'left'),
    row2Direction: normalizeDirection(raw.row2Direction, 'right'),
    row3Direction: normalizeDirection(raw.row3Direction, 'left'),
    pauseOnHover:
      typeof raw.pauseOnHover === 'boolean' ? raw.pauseOnHover : DEFAULT_SITE_CONFIG.pauseOnHover,
    scrollParallaxEnabled:
      typeof raw.scrollParallaxEnabled === 'boolean'
        ? raw.scrollParallaxEnabled
        : DEFAULT_SITE_CONFIG.scrollParallaxEnabled,
    scrollParallaxStrength:
      typeof raw.scrollParallaxStrength === 'number' && Number.isFinite(raw.scrollParallaxStrength)
        ? Math.max(0, Math.min(1, raw.scrollParallaxStrength))
        : DEFAULT_SITE_CONFIG.scrollParallaxStrength,
    heroParallaxEnabled:
      typeof raw.heroParallaxEnabled === 'boolean'
        ? raw.heroParallaxEnabled
        : DEFAULT_SITE_CONFIG.heroParallaxEnabled,
    revealAnimationsEnabled:
      typeof raw.revealAnimationsEnabled === 'boolean'
        ? raw.revealAnimationsEnabled
        : DEFAULT_SITE_CONFIG.revealAnimationsEnabled,
    smoothScrollEnabled:
      typeof raw.smoothScrollEnabled === 'boolean'
        ? raw.smoothScrollEnabled
        : DEFAULT_SITE_CONFIG.smoothScrollEnabled,
    sectionOrder: normalizeSectionOrder(raw.sectionOrder),
    showHero: typeof raw.showHero === 'boolean' ? raw.showHero : DEFAULT_SITE_CONFIG.showHero,
    showWork: typeof raw.showWork === 'boolean' ? raw.showWork : DEFAULT_SITE_CONFIG.showWork,
    showAbout: typeof raw.showAbout === 'boolean' ? raw.showAbout : DEFAULT_SITE_CONFIG.showAbout,
    showTestimonials:
      typeof raw.showTestimonials === 'boolean'
        ? raw.showTestimonials
        : DEFAULT_SITE_CONFIG.showTestimonials,
    showStats: typeof raw.showStats === 'boolean' ? raw.showStats : DEFAULT_SITE_CONFIG.showStats,
    showServices:
      typeof raw.showServices === 'boolean' ? raw.showServices : DEFAULT_SITE_CONFIG.showServices,
    showFaq: typeof raw.showFaq === 'boolean' ? raw.showFaq : DEFAULT_SITE_CONFIG.showFaq,
    showOrder: typeof raw.showOrder === 'boolean' ? raw.showOrder : DEFAULT_SITE_CONFIG.showOrder,
    showFooter: typeof raw.showFooter === 'boolean' ? raw.showFooter : DEFAULT_SITE_CONFIG.showFooter,
    showFooterInstagram:
      typeof raw.showFooterInstagram === 'boolean'
        ? raw.showFooterInstagram
        : DEFAULT_SITE_CONFIG.showFooterInstagram,
    showFooterEmail:
      typeof raw.showFooterEmail === 'boolean'
        ? raw.showFooterEmail
        : DEFAULT_SITE_CONFIG.showFooterEmail,
    showFooterPhone:
      typeof raw.showFooterPhone === 'boolean'
        ? raw.showFooterPhone
        : DEFAULT_SITE_CONFIG.showFooterPhone,
    showFooterWhatsApp:
      typeof raw.showFooterWhatsApp === 'boolean'
        ? raw.showFooterWhatsApp
        : DEFAULT_SITE_CONFIG.showFooterWhatsApp,
    footerStyle:
      raw.footerStyle === 'monochrome' || raw.footerStyle === 'royal-amber'
        ? (raw.footerStyle as FooterStyle)
        : DEFAULT_SITE_CONFIG.footerStyle,
    bodyFont: typeof raw.bodyFont === 'string' && raw.bodyFont.trim() ? raw.bodyFont.trim().slice(0, 60) : DEFAULT_SITE_CONFIG.bodyFont,
    headingFont: typeof raw.headingFont === 'string' && raw.headingFont.trim() ? raw.headingFont.trim().slice(0, 60) : DEFAULT_SITE_CONFIG.headingFont,
    brandFont: typeof raw.brandFont === 'string' && raw.brandFont.trim() ? raw.brandFont.trim().slice(0, 60) : DEFAULT_SITE_CONFIG.brandFont,
  };
}

export function sanitizeSiteConfigForWrite(cfg: SiteConfig) {
  const categories = (cfg.categories || DEFAULT_CATEGORIES)
    .map((c) => String(c).trim().slice(0, 40))
    .filter((c) => c.length > 0 && c.toLowerCase() !== 'all');
  const uniqueCategories = [...new Set(categories)].slice(0, 20);
  if (uniqueCategories.length === 0) uniqueCategories.push(...DEFAULT_CATEGORIES);

  const stats = [0, 1, 2].map((i) => ({
    value: clampStr(cfg.stats?.[i]?.value, DEFAULT_SITE_CONFIG.stats[i].value, 40),
    label: clampStr(cfg.stats?.[i]?.label, DEFAULT_SITE_CONFIG.stats[i].label, 80),
  }));

  return {
    brandName: clampStr(cfg.brandName, 'DK GFX', 80) || 'DK GFX',
    designerName: clampStr(cfg.designerName, 'Devansh Kapoor', 80) || 'Devansh Kapoor',
    instagramHandle: clampStr(cfg.instagramHandle, '', 80),
    instagramUrl: clampStr(cfg.instagramUrl, '', 300),
    contactEmail: clampStr(cfg.contactEmail, '', 160),
    contactPhone: clampStr(cfg.contactPhone, '', 40),
    navWorkLabel: clampStr(cfg.navWorkLabel, 'Work', 40),
    navAboutLabel: clampStr(cfg.navAboutLabel, 'About', 40),
    navTestimonialsLabel: clampStr(cfg.navTestimonialsLabel, 'Reviews', 40),
    navServicesLabel: clampStr(cfg.navServicesLabel, 'Services', 40),
    navFaqLabel: clampStr(cfg.navFaqLabel, 'FAQ', 40),
    navCtaLabel: clampStr(cfg.navCtaLabel, 'Start a Project', 60),
    showHero: Boolean(cfg.showHero),
    heroBadge: clampStr(cfg.heroBadge, '', 120),
    heroTitleBefore: clampStr(cfg.heroTitleBefore, '', 120),
    heroTitleAccent: clampStr(cfg.heroTitleAccent, '', 80),
    heroTitleAfter: clampStr(cfg.heroTitleAfter, '', 120),
    heroTitleLine1: clampStr(cfg.heroTitleLine1, '', 160),
    heroTitleLine2: clampStr(cfg.heroTitleLine2, '', 160),
    heroDescription: clampStr(cfg.heroDescription, '', 500),
    heroPrimaryCta: clampStr(cfg.heroPrimaryCta, '', 60),
    heroSecondaryCta: clampStr(cfg.heroSecondaryCta, '', 60),
    heroScrollHint: clampStr(cfg.heroScrollHint, '', 100),
    showStats: Boolean(cfg.showStats),
    stats,
    categories: uniqueCategories,
    showWork: Boolean(cfg.showWork),
    workIndexLabel: clampStr(cfg.workIndexLabel, '01', 12),
    workEyebrow: clampStr(cfg.workEyebrow, '', 80),
    workHeading: clampStr(cfg.workHeading, 'My Recent Work', 120),
    workSubtitle: clampStr(cfg.workSubtitle, '', 300),
    workHint: clampStr(cfg.workHint, '', 200),
    marqueeSpeed: Math.max(10, Math.min(200, Math.round(Number(cfg.marqueeSpeed) || 118))),
    row1Direction: normalizeDirection(cfg.row1Direction, 'left'),
    row2Direction: normalizeDirection(cfg.row2Direction, 'right'),
    row3Direction: normalizeDirection(cfg.row3Direction, 'left'),
    pauseOnHover: Boolean(cfg.pauseOnHover),
    scrollParallaxEnabled: Boolean(cfg.scrollParallaxEnabled),
    scrollParallaxStrength: Math.max(
      0,
      Math.min(1, Number.isFinite(Number(cfg.scrollParallaxStrength)) ? Number(cfg.scrollParallaxStrength) : 0.34)
    ),
    heroParallaxEnabled: Boolean(cfg.heroParallaxEnabled),
    revealAnimationsEnabled: Boolean(cfg.revealAnimationsEnabled),
    smoothScrollEnabled: Boolean(cfg.smoothScrollEnabled),
    sectionOrder: normalizeSectionOrder(cfg.sectionOrder),
    showAbout: Boolean(cfg.showAbout),
    aboutIndexLabel: clampStr(cfg.aboutIndexLabel, '02', 12),
    aboutEyebrow: clampStr(cfg.aboutEyebrow, 'About', 80),
    aboutHeading: clampStr(cfg.aboutHeading, 'About Me', 120),
    aboutLogoUrl: cfg.aboutLogoUrl?.trim() ? normalizeImageUrl(cfg.aboutLogoUrl).slice(0, 500) : '',
    aboutBody: clampStr(cfg.aboutBody, '', 1200),
    resultsEyebrow: clampStr(cfg.resultsEyebrow, '', 80),
    resultsHeading: clampStr(cfg.resultsHeading, '', 120),
    resultsSubtitle: clampStr(cfg.resultsSubtitle, '', 300),
    resultsNote: clampStr(cfg.resultsNote, '', 300),
    resultsBeforeLabel: clampStr(cfg.resultsBeforeLabel, '', 60),
    resultsBeforeCtr: clampStr(cfg.resultsBeforeCtr, '', 30),
    resultsBeforeViews: clampStr(cfg.resultsBeforeViews, '', 30),
    resultsAfterLabel: clampStr(cfg.resultsAfterLabel, '', 60),
    resultsAfterCtr: clampStr(cfg.resultsAfterCtr, '', 30),
    resultsAfterViews: clampStr(cfg.resultsAfterViews, '', 30),
    showServices: Boolean(cfg.showServices),
    servicesEyebrow: clampStr(cfg.servicesEyebrow, '', 80),
    servicesHeading: clampStr(cfg.servicesHeading, 'What I Offer', 120),
    servicesSubtitle: clampStr(cfg.servicesSubtitle, '', 300),
    serviceCtaLabel: clampStr(cfg.serviceCtaLabel, 'Select', 60),
    showTestimonials: Boolean(cfg.showTestimonials),
    testimonialsIndexLabel: clampStr(cfg.testimonialsIndexLabel, '03', 12),
    testimonialsEyebrow: clampStr(cfg.testimonialsEyebrow, '', 80),
    testimonialsHeading: clampStr(cfg.testimonialsHeading, 'Reviews', 120),
    testimonialsSubtitle: clampStr(cfg.testimonialsSubtitle, '', 300),
    showFaq: Boolean(cfg.showFaq),
    faqEyebrow: clampStr(cfg.faqEyebrow, '', 80),
    faqHeading: clampStr(cfg.faqHeading, 'Frequently Asked Questions', 120),
    faqSubtitle: clampStr(cfg.faqSubtitle, '', 300),
    showOrder: Boolean(cfg.showOrder),
    orderEyebrow: clampStr(cfg.orderEyebrow, '', 80),
    orderHeading: clampStr(cfg.orderHeading, "Let's Work Together", 120),
    orderSubtitle: clampStr(cfg.orderSubtitle, '', 300),
    orderNameLabel: clampStr(cfg.orderNameLabel, 'Full Name', 60),
    orderNamePlaceholder: clampStr(cfg.orderNamePlaceholder, 'Your name', 100),
    orderContactLabel: clampStr(cfg.orderContactLabel, 'Instagram ID', 80),
    orderContactPlaceholder: clampStr(cfg.orderContactPlaceholder, '@username', 100),
    orderServiceLabel: clampStr(cfg.orderServiceLabel, 'Project', 60),
    orderButtonText: clampStr(cfg.orderButtonText, 'Send Request', 60),
    showFooter: Boolean(cfg.showFooter),
    showFooterInstagram: Boolean(cfg.showFooterInstagram),
    showFooterEmail: Boolean(cfg.showFooterEmail),
    showFooterPhone: Boolean(cfg.showFooterPhone),
    showFooterWhatsApp: Boolean(cfg.showFooterWhatsApp),
    footerStyle: (cfg.footerStyle === 'royal-amber' ? 'royal-amber' : 'monochrome') as FooterStyle,
    whatsappUrl: clampStr(cfg.whatsappUrl, '', 300),
    footerAvailability: clampStr(cfg.footerAvailability, 'Available for projects', 80),
    footerCtaHeading: clampStr(cfg.footerCtaHeading, "LET'S WORK TOGETHER", 120),
    footerCtaSubtitle: clampStr(cfg.footerCtaSubtitle, '', 260),
    footerCtaButtonLabel: clampStr(cfg.footerCtaButtonLabel, 'Contact', 60),
    footerCtaHref: clampStr(cfg.footerCtaHref, '', 300),
    footerTagline: clampStr(cfg.footerTagline, '', 200),
    footerCopyright: clampStr(cfg.footerCopyright, 'All rights reserved.', 120),
    footerBackToTopLabel: clampStr(cfg.footerBackToTopLabel, '', 40),
    bodyFont: clampStr(cfg.bodyFont, DEFAULT_SITE_CONFIG.bodyFont, 60) || DEFAULT_SITE_CONFIG.bodyFont,
    headingFont: clampStr(cfg.headingFont, DEFAULT_SITE_CONFIG.headingFont, 60) || DEFAULT_SITE_CONFIG.headingFont,
    brandFont: clampStr(cfg.brandFont, DEFAULT_SITE_CONFIG.brandFont, 60) || DEFAULT_SITE_CONFIG.brandFont,
  };
}

export function generateOrderCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `DK-${suffix}`;
}
