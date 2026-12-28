import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { PortfolioItem } from '../types';

interface MarqueeRowProps {
  items: PortfolioItem[];
  direction?: 'left' | 'right';
  speed?: number; // px per second
  scrollParallax?: number; // horizontal px shift per px of vertical page scroll
  compact?: boolean;
  onSelect?: (item: PortfolioItem) => void;
  ariaLabel?: string;
}

export default function MarqueeRow({
  items,
  direction = 'left',
  speed = 42,
  scrollParallax = 0.24,
  compact = false,
  onSelect,
  ariaLabel = 'Portfolio showcase row',
}: MarqueeRowProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstSetRef = useRef<HTMLDivElement | null>(null);

  const offsetRef = useRef(0);
  const setWidthRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isHoveredRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const dragAxisRef = useRef<'undecided' | 'x' | 'y'>('undecided');
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const smoothScrollDeltaRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const suppressClickRef = useRef(false);
  const reducedMotionRef = useRef(false);

  const [isDragging, setIsDragging] = useState(false);
  const [repeatCount, setRepeatCount] = useState(3);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Build base list so even 1-2 items stay visually balanced per cycle
  const cycleItems = useMemo(() => {
    if (items.length === 0) return [];
    const minCycle = compact ? 6 : 5;
    if (items.length >= minCycle) return items;
    const multiplier = Math.ceil(minCycle / items.length);
    const expanded: PortfolioItem[] = [];
    for (let i = 0; i < multiplier; i++) {
      expanded.push(...items);
    }
    return expanded;
  }, [items, compact]);

  // Measure single cycle width and adapt repeat count to always cover wide viewports cleanly
  useEffect(() => {
    const measure = () => {
      const firstSet = firstSetRef.current;
      const container = containerRef.current;
      if (!firstSet || !container) return;
      const w = firstSet.getBoundingClientRect().width;
      const cw = container.getBoundingClientRect().width || window.innerWidth;
      if (w > 0) {
        setWidthRef.current = w;
        const needed = Math.max(3, Math.ceil(cw / w) + 2);
        setRepeatCount((prev) => (prev !== needed ? needed : prev));
        offsetRef.current = ((offsetRef.current % w) - w) % w;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    if (firstSetRef.current) ro.observe(firstSetRef.current);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [cycleItems]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Track vertical scroll momentum for buttery Framer-style horizontal row gliding
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      const dy = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;
      if (!reducedMotionRef.current && scrollParallax > 0) {
        smoothScrollDeltaRef.current += dy * scrollParallax;
        // Clamp extreme jump deltas (e.g. anchor jumps)
        smoothScrollDeltaRef.current = Math.max(-260, Math.min(260, smoothScrollDeltaRef.current));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [scrollParallax]);

  // Continuous seamless requestAnimationFrame loop + damped scroll parallax glide
  useEffect(() => {
    if (cycleItems.length === 0) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const setWidth = setWidthRef.current;
      if (setWidth > 0 && trackRef.current) {
        if (!isDraggingRef.current && !reducedMotionRef.current) {
          if (!isHoveredRef.current) {
            const isNarrow = window.innerWidth < 768;
            const activeSpeed = isNarrow ? speed * 0.78 : speed;
            const delta = direction === 'left' ? -activeSpeed * dt : activeSpeed * dt;
            offsetRef.current += delta;
          }

          // Smoothly consume damped vertical scroll-linked horizontal shift
          const scrollBoost = smoothScrollDeltaRef.current;
          if (Math.abs(scrollBoost) > 0.05) {
            const stepShift = scrollBoost * Math.min(1, dt * 8.5);
            offsetRef.current += direction === 'left' ? -stepShift : stepShift;
            smoothScrollDeltaRef.current -= stepShift;
          } else {
            smoothScrollDeltaRef.current = 0;
          }
        }

        // Seamless infinite wrap within [-setWidth, 0)
        while (offsetRef.current <= -setWidth) offsetRef.current += setWidth;
        while (offsetRef.current > 0) offsetRef.current -= setWidth;

        trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [cycleItems.length, direction, speed]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    dragDistanceRef.current = 0;
    dragAxisRef.current = 'undecided';
    suppressClickRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const dxTotal = e.clientX - startXRef.current;
    const dyTotal = e.clientY - startYRef.current;

    if (dragAxisRef.current === 'undecided') {
      if (Math.abs(dxTotal) < 6 && Math.abs(dyTotal) < 6) return;
      if (Math.abs(dxTotal) >= Math.abs(dyTotal)) {
        dragAxisRef.current = 'x';
        isDraggingRef.current = true;
        suppressClickRef.current = true;
        setIsDragging(true);
        lastXRef.current = e.clientX;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture issues on older touch engines
        }
      } else {
        // Vertical scroll intent: release control so the page scrolls naturally
        dragAxisRef.current = 'y';
        pointerIdRef.current = null;
        return;
      }
    }

    if (dragAxisRef.current !== 'x') return;

    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    dragDistanceRef.current += Math.abs(dx);
    if (dragDistanceRef.current > 6) {
      suppressClickRef.current = true;
    }

    const setWidth = setWidthRef.current;
    offsetRef.current += dx;
    if (setWidth > 0) {
      while (offsetRef.current <= -setWidth) offsetRef.current += setWidth;
      while (offsetRef.current > 0) offsetRef.current -= setWidth;
    }
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current === e.pointerId) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Safe cleanup
      }
      pointerIdRef.current = null;
    }
    isDraggingRef.current = false;
    dragAxisRef.current = 'undecided';
    setIsDragging(false);

    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
  };

  const handleCardClick = (item: PortfolioItem) => {
    if (suppressClickRef.current || !onSelect) return;
    onSelect(item);
  };

  if (cycleItems.length === 0) return null;

  const cardWidthClass = compact
    ? 'w-[190px] sm:w-[220px] md:w-[248px]'
    : 'w-[260px] sm:w-[310px] md:w-[348px] lg:w-[380px]';

  const copies = Array.from({ length: repeatCount }, (_, i) => i);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`marquee-edge-mask relative w-full overflow-hidden select-none touch-pan-y ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      <div
        ref={trackRef}
        className="flex items-stretch will-change-transform"
        style={{ transform: 'translate3d(0, 0, 0)' }}
      >
        {copies.map((copyIdx) => (
          <div
            key={copyIdx}
            ref={copyIdx === 0 ? firstSetRef : undefined}
            aria-hidden={copyIdx > 0}
            className={`flex shrink-0 items-stretch ${
              compact ? 'gap-3 pr-3 sm:gap-4 sm:pr-4' : 'gap-4 pr-4 sm:gap-5 sm:pr-5'
            }`}
          >
            {cycleItems.map((item, idx) => {
              const imgKey = `${item.id}:${item.image_url}`;
              const broken = Boolean(failedImages[imgKey]);
              return (
                <button
                  key={`${copyIdx}-${item.id}-${idx}`}
                  type="button"
                  tabIndex={copyIdx === 0 && onSelect ? 0 : -1}
                  onClick={() => handleCardClick(item)}
                  className={`group relative ${cardWidthClass} aspect-video shrink-0 overflow-hidden rounded-xl border border-neutral-200/90 bg-neutral-100 text-left transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 ${
                    onSelect ? 'hover:-translate-y-0.5' : ''
                  }`}
                >
                  {broken ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-neutral-100 px-4 text-center text-neutral-500">
                      <ImageIcon className="h-5 w-5 text-neutral-400" strokeWidth={1.5} />
                      <span className="truncate text-xs font-medium text-neutral-600 max-w-full">
                        {item.title || 'DK GFX Work'}
                      </span>
                    </div>
                  ) : (
                    <img
                      src={item.image_url}
                      alt={item.title || 'DK GFX thumbnail design'}
                      loading={compact ? 'eager' : 'lazy'}
                      decoding="async"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [imgKey]: true,
                        }))
                      }
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                    />
                  )}

                  {!compact && item.title && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3.5 pb-3 pt-8 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                      <span className="truncate text-xs font-medium text-white">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-white/80">
                        {item.category}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
