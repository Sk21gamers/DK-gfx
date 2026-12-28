import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Box,
  Check,
  Gamepad2,
  Instagram,
  Layers,
  Menu,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import MarqueeRow from './MarqueeRow';
import Lightbox from './Lightbox';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_FAQS,
  DEFAULT_PORTFOLIO_ITEMS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
} from '../lib/defaults';
import type { FaqItem, PortfolioItem, ServiceItem, SiteConfig } from '../types';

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
  services?: Array<{
    id: number | string;
    title?: string;
    description?: string;
    icon?: string;
    service_option?: string;
    sort_order?: number;
  }>;
  faqs?: Array<{
    id: number | string;
    question?: string;
    answer?: string;
    sort_order?: number;
  }>;
  version?: number;
}

function renderServiceIcon(icon: string) {
  const cls = 'h-5 w-5 text-neutral-900';
  switch (icon) {
    case 'gamepad':
      return <Gamepad2 className={cls} strokeWidth={1.6} />;
    case 'cube':
      return <Box className={cls} strokeWidth={1.6} />;
    case 'layers':
      return <Layers className={cls} strokeWidth={1.6} />;
    default:
      return <Sparkles className={cls} strokeWidth={1.6} />;
  }
}

export default function PortfolioClient() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [categoriesList, setCategoriesList] = useState<string[]>(DEFAULT_CATEGORIES);
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>(DEFAULT_PORTFOLIO_ITEMS);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [faqs, setFaqs] = useState<FaqItem[]>(DEFAULT_FAQS);
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<string>('All');
  const [lightboxState, setLightboxState] = useState<{
    items: PortfolioItem[];
    index: number;
  } | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(DEFAULT_FAQS[0]?.id ?? null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Order form state
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [service, setService] = useState(DEFAULT_SERVICES[0]?.service_option || 'Gaming Thumbnails');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [orderConfirmation, setOrderConfirmation] = useState<{
    orderCode: string;
    service: string;
  } | null>(null);

  const heroInnerRef = useRef<HTMLDivElement | null>(null);

  const fetchPortfolioData = useCallback(async () => {
    try {
      const res = await fetch('/api/portfolio-data', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as PortfolioApiResponse;

      if (data.siteConfig) {
        const merged = mergeSiteConfig({
          ...data.siteConfig,
          categories:
            Array.isArray(data.categories) && data.categories.length > 0
              ? data.categories
              : data.siteConfig.categories || DEFAULT_CATEGORIES,
        });
        setConfig(merged);
      }

      if (Array.isArray(data.categories) && data.categories.length > 0) {
        const cleaned = data.categories.filter(
          (c) => typeof c === 'string' && c.trim().length > 0 && c.toLowerCase() !== 'all'
        );
        if (cleaned.length > 0) {
          setCategoriesList(cleaned);
          setFilter((prev) => {
            if (prev === 'All') return 'All';
            return cleaned.some((c) => c.toLowerCase() === prev.toLowerCase()) ? prev : 'All';
          });
        }
      }

      if (Array.isArray(data.portfolio)) {
        const rows: PortfolioItem[] = data.portfolio.map((row) => ({
          id: String(row.id),
          title: String(row.title ?? ''),
          category: String(row.category ?? 'Gaming'),
          row_group: [1, 2, 3].includes(Number(row.row_group)) ? Number(row.row_group) : 1,
          image_url: String(row.image_url ?? ''),
          sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
        }));
        setPortfolioItems(rows);
      }

      if (Array.isArray(data.services)) {
        const rows: ServiceItem[] = data.services.map((row) => {
          const icon = ['gamepad', 'cube', 'layers', 'sparkles'].includes(String(row.icon))
            ? (String(row.icon) as ServiceItem['icon'])
            : 'sparkles';
          return {
            id: String(row.id),
            title: String(row.title ?? ''),
            description: String(row.description ?? ''),
            icon,
            service_option: String(row.service_option || row.title || ''),
            sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
          };
        });
        setServices(rows);
        if (rows.length > 0) {
          setService((prev) => {
            const options = rows.map((r) => r.service_option || r.title);
            return prev && options.includes(prev) ? prev : options[0] || '';
          });
        }
      }

      if (Array.isArray(data.faqs)) {
        const rows: FaqItem[] = data.faqs.map((row) => ({
          id: String(row.id),
          question: String(row.question ?? ''),
          answer: String(row.answer ?? ''),
          sort_order: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
        }));
        setFaqs(rows);
        setOpenFaqId((prev) =>
          prev && rows.some((f) => f.id === prev) ? prev : rows[0]?.id ?? null
        );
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

  // Sticky hero depth parallax (respects Admin toggle + reduced motion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const el = heroInnerRef.current;
    if (mq.matches || !config.scrollParallaxEnabled) {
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
        const progress = Math.min(1, Math.max(0, window.scrollY / (vh * 0.92)));
        const scale = 1 - progress * 0.065;
        const translateY = -progress * 44;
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
  }, [config.scrollParallaxEnabled]);

  // Smooth IntersectionObserver blur-rise reveal animations
  useEffect(() => {
    if (loading) return;
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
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
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [
    loading,
    config.showStats,
    config.showServices,
    config.showFaq,
    config.showOrder,
    config.stats.length,
    services.length,
    faqs.length,
  ]);

  const categories = useMemo(() => {
    const raw = (categoriesList.length ? categoriesList : DEFAULT_CATEGORIES).filter(
      (c) => c.trim().length > 0 && c.toLowerCase() !== 'all'
    );
    return ['All', ...raw];
  }, [categoriesList]);

  const filteredPortfolio = useMemo(() => {
    if (filter === 'All') return portfolioItems;
    return portfolioItems.filter((item) => item.category.toLowerCase() === filter.toLowerCase());
  }, [portfolioItems, filter]);

  const rows = useMemo(() => {
    if (filteredPortfolio.length === 0) return [[], [], []] as PortfolioItem[][];

    if (filter !== 'All') {
      const r1: PortfolioItem[] = [];
      const r2: PortfolioItem[] = [];
      const r3: PortfolioItem[] = [];
      filteredPortfolio.forEach((item, idx) => {
        if (idx % 3 === 0) r1.push(item);
        else if (idx % 3 === 1) r2.push(item);
        else r3.push(item);
      });
      return [
        r1.length ? r1 : filteredPortfolio,
        r2.length ? r2 : filteredPortfolio,
        r3.length ? r3 : filteredPortfolio,
      ];
    }

    const r1 = filteredPortfolio.filter((i) => i.row_group === 1);
    const r2 = filteredPortfolio.filter((i) => i.row_group === 2);
    const r3 = filteredPortfolio.filter((i) => i.row_group === 3);
    return [
      r1.length ? r1 : filteredPortfolio,
      r2.length ? r2 : filteredPortfolio,
      r3.length ? r3 : filteredPortfolio,
    ];
  }, [filteredPortfolio, filter]);

  const openLightboxForItem = (
    item: PortfolioItem,
    sourceItems: PortfolioItem[] = filteredPortfolio
  ) => {
    const idx = sourceItems.findIndex((p) => p.id === item.id);
    if (idx >= 0) {
      setLightboxState({ items: sourceItems, index: idx });
    }
  };

  const handleSelectServiceAndScroll = (svc: ServiceItem) => {
    setService(svc.service_option || svc.title);
    const el = document.getElementById('order');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setOrderConfirmation(null);

    const trimmedName = fullName.trim().slice(0, 100);
    const trimmedContact = contact.trim().slice(0, 100);
    const trimmedService = (service || services[0]?.service_option || 'Gaming Thumbnails').trim().slice(0, 80);

    if (trimmedName.length < 2) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (trimmedContact.length < 3) {
      setSubmitError('Please enter your Instagram ID or WhatsApp number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: trimmedName,
          contact: trimmedContact,
          service: trimmedService,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; orderCode?: string; error?: string };
      if (!res.ok || !json.orderCode) {
        setSubmitError(json.error || 'Could not submit order right now. Please try again.');
        return;
      }
      setOrderConfirmation({
        orderCode: json.orderCode,
        service: trimmedService,
      });
      setFullName('');
      setContact('');
    } catch (err) {
      console.error('Order submit error:', err);
      setSubmitError('Could not submit order right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navLinks = [
    { href: '#work', label: config.navWorkLabel || 'Work' },
    ...(config.showServices
      ? [{ href: '#services', label: config.navServicesLabel || 'Services' }]
      : []),
    ...(config.showFaq ? [{ href: '#faq', label: config.navFaqLabel || 'FAQ' }] : []),
  ];

  const baseSpeed = Math.max(10, Math.min(120, Number(config.marqueeSpeed) || 36));
  const parallaxAmount = config.scrollParallaxEnabled ? 0.28 : 0;

  return (
    <div className="dk-edge-gradient min-h-screen text-neutral-950 antialiased">
      {/* 1. Fixed Minimal 3-Zone Navigation */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-neutral-200/65 bg-white/78 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToTop();
            }}
            className="whitespace-nowrap shrink-0 text-[15px] font-semibold tracking-tight text-neutral-950"
          >
            {config.brandName}
          </a>

          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="whitespace-nowrap shrink-0 text-sm text-neutral-600 transition-colors hover:text-neutral-950"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {config.showOrder && (
              <a
                href="#order"
                className="hidden whitespace-nowrap shrink-0 rounded-lg bg-neutral-950 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 sm:inline-flex"
              >
                {config.navCtaLabel || 'Start a Project'}
              </a>
            )}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 text-neutral-800 transition-colors hover:bg-neutral-100 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-neutral-200/80 bg-white px-5 pb-5 pt-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-11 items-center rounded-lg px-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950"
                >
                  {link.label}
                </a>
              ))}
              {config.showOrder && (
                <a
                  href="#order"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 flex h-11 items-center justify-center rounded-lg bg-neutral-950 text-sm font-medium text-white hover:bg-neutral-800"
                >
                  {config.navCtaLabel || 'Start a Project'}
                </a>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="relative">
        {/* 2. Full-Viewport Sticky Hero with Scroll Depth Scale + Fade Parallax */}
        <section className="sticky top-0 z-0 flex min-h-[96svh] w-full items-center justify-center overflow-hidden pt-16 sm:min-h-[100svh]">
          <div
            ref={heroInnerRef}
            className="mx-auto flex w-full max-w-4xl flex-col items-center px-5 pb-16 pt-10 text-center will-change-transform sm:px-8"
          >
            {config.heroBadge && (
              <p className="mb-5 text-xs font-medium tracking-[0.06em] text-neutral-500">
                {config.heroBadge}
              </p>
            )}

            <h1 className="text-balance text-[clamp(2.4rem,5.6vw,4.15rem)] font-semibold leading-[1.06] tracking-[-0.032em] text-neutral-950">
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
              <p className="mt-6 max-w-xl text-balance text-[15px] leading-relaxed text-neutral-500 sm:text-[17px]">
                {config.heroDescription}
              </p>
            )}

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              {config.showOrder && config.heroPrimaryCta && (
                <a
                  href="#order"
                  className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-lg bg-neutral-950 px-7 text-sm font-medium text-white transition-all hover:-translate-y-0.5 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {config.heroPrimaryCta}
                  <ArrowRight className="h-4 w-4" />
                </a>
              )}
              {config.heroSecondaryCta && (
                <a
                  href="#work"
                  className="inline-flex h-12 items-center whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-7 text-sm font-medium text-neutral-900 transition-all hover:-translate-y-0.5 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {config.heroSecondaryCta}
                </a>
              )}
            </div>

            <div className="mt-9 flex items-center justify-center gap-4 text-xs text-neutral-500">
              {config.instagramUrl && (
                <a
                  href={config.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition-colors hover:border-neutral-400 hover:text-neutral-950"
                >
                  <Instagram className="h-4 w-4" />
                </a>
              )}
              {config.heroScrollHint && <span>{config.heroScrollHint}</span>}
            </div>
          </div>
        </section>

        {/* 3. Sliding Layer — glides smoothly UP right over the pinned Hero */}
        <div className="dk-edge-gradient relative z-10 rounded-t-[28px] border-t border-neutral-200/85 shadow-[0_-24px_64px_rgba(0,0,0,0.08)] sm:rounded-t-[40px]">
          {/* Dramatic Edge-to-Edge 3-Row Scroll-Parallax Thumbnail Showcase */}
          <section id="work" className="scroll-mt-16 pb-16 pt-12 sm:pb-24 sm:pt-16">
            <div className="mx-auto max-w-6xl px-5 sm:px-8" data-reveal>
              <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
                <div className="max-w-xl">
                  {config.workEyebrow && (
                    <p className="text-xs font-medium text-neutral-500">{config.workEyebrow}</p>
                  )}
                  <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[32px]">
                    {config.workHeading}
                  </h2>
                </div>

                {/* Interactive Category Filter Segmented Control */}
                <div
                  role="tablist"
                  aria-label="Filter gallery"
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-neutral-100/85 p-1"
                >
                  {categories.map((tab) => {
                    const active = filter === tab;
                    return (
                      <button
                        key={tab}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => {
                          setFilter(tab);
                          setLightboxState(null);
                        }}
                        className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                          active
                            ? 'bg-white text-neutral-950 shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-950'
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>
              </div>
              {config.workHint && (
                <p className="mt-3 text-xs text-neutral-400">{config.workHint}</p>
              )}
            </div>

            {loading && portfolioItems.length === 0 ? (
              <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-4 px-5 sm:grid-cols-3 sm:px-8">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="aspect-video animate-pulse rounded-xl border border-neutral-200 bg-neutral-100"
                  />
                ))}
              </div>
            ) : filteredPortfolio.length === 0 ? (
              <div className="mx-auto mt-8 max-w-lg rounded-2xl border border-neutral-200 bg-neutral-50 px-6 py-12 text-center">
                <p className="text-sm font-medium text-neutral-800">No items in {filter} yet.</p>
                <p className="mt-1 text-xs text-neutral-500">
                  Switch back to All to browse the full showcase.
                </p>
              </div>
            ) : (
              <div className="mt-8 flex flex-col gap-4 sm:mt-10 sm:gap-5">
                <MarqueeRow
                  items={rows[0]}
                  direction="left"
                  speed={baseSpeed}
                  scrollParallax={parallaxAmount}
                  onSelect={(item) => openLightboxForItem(item, filteredPortfolio)}
                  ariaLabel="Recent work row 1"
                />
                <MarqueeRow
                  items={rows[1]}
                  direction="right"
                  speed={Math.max(10, baseSpeed - 4)}
                  scrollParallax={config.scrollParallaxEnabled ? 0.32 : 0}
                  onSelect={(item) => openLightboxForItem(item, filteredPortfolio)}
                  ariaLabel="Recent work row 2"
                />
                <MarqueeRow
                  items={rows[2]}
                  direction="left"
                  speed={baseSpeed + 4}
                  scrollParallax={config.scrollParallaxEnabled ? 0.24 : 0}
                  onSelect={(item) => openLightboxForItem(item, filteredPortfolio)}
                  ariaLabel="Recent work row 3"
                />
              </div>
            )}
          </section>

          {/* 4. Bold 3-Column Statistics Strip */}
          {config.showStats && (
            <section className="border-t border-neutral-200/75 py-16 sm:py-20">
              <div className="mx-auto max-w-5xl px-5 sm:px-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
                  {config.stats.map((stat, idx) => (
                    <div
                      key={`${stat.value}-${idx}`}
                      data-reveal
                      style={{ transitionDelay: `${idx * 90}ms` }}
                      className="flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-white/95 p-7 sm:p-8"
                    >
                      <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-neutral-950 sm:text-[46px]">
                        {stat.value}
                      </p>
                      <p className="mt-4 text-sm text-neutral-500">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 5. What I Offer — Services */}
          {config.showServices && (
            <section id="services" className="scroll-mt-16 border-t border-neutral-200/75 py-20 sm:py-24">
              <div className="mx-auto max-w-5xl px-5 sm:px-8">
                <div className="mx-auto max-w-xl text-center" data-reveal>
                  {config.servicesEyebrow && (
                    <p className="text-xs font-medium text-neutral-500">{config.servicesEyebrow}</p>
                  )}
                  <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[32px]">
                    {config.servicesHeading}
                  </h2>
                  {config.servicesSubtitle && (
                    <p className="mt-2 text-sm leading-relaxed text-neutral-500 sm:text-[15px]">
                      {config.servicesSubtitle}
                    </p>
                  )}
                </div>

                <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  {services.map((svc, idx) => (
                    <button
                      key={svc.id}
                      type="button"
                      data-reveal
                      style={{ transitionDelay: `${idx * 75}ms` }}
                      onClick={() => handleSelectServiceAndScroll(svc)}
                      className="group flex h-full flex-col items-start justify-between rounded-2xl border border-neutral-200/90 bg-white/95 p-7 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-neutral-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                    >
                      <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50">
                          {renderServiceIcon(svc.icon)}
                        </div>
                        <h3 className="mt-5 text-lg font-semibold tracking-tight text-neutral-950">
                          {svc.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                          {svc.description}
                        </p>
                      </div>
                      <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900">
                        {config.serviceCtaLabel || 'Select service'}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 6. FAQ — Sticky Split Layout */}
          {config.showFaq && (
            <section id="faq" className="scroll-mt-16 border-t border-neutral-200/75 py-20 sm:py-24">
              <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-14">
                <div className="lg:sticky lg:top-28" data-reveal>
                  {config.faqEyebrow && (
                    <p className="text-xs font-medium text-neutral-500">{config.faqEyebrow}</p>
                  )}
                  <h2 className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[32px]">
                    {config.faqHeading}
                  </h2>
                  {config.faqSubtitle && (
                    <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-neutral-500">
                      {config.faqSubtitle}
                    </p>
                  )}
                </div>

                <div className="space-y-3" data-reveal>
                  {faqs.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div
                        key={faq.id}
                        className="overflow-hidden rounded-2xl border border-neutral-200/90 bg-white/95 transition-colors hover:border-neutral-300"
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                          className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900"
                        >
                          <span className="text-sm font-medium text-neutral-950 sm:text-[15px]">
                            {faq.question}
                          </span>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-700">
                            {isOpen ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                        <div className={`accordion-panel ${isOpen ? 'is-open' : ''}`}>
                          <div className="overflow-hidden">
                            <p className="px-6 pb-5 text-sm leading-relaxed text-neutral-500">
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

          {/* 7. Let's Work Together — Closing Order Section */}
          {config.showOrder && (
            <section id="order" className="scroll-mt-16 border-t border-neutral-200/75 py-24 sm:py-28">
              <div className="mx-auto max-w-xl px-5 sm:px-8">
                <div className="text-center" data-reveal>
                  {config.orderEyebrow && (
                    <p className="text-xs font-medium text-neutral-500">{config.orderEyebrow}</p>
                  )}
                  <h2 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-neutral-950 sm:text-[40px]">
                    {config.orderHeading}
                  </h2>
                  {config.orderSubtitle && (
                    <p className="mt-3 text-sm leading-relaxed text-neutral-500 sm:text-[15px]">
                      {config.orderSubtitle}
                    </p>
                  )}
                </div>

                <form
                  onSubmit={handleOrderSubmit}
                  className="mt-10 space-y-5 rounded-2xl border border-neutral-200/90 bg-white/95 p-6 sm:p-8"
                  data-reveal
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
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={config.orderNamePlaceholder || 'Your name'}
                      className="mt-1.5 h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-950/10"
                    />
                  </div>

                  <div>
                    <label htmlFor="order-contact" className="block text-xs font-medium text-neutral-700">
                      {config.orderContactLabel || 'Instagram ID / WhatsApp Number'}
                    </label>
                    <input
                      id="order-contact"
                      type="text"
                      required
                      maxLength={100}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={config.orderContactPlaceholder || '@username or +91 ...'}
                      className="mt-1.5 h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-950/10"
                    />
                  </div>

                  <div>
                    <label htmlFor="order-service" className="block text-xs font-medium text-neutral-700">
                      {config.orderServiceLabel || 'Service'}
                    </label>
                    <select
                      id="order-service"
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 px-3.5 text-sm text-neutral-950 focus:border-neutral-950 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-950/10"
                    >
                      {services.length > 0 ? (
                        services.map((svc) => (
                          <option key={svc.id} value={svc.service_option || svc.title}>
                            {svc.title}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="Gaming Thumbnails">Gaming Thumbnails</option>
                          <option value="3D Thumbnails">3D Thumbnails</option>
                          <option value="Thumbnail Redesign">Thumbnail Redesign</option>
                          <option value="Bulk / Monthly Pack">Bulk / Monthly Pack</option>
                        </>
                      )}
                    </select>
                  </div>

                  {submitError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-neutral-300 bg-neutral-100 px-3.5 py-2.5 text-xs font-medium text-neutral-900"
                    >
                      {submitError}
                    </p>
                  )}

                  {orderConfirmation && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 rounded-lg border border-neutral-900 bg-neutral-950 px-3.5 py-3 text-xs text-white"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                      <div>
                        <p className="font-semibold">Order received — {orderConfirmation.orderCode}</p>
                        <p className="mt-0.5 text-neutral-300">
                          Your request for {orderConfirmation.service} has been saved. I will get in touch soon.
                        </p>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-neutral-950 px-6 text-sm font-medium text-white transition-all hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? 'Sending order...' : config.orderButtonText}
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* 8. Minimal Footer with Back to Top */}
          <footer className="border-t border-neutral-200/80 py-10">
            <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
              <div>
                <p className="text-sm font-semibold tracking-tight text-neutral-950">
                  {config.brandName}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {config.designerName} · {config.footerTagline}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs text-neutral-600">
                {navLinks.map((link) => (
                  <a key={link.href} href={link.href} className="hover:text-neutral-950">
                    {link.label}
                  </a>
                ))}
                {config.instagramUrl && (
                  <a
                    href={config.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-neutral-900 hover:underline"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    {config.instagramHandle}
                  </a>
                )}
                <button
                  type="button"
                  onClick={scrollToTop}
                  className="inline-flex items-center gap-1.5 font-medium text-neutral-900 hover:underline"
                >
                  {config.footerBackToTopLabel || 'Back to top'}
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="mx-auto mt-6 max-w-6xl border-t border-neutral-200/60 px-5 pt-5 text-xs text-neutral-400 sm:px-8">
              © {new Date().getFullYear()} {config.brandName}. {config.footerCopyright || 'All rights reserved.'}
            </div>
          </footer>
        </div>
      </main>

      <Lightbox
        items={lightboxState?.items || filteredPortfolio}
        activeIndex={lightboxState ? lightboxState.index : null}
        onClose={() => setLightboxState(null)}
        onNavigate={(next) =>
          setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
        }
      />
    </div>
  );
}
