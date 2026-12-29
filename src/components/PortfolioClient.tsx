import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  Gamepad2,
  Instagram,
  Layers,
  Menu,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import MarqueeRow from './MarqueeRow';
import Lightbox from './Lightbox';
import CloudImage from './CloudImage';
import { submitOrderCloud, subscribePublicPortfolio } from '../lib/cms';
import { applySiteFonts } from '../lib/fonts';
import {
  DEFAULT_FAQS,
  DEFAULT_PORTFOLIO_ITEMS,
  DEFAULT_SECTION_ORDER,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  DEFAULT_TESTIMONIALS,
  DK_LOGO_URL,
  buildWhatsAppUrl,
  mergeSiteConfig,
} from '../lib/defaults';
import type {
  FaqItem,
  PortfolioItem,
  SectionId,
  ServiceItem,
  SiteConfig,
  TestimonialItem,
} from '../types';

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
      <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
    </svg>
  );
}

function BracketLabel({
  label,
  index,
  dark = false,
}: {
  label: string;
  index?: string;
  dark?: boolean;
}) {
  const cornerCls = dark ? 'border-white/35' : 'border-neutral-400';
  return (
    <span
      className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] ${
        dark ? 'text-white/70' : 'text-neutral-600'
      }`}
    >
      <span
        className={`pointer-events-none absolute left-0 top-0 h-1.5 w-1.5 border-l border-t ${cornerCls}`}
        aria-hidden="true"
      />
      <span
        className={`pointer-events-none absolute right-0 top-0 h-1.5 w-1.5 border-r border-t ${cornerCls}`}
        aria-hidden="true"
      />
      <span
        className={`pointer-events-none absolute bottom-0 left-0 h-1.5 w-1.5 border-b border-l ${cornerCls}`}
        aria-hidden="true"
      />
      <span
        className={`pointer-events-none absolute bottom-0 right-0 h-1.5 w-1.5 border-b border-r ${cornerCls}`}
        aria-hidden="true"
      />
      {index ? (
        <span className={`tabular-nums ${dark ? 'text-white/40' : 'text-neutral-400'}`}>
          {index}
        </span>
      ) : null}
      <span>{label}</span>
    </span>
  );
}

export default function PortfolioClient() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>(DEFAULT_PORTFOLIO_ITEMS);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(DEFAULT_TESTIMONIALS);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [faqs, setFaqs] = useState<FaqItem[]>(DEFAULT_FAQS);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [orderForm, setOrderForm] = useState({ fullName: '', contact: '', service: '' });
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    items: PortfolioItem[];
    index: number;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const heroInnerRef = useRef<HTMLDivElement | null>(null);

  // Real-time Cloud Firestore sync (works across all phones, browsers, and redeploys)
  useEffect(() => {
    const unsubscribe = subscribePublicPortfolio({
      onConfig: (next) => setConfig(mergeSiteConfig(next)),
      onPortfolio: (rows) => setPortfolioItems(rows),
      onTestimonials: (rows) => setTestimonials(rows),
      onServices: (rows) => setServices(rows),
      onFaqs: (rows) => setFaqs(rows),
      onReady: () => setLoading(false),
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Apply Admin smooth scrolling preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      document.documentElement.style.scrollBehavior = 'auto';
      return;
    }
    document.documentElement.style.scrollBehavior = config.smoothScrollEnabled ? 'smooth' : 'auto';
  }, [config.smoothScrollEnabled]);

  // Apply Admin-configured typography live across the portfolio
  useEffect(() => {
    applySiteFonts(config);
  }, [config.bodyFont, config.headingFont, config.brandFont]);

  // Sticky hero depth parallax (respects Admin toggle + reduced motion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const el = heroInnerRef.current;
    if (!config.showHero || mq.matches || !config.heroParallaxEnabled) {
      if (el) {
        el.style.transform = '';
        el.style.opacity = '';
      }
      return;
    }

    let rafId = 0;
    const updateParallax = () => {
      const target = heroInnerRef.current;
      if (target) {
        const vh = window.innerHeight || 800;
        const progress = Math.min(1, Math.max(0, window.scrollY / (vh * 0.85)));
        const scale = 1 - progress * 0.05;
        const translateY = -progress * 36;
        const opacity = 1 - progress * 0.82;
        target.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        target.style.opacity = opacity.toFixed(3);
      }
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [config.showHero, config.heroParallaxEnabled]);

  const portfolioSig = useMemo(
    () => portfolioItems.map((i) => `${i.id}:${i.row_group}:${i.category}`).join('|'),
    [portfolioItems]
  );
  const testimonialsSig = useMemo(
    () => testimonials.map((i) => i.id).join('|'),
    [testimonials]
  );
  const servicesSig = useMemo(() => services.map((s) => s.id).join('|'), [services]);
  const faqsSig = useMemo(() => faqs.map((f) => f.id).join('|'), [faqs]);

  useEffect(() => {
    if (activeCategory === 'All') return;
    const exists = (config.categories || []).some(
      (c) => c.toLowerCase() === activeCategory.toLowerCase()
    );
    if (!exists) setActiveCategory('All');
  }, [config.categories, activeCategory]);

  // Smooth IntersectionObserver blur-rise reveal animations (handles dynamic cloud updates cleanly)
  useEffect(() => {
    if (loading) return;
    let observer: IntersectionObserver | null = null;
    const rafId = requestAnimationFrame(() => {
      const elements = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!config.revealAnimationsEnabled || reduced || !('IntersectionObserver' in window)) {
        elements.forEach((el) => el.classList.add('is-revealed'));
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              observer?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.06, rootMargin: '0px 0px -16px 0px' }
      );

      elements.forEach((el) => observer?.observe(el));
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [
    loading,
    config.revealAnimationsEnabled,
    config.showHero,
    config.showStats,
    config.showWork,
    config.showServices,
    config.showAbout,
    config.showTestimonials,
    config.showFaq,
    config.showOrder,
    config.showFooter,
    config.sectionOrder,
    activeCategory,
    portfolioSig,
    testimonialsSig,
    servicesSig,
    faqsSig,
  ]);

  const usedCategories = useMemo(() => {
    const present = new Set<string>();
    for (const item of portfolioItems) {
      const cat = (item.category || '').trim();
      if (cat) present.add(cat.toLowerCase());
    }
    const configured = (config.categories || []).filter((c) => present.has(c.toLowerCase()));
    return configured;
  }, [portfolioItems, config.categories]);

  const filteredPortfolio = useMemo(() => {
    if (activeCategory === 'All') return portfolioItems;
    return portfolioItems.filter((i) => i.category.toLowerCase() === activeCategory.toLowerCase());
  }, [portfolioItems, activeCategory]);

  const rows = useMemo(() => {
    if (filteredPortfolio.length === 0) return [] as PortfolioItem[][];
    const r1 = filteredPortfolio.filter((i) => i.row_group === 1);
    const r2 = filteredPortfolio.filter((i) => i.row_group === 2);
    const r3 = filteredPortfolio.filter((i) => i.row_group === 3);
    if (activeCategory === 'All') {
      return [
        r1.length ? r1 : filteredPortfolio,
        r2.length ? r2 : filteredPortfolio,
        r3.length ? r3 : filteredPortfolio,
      ];
    }
    return [r1, r2, r3].filter((r) => r.length > 0);
  }, [filteredPortfolio, activeCategory]);

  const openLightboxForItem = (item: PortfolioItem) => {
    const sourceList = filteredPortfolio.length > 0 ? filteredPortfolio : portfolioItems;
    const idx = sourceList.findIndex((p) => p.id === item.id);
    if (idx >= 0) {
      setLightboxState({ items: sourceList, index: idx });
    }
  };

  const sectionOrder: SectionId[] =
    Array.isArray(config.sectionOrder) && config.sectionOrder.length > 0
      ? config.sectionOrder
      : DEFAULT_SECTION_ORDER;

  const navLinks = useMemo(() => {
    const list: { href: string; label: string }[] = [];
    for (const id of sectionOrder) {
      if (id === 'work' && config.showWork) {
        list.push({ href: '#work', label: config.navWorkLabel || 'Work' });
      } else if (id === 'about' && config.showAbout) {
        list.push({ href: '#about', label: config.navAboutLabel || 'About' });
      } else if (id === 'testimonials' && config.showTestimonials) {
        list.push({ href: '#testimonials', label: config.navTestimonialsLabel || 'Reviews' });
      }
    }
    if (config.showServices && services.length > 0) {
      list.push({ href: '#services', label: config.navServicesLabel || 'Services' });
    }
    if (config.showFaq && faqs.length > 0) {
      list.push({ href: '#faq', label: config.navFaqLabel || 'FAQ' });
    }
    if (config.showOrder) {
      list.push({ href: '#order', label: config.navCtaLabel || 'Start a Project' });
    }
    return list;
  }, [
    sectionOrder,
    config.showWork,
    config.showAbout,
    config.showTestimonials,
    config.showServices,
    config.showFaq,
    config.showOrder,
    config.navWorkLabel,
    config.navAboutLabel,
    config.navTestimonialsLabel,
    config.navServicesLabel,
    config.navFaqLabel,
    config.navCtaLabel,
    services.length,
    faqs.length,
  ]);

  const serviceOptions = useMemo(() => {
    const opts = services
      .map((s) => (s.service_option || s.title || '').trim())
      .filter(Boolean);
    return opts.length > 0 ? opts : ['YouTube Thumbnail Design'];
  }, [services]);

  useEffect(() => {
    if (!orderForm.service && serviceOptions.length > 0) {
      setOrderForm((prev) => ({ ...prev, service: serviceOptions[0] }));
    }
  }, [serviceOptions, orderForm.service]);

  const handleSelectService = (serviceOption: string) => {
    setOrderForm((prev) => ({ ...prev, service: serviceOption }));
    if (config.showOrder) {
      document.getElementById('order')?.scrollIntoView({
        behavior: config.smoothScrollEnabled ? 'smooth' : 'auto',
      });
    } else {
      document.getElementById('contact')?.scrollIntoView({
        behavior: config.smoothScrollEnabled ? 'smooth' : 'auto',
      });
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderResult(null);
    setOrderSubmitting(true);
    try {
      const selectedService = orderForm.service || serviceOptions[0] || 'Thumbnail Design';
      const { orderCode } = await submitOrderCloud({
        fullName: orderForm.fullName,
        contact: orderForm.contact,
        service: selectedService,
      });
      setOrderForm({ fullName: '', contact: '', service: serviceOptions[0] || '' });
      setOrderResult({
        kind: 'ok',
        text: `Request received (${orderCode}). I will reach out to you shortly.`,
      });
    } catch (err) {
      setOrderResult({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not submit request right now.',
      });
    } finally {
      setOrderSubmitting(false);
    }
  };

  // Brisk, smooth marquee speed (default ~118 px/s, editable from Admin 10–200)
  const baseSpeed = Math.max(10, Math.min(200, Number(config.marqueeSpeed) || 118));
  const parallaxStrength = config.scrollParallaxEnabled
    ? Math.max(0, Math.min(1, Number(config.scrollParallaxStrength) || 0.34))
    : 0;
  const aboutParagraphs = (config.aboutBody || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const logoSrc = config.aboutLogoUrl || DK_LOGO_URL;
  const emailAddress = (config.contactEmail || '').trim();
  const phoneNumber = (config.contactPhone || '').trim();
  const sanitizedTel = phoneNumber.replace(/[^+\d]/g, '');
  const resolvedWhatsApp = buildWhatsAppUrl(config.whatsappUrl, config.contactPhone);
  const whatsappHref = resolvedWhatsApp || 'https://wa.me/';
  const instagramHref = (config.instagramUrl || '').trim();
  const footerCtaLink =
    (config.footerCtaHref || '').trim() ||
    resolvedWhatsApp ||
    (emailAddress ? `mailto:${emailAddress}` : '') ||
    instagramHref ||
    whatsappHref;
  const isExternalCta = /^https?:\/\//i.test(footerCtaLink);
  const isAmberFooter = config.footerStyle === 'royal-amber';
  const currentYear = new Date().getFullYear();
  const brandLower = (config.brandName || 'DK GFX').toLowerCase();

  const sectionsMap: Record<SectionId, ReactNode> = {
    work: config.showWork ? (
      <section key="work" id="work" className="scroll-mt-14 pb-14 pt-10 sm:pb-20 sm:pt-14">
        <div className="mx-auto max-w-6xl px-5 sm:px-8" data-reveal>
          <div className="flex flex-col gap-3 border-b border-neutral-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <BracketLabel
                index={config.workIndexLabel || '01'}
                label={config.workEyebrow || 'Work'}
              />
              <h2 className="font-display mt-3 text-[21px] font-bold leading-[1.12] tracking-[-0.025em] text-neutral-950 sm:text-[26px]">
                {config.workHeading || 'My Recent Work'}
              </h2>
              {config.workSubtitle && (
                <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-neutral-600 sm:text-[13.5px]">
                  {config.workSubtitle}
                </p>
              )}
            </div>

            {config.workHint && (
              <p className="shrink-0 font-mono text-[10.5px] tracking-[0.02em] text-neutral-500">
                {config.workHint}
              </p>
            )}
          </div>
          {usedCategories.length > 1 && portfolioItems.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              {['All', ...usedCategories].map((cat) => {
                const isActive = activeCategory.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-[2px] border px-3 py-1 font-mono text-[11px] tracking-[0.04em] transition-colors ${
                      isActive
                        ? 'border-neutral-950 bg-neutral-950 text-white'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 hover:text-neutral-950'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loading && portfolioItems.length === 0 ? (
          <div className="mx-auto mt-7 grid max-w-6xl grid-cols-1 gap-4 px-5 sm:grid-cols-3 sm:px-8">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="aspect-video animate-pulse rounded-[4px] border border-neutral-200 bg-neutral-100"
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="mx-auto mt-8 max-w-6xl px-5 sm:px-8">
            <div className="rounded-[3px] border border-neutral-200 bg-white/80 py-10 text-center text-xs text-neutral-500">
              No thumbnails found in {activeCategory}.
            </div>
          </div>
        ) : (
          <div className="mt-7 flex flex-col gap-3.5 sm:mt-8 sm:gap-4">
            {rows.map((rowItems, idx) => {
              const dir =
                idx === 0
                  ? config.row1Direction || 'left'
                  : idx === 1
                  ? config.row2Direction || 'right'
                  : config.row3Direction || 'left';
              const rowSpeed =
                idx === 0
                  ? baseSpeed
                  : idx === 1
                  ? Math.max(10, baseSpeed - 8)
                  : Math.min(220, baseSpeed + 8);
              const rowParallax =
                idx === 0
                  ? parallaxStrength
                  : idx === 1
                  ? parallaxStrength * 1.12
                  : parallaxStrength * 0.88;
              return (
                <MarqueeRow
                  key={idx}
                  items={rowItems}
                  direction={dir}
                  speed={rowSpeed}
                  scrollParallax={rowParallax}
                  pauseOnHover={config.pauseOnHover}
                  onSelect={openLightboxForItem}
                  ariaLabel={`Recent work row ${idx + 1}`}
                />
              );
            })}
          </div>
        )}
      </section>
    ) : null,

    about: config.showAbout ? (
      <section
        key="about"
        id="about"
        className="scroll-mt-14 border-t border-neutral-200/80 py-14 sm:py-20"
      >
        <div
          className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-7 px-5 sm:px-8 md:grid-cols-[172px_1fr] md:gap-12"
          data-reveal
        >
          <div className="flex justify-center md:justify-start">
            <div className="h-28 w-28 overflow-hidden rounded-full border border-neutral-200/90 bg-white shadow-[0_10px_28px_rgba(0,0,0,0.06)] sm:h-36 sm:w-36 md:h-[164px] md:w-[164px]">
              <CloudImage
                src={logoSrc}
                alt={`${config.brandName || 'DK GFX'} logo`}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="text-center md:text-left">
            <BracketLabel
              index={config.aboutIndexLabel || '02'}
              label={config.aboutEyebrow || 'About'}
            />
            <h2 className="font-display mt-3 text-[21px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[25px]">
              {config.aboutHeading || 'About Me'}
            </h2>
            <div className="mt-3 space-y-3 text-[13px] leading-[1.68] text-neutral-700 sm:text-[14px]">
              {aboutParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </div>
        </div>
      </section>
    ) : null,

    testimonials: config.showTestimonials ? (
      <section
        key="testimonials"
        id="testimonials"
        className="scroll-mt-14 border-t border-neutral-200/80 py-14 text-neutral-950 sm:py-20"
      >
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="text-center" data-reveal>
            <BracketLabel
              index={config.testimonialsIndexLabel || '03'}
              label={config.testimonialsEyebrow || 'Reviews'}
            />
            <h2 className="font-display mt-3 text-[21px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[26px]">
              {config.testimonialsHeading || 'Reviews'}
            </h2>
            {config.testimonialsSubtitle && (
              <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-neutral-600 sm:text-[13px]">
                {config.testimonialsSubtitle}
              </p>
            )}
          </div>

          {testimonials.length > 0 ? (
            <div className="mt-9 grid grid-cols-1 items-start gap-3.5 md:mt-11 md:grid-cols-3 md:gap-5">
              {[0, 1, 2].map((colIdx) => {
                const colItems = testimonials.filter((_, idx) => idx % 3 === colIdx);
                const colOffset =
                  colIdx === 1 ? 'md:pt-8' : colIdx === 2 ? 'md:pt-14' : 'md:pt-0';
                return (
                  <div key={colIdx} className={`flex flex-col gap-3.5 md:gap-5 ${colOffset}`}>
                    {colItems.map((item, localIdx) => {
                      const clientName = (item.client_name || '').trim();
                      const clientRole = (item.client_role || '').trim();
                      const avatarUrl = (item.avatar_url || '').trim();
                      const hasAuthor = Boolean(clientName || clientRole || avatarUrl);
                      const initial = (clientName || 'R').charAt(0).toUpperCase();
                      return (
                        <article
                          key={item.id}
                          data-reveal
                          style={{ transitionDelay: `${(colIdx + localIdx * 2) * 55}ms` }}
                          className="flex flex-col justify-between rounded-[4px] border border-neutral-200/95 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.025)] transition-colors duration-200 hover:border-neutral-300 sm:p-5"
                        >
                          <p className="text-[13px] font-medium leading-[1.6] text-neutral-900 sm:text-[13.5px]">
                            &ldquo;{item.review_text}&rdquo;
                          </p>

                          {hasAuthor && (
                            <div className="mt-5 flex items-center gap-3">
                              {avatarUrl ? (
                                <CloudImage
                                  src={avatarUrl}
                                  alt={clientName || 'Reviewer'}
                                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <span
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-neutral-100 font-display text-[11px] font-bold text-neutral-800"
                                  aria-hidden="true"
                                >
                                  {initial}
                                </span>
                              )}
                              <div className="min-w-0">
                                {clientName && (
                                  <p className="truncate text-[12.5px] font-semibold tracking-tight text-neutral-950">
                                    {clientName}
                                  </p>
                                )}
                                {clientRole && (
                                  <p className="truncate text-[11px] text-neutral-500">
                                    {clientRole}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-6 text-center text-xs text-neutral-500">
              Reviews coming soon.
            </p>
          )}
        </div>
      </section>
    ) : null,
  };

  return (
    <div className="dk-edge-gradient min-h-screen text-neutral-950 antialiased">
      {/* Minimal Fixed Navigation with matching pixel brand wordmark */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-neutral-200/65 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          <a
            href="#top"
            className="font-pixel whitespace-nowrap shrink-0 text-[13.5px] tracking-[0.02em] text-neutral-950"
          >
            {brandLower}
          </a>

          {navLinks.length > 0 && (
            <nav className="hidden items-center gap-6 md:flex">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="whitespace-nowrap shrink-0 text-[12.5px] text-neutral-600 transition-colors hover:text-neutral-950"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          )}

          {navLinks.length > 0 && (
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-neutral-200 text-neutral-800 transition-colors hover:bg-neutral-100 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          )}
        </div>

        {mobileMenuOpen && navLinks.length > 0 && (
          <div className="border-t border-neutral-200/80 bg-white px-5 pb-4 pt-2 md:hidden">
            <nav className="flex flex-col gap-0.5">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-10 items-center rounded-[4px] px-2 text-[13px] font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="relative">
        {/* Clean Compact Sticky Hero with Scroll Depth Parallax */}
        {config.showHero && (
          <section className="sticky top-0 z-0 flex min-h-[74svh] w-full items-center justify-center overflow-hidden pt-14 sm:min-h-[80svh]">
            <div
              ref={heroInnerRef}
              className="mx-auto flex w-full max-w-2xl flex-col items-center px-5 pb-10 pt-8 text-center will-change-transform sm:px-8"
            >
              <p className="font-pixel mb-2 text-[12px] tracking-[0.06em] text-neutral-950 sm:text-[13px]">
                {config.brandName || 'DK GFX'}
              </p>

              {config.heroBadge && (
                <p className="mb-3 text-[12px] font-medium tracking-[0.02em] text-neutral-600 sm:text-[12.5px]">
                  {config.heroBadge}
                </p>
              )}

              <h1 className="font-display text-balance text-[clamp(1.65rem,3.6vw,2.55rem)] font-bold leading-[1.12] tracking-[-0.03em] text-neutral-950">
                {config.heroTitleBefore}
                {config.heroTitleAccent ? (
                  <>
                    {config.heroTitleBefore ? ' ' : ''}
                    <span className="text-neutral-500">{config.heroTitleAccent}</span>
                  </>
                ) : null}
                {config.heroTitleAfter}
              </h1>

              {config.heroDescription && (
                <p className="mt-3.5 max-w-md text-balance text-[13px] leading-relaxed text-neutral-600 sm:text-[14px]">
                  {config.heroDescription}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                <a
                  href="#work"
                  className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] bg-neutral-950 px-5 text-[12px] font-medium text-white transition-all hover:-translate-y-0.5 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  <span>{config.heroPrimaryCta || 'View My Work'}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </a>
                <a
                  href="#about"
                  className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[2px] border border-neutral-300 bg-white px-5 text-[12px] font-medium text-neutral-950 transition-all hover:-translate-y-0.5 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {config.heroSecondaryCta || 'About Me'}
                </a>
              </div>

              {config.heroScrollHint && (
                <p className="mt-7 text-[11px] font-medium tracking-[0.02em] text-neutral-500">
                  {config.heroScrollHint}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Sliding Content Layer with Admin-controlled Section Order */}
        <div
          className={
            config.showHero
              ? 'dk-edge-gradient relative z-10 rounded-t-[24px] border-t border-neutral-200/85 shadow-[0_-20px_56px_rgba(0,0,0,0.07)] sm:rounded-t-[32px]'
              : 'dk-edge-gradient relative z-10 pt-14'
          }
        >
          {config.showStats &&
            config.stats?.some((s) => (s.value || '').trim() || (s.label || '').trim()) && (
              <section className="border-b border-neutral-200/75 py-8 sm:py-10">
                <div
                  className="mx-auto grid max-w-5xl grid-cols-1 gap-4 px-5 sm:grid-cols-3 sm:gap-6 sm:px-8"
                  data-reveal
                >
                  {config.stats.map((st, idx) => (
                    <div
                      key={idx}
                      className="rounded-[3px] border border-neutral-200/90 bg-white px-5 py-4 text-center sm:text-left"
                    >
                      <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-neutral-950">
                        {st.value || '—'}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">{st.label || ''}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

          {sectionOrder.map((id) => sectionsMap[id])}

          {/* Optional Services Section (enabled from Admin) */}
          {config.showServices && (
            <section
              id="services"
              className="scroll-mt-14 border-t border-neutral-200/75 py-16 sm:py-20"
            >
              <div className="mx-auto max-w-5xl px-5 sm:px-8">
                <div className="text-center" data-reveal>
                  <BracketLabel label={config.servicesEyebrow || 'Services'} />
                  <h2 className="font-display mt-3 text-[24px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[30px]">
                    {config.servicesHeading || 'What I Offer'}
                  </h2>
                  {config.servicesSubtitle && (
                    <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-neutral-500">
                      {config.servicesSubtitle}
                    </p>
                  )}
                </div>

                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {services.map((svc, idx) => {
                    const IconComp =
                      svc.icon === 'gamepad'
                        ? Gamepad2
                        : svc.icon === 'cube'
                        ? Box
                        : svc.icon === 'layers'
                        ? Layers
                        : Sparkles;
                    return (
                      <div
                        key={svc.id}
                        data-reveal
                        style={{ transitionDelay: `${idx * 60}ms` }}
                        className="flex flex-col justify-between rounded-[3px] border border-neutral-200/95 bg-white p-6"
                      >
                        <div>
                          <div className="flex h-9 w-9 items-center justify-center rounded-[2px] border border-neutral-200 bg-neutral-50 text-neutral-900">
                            <IconComp className="h-4 w-4" strokeWidth={1.7} />
                          </div>
                          <h3 className="font-display mt-4 text-base font-bold tracking-tight text-neutral-950">
                            {svc.title}
                          </h3>
                          <p className="mt-2 text-[13px] leading-relaxed text-neutral-600">
                            {svc.description}
                          </p>
                        </div>

                        <div className="mt-5 pt-2">
                          <button
                            type="button"
                            onClick={() => handleSelectService(svc.service_option || svc.title)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-neutral-300 bg-white px-3.5 text-[11.5px] font-medium text-neutral-900 transition-colors hover:border-neutral-950 hover:bg-neutral-950 hover:text-white"
                          >
                            <span>{config.serviceCtaLabel || 'Select'}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Optional FAQ Section (enabled from Admin) */}
          {config.showFaq && faqs.length > 0 && (
            <section
              id="faq"
              className="scroll-mt-14 border-t border-neutral-200/75 py-16 sm:py-20"
            >
              <div className="mx-auto max-w-3xl px-5 sm:px-8">
                <div className="text-center" data-reveal>
                  <BracketLabel label={config.faqEyebrow || 'FAQ'} />
                  <h2 className="font-display mt-3 text-[24px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[30px]">
                    {config.faqHeading || 'Frequently Asked Questions'}
                  </h2>
                  {config.faqSubtitle && (
                    <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-neutral-500">
                      {config.faqSubtitle}
                    </p>
                  )}
                </div>

                <div className="mt-9 divide-y divide-neutral-200/90 border-y border-neutral-200/90 bg-white/80">
                  {faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} data-reveal className="px-4 sm:px-6">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))}
                          className="flex w-full items-center justify-between gap-4 py-4 text-left"
                        >
                          <span className="text-[13.5px] font-medium text-neutral-950 sm:text-[14px]">
                            {faq.question}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-300 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <div className={`accordion-panel ${isOpen ? 'is-open' : ''}`}>
                          <div className="overflow-hidden">
                            <p className="pb-4 text-[13px] leading-relaxed text-neutral-600">
                              {faq.answer}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Optional Order Request Section (enabled from Admin) */}
          {config.showOrder && (
            <section
              id="order"
              className="scroll-mt-14 border-t border-neutral-200/75 py-16 sm:py-20"
            >
              <div className="mx-auto max-w-xl px-5 sm:px-8" data-reveal>
                <div className="text-center">
                  <BracketLabel label={config.orderEyebrow || 'Contact'} />
                  <h2 className="font-display mt-3 text-[24px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[30px]">
                    {config.orderHeading || "Let's Work Together"}
                  </h2>
                  {config.orderSubtitle && (
                    <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-neutral-500">
                      {config.orderSubtitle}
                    </p>
                  )}
                </div>

                <form
                  onSubmit={handleOrderSubmit}
                  className="mt-8 space-y-4 rounded-[3px] border border-neutral-200/95 bg-white p-6"
                >
                  <div>
                    <label htmlFor="order-name" className="block text-xs font-medium text-neutral-700">
                      {config.orderNameLabel || 'Full Name'}
                    </label>
                    <input
                      id="order-name"
                      type="text"
                      required
                      maxLength={100}
                      value={orderForm.fullName}
                      onChange={(e) => setOrderForm({ ...orderForm, fullName: e.target.value })}
                      placeholder={config.orderNamePlaceholder || 'Your name'}
                      className="mt-1.5 h-10 w-full rounded-[2px] border border-neutral-200 bg-neutral-50/60 px-3 text-sm text-neutral-950 focus:border-neutral-950 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="order-contact" className="block text-xs font-medium text-neutral-700">
                      {config.orderContactLabel || 'Instagram ID'}
                    </label>
                    <input
                      id="order-contact"
                      type="text"
                      required
                      maxLength={100}
                      value={orderForm.contact}
                      onChange={(e) => setOrderForm({ ...orderForm, contact: e.target.value })}
                      placeholder={config.orderContactPlaceholder || '@username'}
                      className="mt-1.5 h-10 w-full rounded-[2px] border border-neutral-200 bg-neutral-50/60 px-3 text-sm text-neutral-950 focus:border-neutral-950 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="order-service" className="block text-xs font-medium text-neutral-700">
                      {config.orderServiceLabel || 'Project'}
                    </label>
                    <select
                      id="order-service"
                      value={orderForm.service || serviceOptions[0]}
                      onChange={(e) => setOrderForm({ ...orderForm, service: e.target.value })}
                      className="mt-1.5 h-10 w-full rounded-[2px] border border-neutral-200 bg-neutral-50/60 px-3 text-sm text-neutral-950 focus:border-neutral-950 focus:bg-white focus:outline-none"
                    >
                      {serviceOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  {orderResult && (
                    <div
                      role="status"
                      className={`flex items-center gap-2 rounded-[2px] border px-3 py-2 text-xs font-medium ${
                        orderResult.kind === 'ok'
                          ? 'border-neutral-900 bg-neutral-950 text-white'
                          : 'border-neutral-300 bg-neutral-100 text-neutral-900'
                      }`}
                    >
                      {orderResult.kind === 'ok' && <Check className="h-3.5 w-3.5 shrink-0" />}
                      <span>{orderResult.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={orderSubmitting}
                    className="inline-flex h-10 w-full items-center justify-center rounded-[2px] bg-neutral-950 px-5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
                  >
                    {orderSubmitting ? 'Sending...' : config.orderButtonText || 'Send Request'}
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* Closing CTA Footer */}
          {config.showFooter && (
            <footer
              id="contact"
              className={`scroll-mt-14 ${
                isAmberFooter
                  ? 'dk-footer-amber text-white'
                  : 'dk-footer-glow border-t border-neutral-200/80 text-neutral-950'
              }`}
            >
              <div className="mx-auto max-w-5xl px-5 pb-12 pt-16 text-center sm:px-8 sm:pb-16 sm:pt-24">
                <div data-reveal>
                  {config.footerAvailability && (
                    <p
                      className={`font-mono text-[11px] uppercase tracking-[0.12em] ${
                        isAmberFooter ? 'text-white/85' : 'text-neutral-600'
                      }`}
                    >
                      {config.footerAvailability}
                    </p>
                  )}

                  <h2
                    className={`font-display mt-3.5 text-balance text-[clamp(1.5rem,4vw,2.75rem)] font-bold uppercase leading-[1.06] tracking-[-0.02em] ${
                      isAmberFooter ? 'text-white' : 'text-neutral-950'
                    }`}
                  >
                    {config.footerCtaHeading || "LET'S WORK TOGETHER"}
                  </h2>

                  {config.footerCtaSubtitle && (
                    <p
                      className={`mx-auto mt-3.5 max-w-[380px] text-balance text-[12.5px] leading-[1.6] sm:text-[13.5px] ${
                        isAmberFooter ? 'text-white/80' : 'text-neutral-600'
                      }`}
                    >
                      {config.footerCtaSubtitle}
                    </p>
                  )}

                  <div className="mt-6 flex justify-center">
                    <a
                      href={footerCtaLink}
                      target={isExternalCta ? '_blank' : undefined}
                      rel={isExternalCta ? 'noopener noreferrer' : undefined}
                      className={`inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[2px] px-6 text-[12px] font-semibold tracking-[0.01em] transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                        isAmberFooter
                          ? 'bg-white text-neutral-950 shadow-[0_8px_24px_rgba(0,0,0,0.22)] hover:bg-neutral-100 focus-visible:ring-white focus-visible:ring-offset-transparent'
                          : 'bg-neutral-950 text-white shadow-[0_8px_22px_rgba(0,0,0,0.12)] hover:bg-neutral-800 focus-visible:ring-neutral-950'
                      }`}
                    >
                      {config.footerCtaButtonLabel || 'Contact'}
                    </a>
                  </div>
                </div>
              </div>

              {/* Bottom Brand & Direct Links Bar */}
              <div className={isAmberFooter ? 'border-t border-white/15' : 'border-t border-neutral-300/60'}>
                <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-5 px-5 py-7 sm:flex-row sm:items-center sm:px-8 sm:py-8">
                  {/* Left: DK GFX Logo + Pixel Wordmark */}
                  <div className="flex flex-col items-center sm:items-start">
                    <a
                      href="#top"
                      className={`inline-flex items-center gap-2.5 transition-opacity hover:opacity-85 ${
                        isAmberFooter ? 'text-white' : 'text-neutral-950'
                      }`}
                    >
                      <span
                        className={`h-6 w-6 overflow-hidden rounded-[4px] ${
                          isAmberFooter
                            ? 'border border-white/30 bg-white/15'
                            : 'border border-neutral-300/90 bg-white'
                        }`}
                      >
                        <CloudImage
                          src={logoSrc}
                          alt={`${config.brandName || 'DK GFX'} logo`}
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <span className="font-pixel text-[14.5px] leading-none tracking-[0.02em]">
                        {brandLower}
                      </span>
                    </a>
                    {config.footerCopyright && (
                      <p
                        className={`mt-2.5 text-[11px] ${
                          isAmberFooter ? 'text-white/80' : 'text-neutral-500'
                        }`}
                      >
                        &copy; {currentYear} {config.brandName || 'DK GFX'}.{' '}
                        {config.footerCopyright}
                      </p>
                    )}
                  </div>

                  {/* Right: Clickable Email ID + Translucent Icon Buttons (Instagram & WhatsApp) */}
                  <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-end sm:gap-3.5">
                    {config.showFooterEmail && emailAddress && (
                      <a
                        href={`mailto:${emailAddress}`}
                        className={`break-all text-[12px] font-medium transition-colors ${
                          isAmberFooter
                            ? 'text-white/95 hover:text-white'
                            : 'text-neutral-800 hover:text-neutral-950'
                        }`}
                      >
                        {emailAddress}
                      </a>
                    )}

                    {config.showFooterPhone && phoneNumber && sanitizedTel && (
                      <a
                        href={`tel:${sanitizedTel}`}
                        className={`inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors ${
                          isAmberFooter
                            ? 'text-white/95 hover:text-white'
                            : 'text-neutral-800 hover:text-neutral-950'
                        }`}
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                        <span>{phoneNumber}</span>
                      </a>
                    )}

                    <div className="flex items-center gap-2">
                      {config.showFooterInstagram && instagramHref && (
                        <a
                          href={instagramHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Instagram"
                          title={config.instagramHandle || 'Instagram'}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 ${
                            isAmberFooter
                              ? 'border border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 focus-visible:ring-white'
                              : 'border border-neutral-300/90 bg-white/85 text-neutral-900 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:ring-neutral-950'
                          }`}
                        >
                          <Instagram className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </a>
                      )}

                      {config.showFooterWhatsApp && (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="WhatsApp"
                          title="WhatsApp"
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 ${
                            isAmberFooter
                              ? 'border border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 focus-visible:ring-white'
                              : 'border border-neutral-300/90 bg-white/85 text-neutral-900 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white focus-visible:ring-neutral-950'
                          }`}
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </footer>
          )}
        </div>
      </main>

      <Lightbox
        items={lightboxState?.items || portfolioItems}
        activeIndex={lightboxState ? lightboxState.index : null}
        onClose={() => setLightboxState(null)}
        onNavigate={(next) =>
          setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
        }
      />
    </div>
  );
}
