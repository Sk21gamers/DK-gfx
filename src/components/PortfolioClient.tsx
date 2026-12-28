import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Instagram, Menu, Phone, X } from 'lucide-react';
import MarqueeRow from './MarqueeRow';
import Lightbox from './Lightbox';
import {
  DEFAULT_PORTFOLIO_ITEMS,
  DEFAULT_SECTION_ORDER,
  DEFAULT_SITE_CONFIG,
  DEFAULT_TESTIMONIALS,
  DK_LOGO_URL,
  buildWhatsAppUrl,
  mergeSiteConfig,
} from '../lib/defaults';
import type { PortfolioItem, SectionId, SiteConfig, TestimonialItem } from '../types';

interface PortfolioApiResponse {
  siteConfig?: Partial<SiteConfig>;
  categories?: string[];
  portfolio?: Array<{
    id: number | string;
    title?: string;
    category?: string;
    row_group?: number;
    image_url?: string;
    sort_order?: number;
  }>;
  testimonials?: Array<{
    id: number | string;
    client_name?: string;
    client_role?: string;
    rating?: number;
    review_text?: string;
    avatar_url?: string;
    is_sample?: number;
    sort_order?: number;
  }>;
  version?: number;
}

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
  const [loading, setLoading] = useState(true);
  const [lightboxState, setLightboxState] = useState<{
    items: PortfolioItem[];
    index: number;
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const heroInnerRef = useRef<HTMLDivElement | null>(null);

  const fetchPortfolioData = useCallback(async () => {
    try {
      const res = await fetch('/api/portfolio-data', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as PortfolioApiResponse;

      if (data.siteConfig) {
        setConfig(
          mergeSiteConfig({
            ...data.siteConfig,
            categories: Array.isArray(data.categories)
              ? data.categories
              : data.siteConfig.categories,
          })
        );
      }

      if (Array.isArray(data.portfolio)) {
        const rows: PortfolioItem[] = data.portfolio.map((row) => ({
          id: String(row.id),
          title: String(row.title ?? ''),
          category: String(row.category ?? ''),
          row_group: [1, 2, 3].includes(Number(row.row_group)) ? Number(row.row_group) : 1,
          image_url: String(row.image_url ?? ''),
          sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
        }));
        setPortfolioItems(rows);
      }

      if (Array.isArray(data.testimonials)) {
        const rows: TestimonialItem[] = data.testimonials.map((row) => ({
          id: String(row.id),
          client_name: String(row.client_name ?? ''),
          client_role: String(row.client_role ?? ''),
          rating: Math.min(5, Math.max(1, Number(row.rating || 5))),
          review_text: String(row.review_text ?? ''),
          avatar_url: String(row.avatar_url ?? ''),
          is_sample: Number(row.is_sample || 0),
          sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
        }));
        setTestimonials(rows);
      }
    } catch (err) {
      console.error('Failed to load portfolio data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load initial data + live real-time sync via SSE, BroadcastChannel, and focus refresh
  useEffect(() => {
    void fetchPortfolioData();

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/portfolio-events');
      source.addEventListener('update', () => {
        void fetchPortfolioData();
      });
    } catch {
      // Fallback handled by BroadcastChannel & focus listener
    }

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('dkgfx-portfolio-sync');
      channel.onmessage = () => {
        void fetchPortfolioData();
      };
    }

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void fetchPortfolioData();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      source?.close();
      channel?.close();
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [fetchPortfolioData]);

  // Apply Admin smooth scrolling preference
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      document.documentElement.style.scrollBehavior = 'auto';
      return;
    }
    document.documentElement.style.scrollBehavior = config.smoothScrollEnabled ? 'smooth' : 'auto';
  }, [config.smoothScrollEnabled]);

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

  // Smooth IntersectionObserver blur-rise reveal animations
  useEffect(() => {
    if (loading) return;
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!config.revealAnimationsEnabled || reduced || !('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [
    loading,
    config.revealAnimationsEnabled,
    config.showHero,
    config.showWork,
    config.showAbout,
    config.showTestimonials,
    config.showFooter,
    config.sectionOrder,
    testimonials.length,
  ]);

  const rows = useMemo(() => {
    if (portfolioItems.length === 0) return [[], [], []] as PortfolioItem[][];
    const r1 = portfolioItems.filter((i) => i.row_group === 1);
    const r2 = portfolioItems.filter((i) => i.row_group === 2);
    const r3 = portfolioItems.filter((i) => i.row_group === 3);
    return [
      r1.length ? r1 : portfolioItems,
      r2.length ? r2 : portfolioItems,
      r3.length ? r3 : portfolioItems,
    ];
  }, [portfolioItems]);

  const openLightboxForItem = (item: PortfolioItem) => {
    const idx = portfolioItems.findIndex((p) => p.id === item.id);
    if (idx >= 0) {
      setLightboxState({ items: portfolioItems, index: idx });
    }
  };

  const sectionOrder: SectionId[] =
    Array.isArray(config.sectionOrder) && config.sectionOrder.length > 0
      ? config.sectionOrder
      : DEFAULT_SECTION_ORDER;

  const navLinks = sectionOrder
    .map((id) => {
      if (id === 'work' && config.showWork) {
        return { href: '#work', label: config.navWorkLabel || 'Work' };
      }
      if (id === 'about' && config.showAbout) {
        return { href: '#about', label: config.navAboutLabel || 'About' };
      }
      if (id === 'testimonials' && config.showTestimonials) {
        return { href: '#testimonials', label: config.navTestimonialsLabel || 'Testimonials' };
      }
      return null;
    })
    .filter((item): item is { href: string; label: string } => Boolean(item));

  // Brisk, smooth marquee speed (default ~96 px/s, editable from Admin 10–200)
  const baseSpeed = Math.max(10, Math.min(200, Number(config.marqueeSpeed) || 96));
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
      <section key="work" id="work" className="scroll-mt-14 pb-16 pt-11 sm:pb-20 sm:pt-14">
        <div className="mx-auto max-w-6xl px-5 sm:px-8" data-reveal>
          <div className="flex flex-col gap-3 border-b border-neutral-200/75 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <BracketLabel
                index={config.workIndexLabel || '01'}
                label={config.workEyebrow || 'Portfolio'}
              />
              <h2 className="font-display mt-3 text-[24px] font-bold leading-[1.08] tracking-[-0.025em] text-neutral-950 sm:text-[28px]">
                {config.workHeading || 'My Recent Work'}
              </h2>
              {config.workSubtitle && (
                <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-neutral-500 sm:text-[13px]">
                  {config.workSubtitle}
                </p>
              )}
            </div>

            {config.workHint && (
              <p className="shrink-0 font-mono text-[10.5px] tracking-[0.02em] text-neutral-400">
                {config.workHint}
              </p>
            )}
          </div>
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
        ) : (
          <div className="mt-7 flex flex-col gap-3.5 sm:mt-8 sm:gap-4">
            <MarqueeRow
              items={rows[0]}
              direction={config.row1Direction || 'left'}
              speed={baseSpeed}
              scrollParallax={parallaxStrength}
              pauseOnHover={config.pauseOnHover}
              onSelect={openLightboxForItem}
              ariaLabel="Recent work row 1"
            />
            <MarqueeRow
              items={rows[1]}
              direction={config.row2Direction || 'right'}
              speed={Math.max(10, baseSpeed - 8)}
              scrollParallax={parallaxStrength * 1.12}
              pauseOnHover={config.pauseOnHover}
              onSelect={openLightboxForItem}
              ariaLabel="Recent work row 2"
            />
            <MarqueeRow
              items={rows[2]}
              direction={config.row3Direction || 'left'}
              speed={Math.min(220, baseSpeed + 8)}
              scrollParallax={parallaxStrength * 0.88}
              pauseOnHover={config.pauseOnHover}
              onSelect={openLightboxForItem}
              ariaLabel="Recent work row 3"
            />
          </div>
        )}
      </section>
    ) : null,

    about: config.showAbout ? (
      <section
        key="about"
        id="about"
        className="scroll-mt-14 border-t border-neutral-200/75 py-16 sm:py-20"
      >
        <div
          className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-8 px-5 sm:px-8 md:grid-cols-[190px_1fr] md:gap-12"
          data-reveal
        >
          <div className="flex justify-center md:justify-start">
            <div className="h-36 w-36 overflow-hidden rounded-full border border-neutral-200/90 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.07)] sm:h-40 sm:w-40 md:h-[180px] md:w-[180px]">
              <img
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
            <h2 className="font-display mt-3 text-[22px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[26px]">
              {config.aboutHeading || 'About Me'}
            </h2>
            <div className="mt-3.5 space-y-3 text-[13px] leading-relaxed text-neutral-600 sm:text-[14px]">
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
        className="scroll-mt-14 border-t border-neutral-200/75 py-16 text-neutral-950 sm:py-24"
      >
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="text-center" data-reveal>
            <BracketLabel
              index={config.testimonialsIndexLabel || '03'}
              label={config.testimonialsEyebrow || 'Reviews'}
            />
            <h2 className="font-display mt-3 text-[24px] font-bold tracking-[-0.025em] text-neutral-950 sm:text-[30px]">
              {config.testimonialsHeading || 'Testimonials'}
            </h2>
            {config.testimonialsSubtitle && (
              <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-neutral-500">
                {config.testimonialsSubtitle}
              </p>
            )}
          </div>

          {testimonials.length > 0 ? (
            <div className="mt-12 grid grid-cols-1 items-start gap-5 md:grid-cols-3 md:gap-7">
              {[0, 1, 2].map((colIdx) => {
                const colItems = testimonials.filter((_, idx) => idx % 3 === colIdx);
                const colOffset =
                  colIdx === 1 ? 'md:pt-10' : colIdx === 2 ? 'md:pt-20' : 'md:pt-0';
                return (
                  <div key={colIdx} className={`flex flex-col gap-5 md:gap-9 ${colOffset}`}>
                    {colItems.map((item, localIdx) => {
                      const initial = (item.client_name || 'C').trim().charAt(0).toUpperCase();
                      const cardShift =
                        colIdx === 0 && localIdx === 1
                          ? 'md:translate-x-2'
                          : colIdx === 2 && localIdx === 1
                          ? 'md:-translate-x-1'
                          : '';
                      return (
                        <article
                          key={item.id}
                          data-reveal
                          style={{ transitionDelay: `${(colIdx + localIdx * 2) * 65}ms` }}
                          className={`flex flex-col justify-between rounded-[3px] border border-neutral-200/95 bg-white p-5 transition-transform duration-300 hover:border-neutral-300 sm:p-6 ${cardShift}`}
                        >
                          <p className="text-[13px] leading-[1.6] text-neutral-600">
                            {item.review_text}
                          </p>

                          <div className="mt-6 flex items-center gap-3">
                            {item.avatar_url ? (
                              <img
                                src={item.avatar_url}
                                alt={item.client_name}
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
                              <p className="truncate text-[12.5px] font-semibold tracking-tight text-neutral-950">
                                {item.client_name}
                              </p>
                              {item.client_role && (
                                <p className="truncate text-[11px] text-neutral-500">
                                  {item.client_role}
                                </p>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-6 text-center text-xs text-neutral-500">
              Client reviews coming soon.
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
          <section className="sticky top-0 z-0 flex min-h-[78svh] w-full items-center justify-center overflow-hidden pt-14 sm:min-h-[82svh]">
            <div
              ref={heroInnerRef}
              className="mx-auto flex w-full max-w-2xl flex-col items-center px-5 pb-12 pt-8 text-center will-change-transform sm:px-8"
            >
              {config.heroBadge && (
                <p className="mb-3.5 text-[11px] font-medium tracking-[0.05em] text-neutral-500">
                  {config.heroBadge}
                </p>
              )}

              <h1 className="font-display text-balance text-[clamp(1.65rem,3.6vw,2.7rem)] font-bold leading-[1.12] tracking-[-0.03em] text-neutral-950">
                {config.heroTitleBefore}
                {config.heroTitleAccent ? (
                  <>
                    {config.heroTitleBefore ? ' ' : ''}
                    <span className="text-neutral-400">{config.heroTitleAccent}</span>
                  </>
                ) : null}
                {config.heroTitleAfter}
              </h1>

              {config.heroDescription && (
                <p className="mt-4 max-w-md text-balance text-[13.5px] leading-relaxed text-neutral-500 sm:text-[14.5px]">
                  {config.heroDescription}
                </p>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href="#work"
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-neutral-950 px-5 text-[12px] font-medium text-white transition-all hover:-translate-y-0.5 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {config.heroPrimaryCta || 'View My Work'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
                <a
                  href="#about"
                  className="inline-flex h-10 items-center whitespace-nowrap rounded-[2px] border border-neutral-300 bg-white px-5 text-[12px] font-medium text-neutral-900 transition-all hover:-translate-y-0.5 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {config.heroSecondaryCta || 'About Me'}
                </a>
              </div>

              {config.heroScrollHint && (
                <p className="mt-7 text-[11px] text-neutral-400">{config.heroScrollHint}</p>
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
          {sectionOrder.map((id) => sectionsMap[id])}

          {/* Closing CTA Footer — Exact reference image layout & typography */}
          {config.showFooter && (
            <footer
              id="contact"
              className={`scroll-mt-14 ${
                isAmberFooter
                  ? 'dk-footer-amber text-white'
                  : 'dk-footer-glow border-t border-neutral-200/80 text-neutral-950'
              }`}
            >
              <div className="mx-auto max-w-5xl px-5 pb-14 pt-20 text-center sm:px-8 sm:pb-20 sm:pt-28">
                <div data-reveal>
                  {config.footerAvailability && (
                    <div
                      className={`inline-flex items-center gap-2 text-[11.5px] font-medium tracking-[0.015em] ${
                        isAmberFooter ? 'text-white/90' : 'text-neutral-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isAmberFooter
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(74,222,128,0.85)]'
                            : 'bg-neutral-900'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{config.footerAvailability}</span>
                    </div>
                  )}

                  <h2
                    className={`font-display mt-4 text-balance text-[clamp(1.75rem,5.2vw,3.55rem)] font-black uppercase leading-[1.03] tracking-[-0.02em] ${
                      isAmberFooter ? 'text-white' : 'text-neutral-950'
                    }`}
                  >
                    {config.footerCtaHeading || "LET'S WORK TOGETHER"}
                  </h2>

                  {config.footerCtaSubtitle && (
                    <p
                      className={`mx-auto mt-4 max-w-[360px] text-balance text-[12.5px] leading-[1.55] sm:text-[13.5px] ${
                        isAmberFooter ? 'text-white/80' : 'text-neutral-500'
                      }`}
                    >
                      {config.footerCtaSubtitle}
                    </p>
                  )}

                  <div className="mt-7 flex justify-center">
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
                        <img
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
