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
  categories: string[];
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

export interface PortfolioItem {
  id: string;
  title: string;
  category: string;
  row_group: number;
  image_url: string;
  sort_order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  title: string;
  description: string;
  icon: 'gamepad' | 'cube' | 'layers' | 'sparkles';
  service_option: string;
  sort_order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TestimonialItem {
  id: string;
  client_name: string;
  client_role: string;
  rating: number;
  review_text: string;
  avatar_url: string;
  is_sample: number;
  sort_order: number;
}

export interface OrderItem {
  id: string;
  order_code: string;
  full_name: string;
  contact: string;
  service: string;
  status: 'new' | 'in_progress' | 'completed' | 'archived';
  createdAt?: { seconds: number; nanoseconds: number } | string | null;
  updatedAt?: { seconds: number; nanoseconds: number } | string | null;
}

export interface AdminUserItem {
  uid: string;
  email: string;
  createdAt?: unknown;
}
