import type { FaqItem, PortfolioItem, ServiceItem, SiteConfig } from '../types';

export const DEFAULT_CATEGORIES = ['Gaming', '3D', 'Redesign'];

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
  categories: [...DEFAULT_CATEGORIES],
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

export const DEFAULT_PORTFOLIO_ITEMS: PortfolioItem[] = [
  { id: 'drive-01', title: 'Krupa Watchparty Special', category: 'Gaming', row_group: 1, image_url: '/uploads/drive/10cxdsQ2_A_JgAmUuxrxuG283O_uWyonI.jpg', sort_order: 1 },
  { id: 'drive-02', title: 'Aish General Thumbnail II', category: 'Gaming', row_group: 2, image_url: '/uploads/drive/14lzeTOuJOPq1VrGvNSJjn8iUAbQwv9CB.jpg', sort_order: 2 },
  { id: 'drive-03', title: 'Khyati Thumbnail #1', category: '3D', row_group: 3, image_url: '/uploads/drive/19N8A92VHnT-oed41lNXQxQ0Zs3G-LVca.jpg', sort_order: 3 },
  { id: 'drive-04', title: '3D Action Showcase III', category: '3D', row_group: 1, image_url: '/uploads/drive/19RcE0uQeS8pnLaC0qAAuumx6ShhhNXE-.jpg', sort_order: 4 },
  { id: 'drive-05', title: 'Anchit Phantom Blade', category: 'Gaming', row_group: 2, image_url: '/uploads/drive/1BL2ZIRGFajuYgffp_J7Z6h39t5E_kwu2.jpg', sort_order: 5 },
  { id: 'drive-06', title: 'Khyati New Update 4.7', category: 'Redesign', row_group: 3, image_url: '/uploads/drive/1BSxgiiRfbmf6543Rymqj2jeyLZTqtaY5.jpg', sort_order: 6 },
  { id: 'drive-07', title: 'Aish Crate Opening', category: 'Gaming', row_group: 1, image_url: '/uploads/drive/1BekySQd8HMN6zzWPZRiFTkI8ImEqDmEM.jpg', sort_order: 7 },
  { id: 'drive-08', title: 'Aish General Thumbnail I', category: '3D', row_group: 2, image_url: '/uploads/drive/1CQCcYc4ke1B4s0Ze0W6kaY-ET9Ymeqvq.jpg', sort_order: 8 },
  { id: 'drive-09', title: 'Uddeshya Onimusha', category: 'Gaming', row_group: 3, image_url: '/uploads/drive/1Iymwtap5JMCOt8QzaRk_9a83EvC1DLwL.jpg', sort_order: 9 },
  { id: 'drive-10', title: 'DK GFX Master Composition', category: '3D', row_group: 1, image_url: '/uploads/drive/1MC1tc2ufdpTeA6TaOwqWPusdjJFXGVA9.jpg', sort_order: 10 },
  { id: 'drive-11', title: '3D Action Showcase II', category: '3D', row_group: 2, image_url: '/uploads/drive/1O25kvgsJWn7XNkeZ7iGubynSLc1fBDwB.jpg', sort_order: 11 },
  { id: 'drive-12', title: 'Harsha Valo Radiant', category: 'Gaming', row_group: 3, image_url: '/uploads/drive/1O4qfUOZ4Avkuf3VMB9d1ALGOfUjlOvX-.jpg', sort_order: 12 },
  { id: 'drive-13', title: '3D Action Showcase VI', category: 'Gaming', row_group: 1, image_url: '/uploads/drive/1P2VR0It9EZ3-kkFplw5zElVdOaQY1sgO.jpg', sort_order: 13 },
  { id: 'drive-14', title: 'Trooper 5th Thumbnail', category: 'Redesign', row_group: 2, image_url: '/uploads/drive/1UyJojW2yNq07FtkrWESobo_PXqUPgJUT.jpg', sort_order: 14 },
  { id: 'drive-15', title: 'Anchit Stealing Cars GTA VI', category: 'Gaming', row_group: 3, image_url: '/uploads/drive/1Yc6Elgufk5O5UsDHs5wyfBe5Q76vSZ19.jpg', sort_order: 15 },
  { id: 'drive-16', title: 'Anchit Vice City', category: 'Gaming', row_group: 1, image_url: '/uploads/drive/1f-THMUJnM0QfKjjH1NzkCFwrhhyv_O22.jpg', sort_order: 16 },
  { id: 'drive-17', title: '3D Action Showcase V', category: '3D', row_group: 2, image_url: '/uploads/drive/1g1aZyd_P3UelQlGxgfMP6VwSFFAAVmup.jpg', sort_order: 17 },
  { id: 'drive-18', title: '3D Action Showcase I', category: '3D', row_group: 3, image_url: '/uploads/drive/1h22qxiihWBCfpXpvDYeRvJqZhyP_R7-N.jpg', sort_order: 18 },
  { id: 'drive-19', title: '3D Action Showcase VII', category: 'Redesign', row_group: 1, image_url: '/uploads/drive/1hQdaVVLU82DOJtNZyoOlkRyaQUh2aWI5.jpg', sort_order: 19 },
  { id: 'drive-20', title: 'Shadow 4.6 Update', category: 'Gaming', row_group: 2, image_url: '/uploads/drive/1ocHbI4BE5vl153wX8IdDr7elBH6nHOwL.jpg', sort_order: 20 },
  { id: 'drive-21', title: 'Anchit Champion Title', category: '3D', row_group: 3, image_url: '/uploads/drive/1uILlmoqYvrIpYYaUz4GuJpGqw5d50pUo.jpg', sort_order: 21 },
  { id: 'drive-22', title: '3D Action Showcase IV', category: '3D', row_group: 1, image_url: '/uploads/drive/1vImEkBHxCRMNyT57qNXySsaN7MBMsOdi.jpg', sort_order: 22 },
];

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'svc-gaming',
    title: 'Gaming Thumbnails',
    description: 'Bold and eye-catching gaming thumbnails built for Minecraft, GTA, BGMI, and FPS feeds.',
    icon: 'gamepad',
    service_option: 'Gaming Thumbnails',
    sort_order: 1,
  },
  {
    id: 'svc-3d',
    title: '3D Thumbnails',
    description: 'Cinematic 3D compositions with dramatic lighting, depth, and clean focal separation.',
    icon: 'cube',
    service_option: '3D Thumbnails',
    sort_order: 2,
  },
  {
    id: 'svc-redesign',
    title: 'Thumbnail Redesign',
    description: 'Transform underperforming thumbnails into sharp, high-contrast concepts engineered for clicks.',
    icon: 'sparkles',
    service_option: 'Thumbnail Redesign',
    sort_order: 3,
  },
  {
    id: 'svc-bulk',
    title: 'Bulk / Monthly Pack',
    description: 'Consistent, reliable thumbnail design support for active weekly YouTube creators.',
    icon: 'layers',
    service_option: 'Bulk / Monthly Pack',
    sort_order: 4,
  },
];

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    question: 'How do I order a thumbnail?',
    answer:
      "Fill out the order form below with your name, Instagram or WhatsApp contact, and service choice. I'll reply quickly to confirm concepts and turnaround.",
    sort_order: 1,
  },
  {
    id: 'faq-2',
    question: 'How long does delivery take?',
    answer:
      'Standard turnaround is 24 to 48 hours depending on 3D scene complexity. Express delivery slots are available when scheduled ahead of time.',
    sort_order: 2,
  },
  {
    id: 'faq-3',
    question: 'Do you offer bulk thumbnail packages?',
    answer:
      'Yes. Monthly and bulk packages are available for creators uploading consistently who want unified channel branding and priority turnaround.',
    sort_order: 3,
  },
  {
    id: 'faq-4',
    question: 'Can I request revisions?',
    answer:
      'Yes, minor color, framing, and text adjustments are included so the final thumbnail matches your video hook before upload.',
    sort_order: 4,
  },
];

export function normalizeImageUrl(raw: string): string {
  const url = String(raw || '').trim();
  if (!url) return '';
  if (url.startsWith('/uploads/')) return url.slice(0, 1000);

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

function clampStr(value: unknown, fallback: string, maxLen: number): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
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
        ? Math.max(10, Math.min(120, raw.marqueeSpeed))
        : DEFAULT_SITE_CONFIG.marqueeSpeed,
    scrollParallaxEnabled:
      typeof raw.scrollParallaxEnabled === 'boolean'
        ? raw.scrollParallaxEnabled
        : DEFAULT_SITE_CONFIG.scrollParallaxEnabled,
    showStats: typeof raw.showStats === 'boolean' ? raw.showStats : DEFAULT_SITE_CONFIG.showStats,
    showServices:
      typeof raw.showServices === 'boolean' ? raw.showServices : DEFAULT_SITE_CONFIG.showServices,
    showFaq: typeof raw.showFaq === 'boolean' ? raw.showFaq : DEFAULT_SITE_CONFIG.showFaq,
    showOrder: typeof raw.showOrder === 'boolean' ? raw.showOrder : DEFAULT_SITE_CONFIG.showOrder,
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
    navWorkLabel: clampStr(cfg.navWorkLabel, 'Work', 40),
    navServicesLabel: clampStr(cfg.navServicesLabel, 'Services', 40),
    navFaqLabel: clampStr(cfg.navFaqLabel, 'FAQ', 40),
    navCtaLabel: clampStr(cfg.navCtaLabel, 'Start a Project', 60),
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
    workEyebrow: clampStr(cfg.workEyebrow, '', 80),
    workHeading: clampStr(cfg.workHeading, 'My Recent Work', 120),
    workSubtitle: clampStr(cfg.workSubtitle, '', 300),
    workHint: clampStr(cfg.workHint, '', 200),
    marqueeSpeed: Math.max(10, Math.min(120, Math.round(Number(cfg.marqueeSpeed) || 36))),
    scrollParallaxEnabled: Boolean(cfg.scrollParallaxEnabled),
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
    serviceCtaLabel: clampStr(cfg.serviceCtaLabel, 'Select service', 60),
    testimonialsEyebrow: clampStr(cfg.testimonialsEyebrow, '', 80),
    testimonialsHeading: clampStr(cfg.testimonialsHeading, '', 120),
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
    orderContactLabel: clampStr(cfg.orderContactLabel, 'Instagram ID / WhatsApp Number', 80),
    orderContactPlaceholder: clampStr(cfg.orderContactPlaceholder, '@username or +91 ...', 100),
    orderServiceLabel: clampStr(cfg.orderServiceLabel, 'Service', 60),
    orderButtonText: clampStr(cfg.orderButtonText, 'Order Bhejo', 60),
    footerTagline: clampStr(cfg.footerTagline, '', 200),
    footerCopyright: clampStr(cfg.footerCopyright, 'All rights reserved.', 120),
    footerBackToTopLabel: clampStr(cfg.footerBackToTopLabel, 'Back to top', 40),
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
