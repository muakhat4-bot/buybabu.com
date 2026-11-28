'use client';

import * as React from 'react';
import Link from 'next/link';
import { Product } from '@/features/catalog/components/product-card-view';

interface NewArrivals3DOrbitProps {
  products: Product[];
  isLoading?: boolean;
  title?: string;
  subtitle?: string;
  viewAllHref?: string;
}

export function NewArrivals3DOrbit({
  products = [],
  isLoading = false,
  title = 'New Arrivals Orbit',
  subtitle = 'Discover our latest department arrivals in an interactive 3D orbit',
  viewAllHref = '/search'
}: NewArrivals3DOrbitProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);
  const [isPaused, setIsPaused] = React.useState(false);
  const [containerWidth, setContainerWidth] = React.useState(1200);
  const [isReducedMotion, setIsReducedMotion] = React.useState(false);
  const [isInViewport, setIsInViewport] = React.useState(true);
  const [mouseOffset, setMouseOffset] = React.useState({ x: 0, y: 0 });
  const [orbitAngle, setOrbitAngle] = React.useState(0);

  // Touch gesture state for mobile swiping
  const touchStartXRef = React.useRef<number | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);
  const isTouchSwipingRef = React.useRef(false);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const resumeTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const total = products.length;

  // 1. Viewport & Dimensions Detection
  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(mediaQuery.matches);
    const listener = (e: MediaQueryListEvent) => setIsReducedMotion(e.matches);
    mediaQuery.addEventListener('change', listener);

    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      } else {
        setContainerWidth(window.innerWidth);
      }
    };

    updateWidth();
    window.addEventListener('resize', updateWidth);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setIsInViewport(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      mediaQuery.removeEventListener('change', listener);
      window.removeEventListener('resize', updateWidth);
      observer.disconnect();
    };
  }, []);

  // 2. Continuous Subtle Idle Orbit Rotation
  React.useEffect(() => {
    if (isPaused || isReducedMotion || !isInViewport || total <= 1) return;

    // Slow, graceful ambient rotation (approx 45 seconds per revolution)
    const interval = setInterval(() => {
      setOrbitAngle((prev) => (prev + 0.0035) % (Math.PI * 2));
    }, 32);

    return () => clearInterval(interval);
  }, [isPaused, isReducedMotion, isInViewport, total]);

  // Pause and auto-resume helper
  const pauseAndScheduleResume = React.useCallback(() => {
    setIsPaused(true);
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      setIsPaused(false);
    }, 4500);
  }, []);

  // 3. Mouse Movement Parallax
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || containerWidth < 768) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 to +1
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1 to +1
    setMouseOffset({ x, y });
  };

  const handleMouseEnter = () => {
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    setMouseOffset({ x: 0, y: 0 });
    setHoveredIndex(null);
    pauseAndScheduleResume();
  };

  // 4. Touch Handlers for Mobile Orbit Swiping
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches[0]) {
      touchStartXRef.current = e.touches[0].clientX;
      touchStartYRef.current = e.touches[0].clientY;
      isTouchSwipingRef.current = false;
      setIsPaused(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null || !e.touches[0]) return;
    const dx = e.touches[0].clientX - touchStartXRef.current;
    const dy = e.touches[0].clientY - touchStartYRef.current;

    if (!isTouchSwipingRef.current) {
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
        isTouchSwipingRef.current = true;
      }
    }

    if (isTouchSwipingRef.current) {
      // Rotate the orbit based on swipe distance
      setOrbitAngle((prev) => prev - dx * 0.004);
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = () => {
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    isTouchSwipingRef.current = false;
    pauseAndScheduleResume();
  };

  // 5. Navigation Controls
  const handleNext = () => {
    setSelectedIndex((prev) => (prev + 1) % total);
    setHoveredIndex(null);
    pauseAndScheduleResume();
  };

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev - 1 + total) % total);
    setHoveredIndex(null);
    pauseAndScheduleResume();
  };

  // 6. Responsive Orbit Geometry Calculations
  const isMobile = containerWidth < 640;
  const isTablet = containerWidth >= 640 && containerWidth < 1024;

  const radiusX = isMobile ? 155 : isTablet ? 320 : 450;
  const radiusY = isMobile ? 65 : isTablet ? 110 : 145;
  const radiusZ = isMobile ? 120 : isTablet ? 220 : 300;

  const thumbWidth = isMobile ? 65 : isTablet ? 85 : 100;
  const thumbHeight = isMobile ? 55 : isTablet ? 72 : 85;

  const centerWidth = isMobile ? 220 : isTablet ? 275 : 320;
  const centerHeight = isMobile ? 275 : isTablet ? 330 : 375;
  const orbitStageHeight = centerHeight + (isMobile ? 110 : 150);

  // Active product to display in central preview
  const activeProduct: Product | undefined =
    hoveredIndex !== null ? products[hoveredIndex] : products[selectedIndex] || products[0];

  return (
    <section
      ref={containerRef}
      role="region"
      aria-label="3D New Arrivals Orbit Showcase"
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative w-full py-12 md:py-20 bg-gradient-to-b from-secondary/10 via-background to-secondary/15 overflow-hidden select-none"
    >
      {/* Background Decorative Depth Glows */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-primary/8 rounded-full blur-[140px] pointer-events-none -z-10" />
      <div className="absolute top-1/3 left-1/4 w-[350px] h-[250px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none -z-10" />

      <div className="container mx-auto px-4">
        {/* Section Header with Navigation Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8 md:mb-12">
          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-2">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              Interactive 3D Showcase
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground flex items-center justify-center sm:justify-start gap-2">
              <span>🆕</span> {title}
            </h2>
            <p className="text-xs md:text-sm text-muted-foreground mt-1 max-w-xl">
              {subtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Previous/Next Orbit Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrev}
                aria-label="Previous Product"
                className="w-10 h-10 rounded-full bg-card hover:bg-secondary/50 border border-border/80 hover:border-primary/50 text-foreground shadow-sm flex items-center justify-center group active:scale-95 transition-all"
              >
                <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={handleNext}
                aria-label="Next Product"
                className="w-10 h-10 rounded-full bg-card hover:bg-secondary/50 border border-border/80 hover:border-primary/50 text-foreground shadow-sm flex items-center justify-center group active:scale-95 transition-all"
              >
                <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <Link
              href={viewAllHref}
              className="hidden sm:inline-flex text-xs md:text-sm font-semibold text-primary hover:underline ml-2"
            >
              View All Products →
            </Link>
          </div>
        </div>

        {/* Orbit Stage */}
        {isLoading && products.length === 0 ? (
          /* Loading Skeleton Orbit */
          <div
            className="relative w-full mx-auto flex items-center justify-center animate-pulse"
            style={{ height: `${orbitStageHeight}px` }}
          >
            <div
              className="rounded-3xl border border-border/70 bg-card/60 shadow-xl"
              style={{ width: `${centerWidth}px`, height: `${centerHeight}px` }}
            />
          </div>
        ) : products.length === 0 ? (
          /* Empty State */
          <div className="py-16 text-center text-xs text-muted-foreground bg-card/40 rounded-2xl border border-border max-w-md mx-auto">
            No new arrivals available at the moment.
          </div>
        ) : (
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="relative w-full mx-auto flex items-center justify-center"
            style={{
              height: `${orbitStageHeight}px`,
              perspective: isMobile ? '800px' : '1400px',
              perspectiveOrigin: '50% 50%'
            }}
          >
            {/* Elliptical Track Guideline (Behind Center Card) */}
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-primary/20 border-dashed pointer-events-none -z-10"
              style={{
                width: `${radiusX * 2}px`,
                height: `${radiusY * 2.1}px`,
                transform: `translate(-50%, -50%) rotateX(${16 + mouseOffset.y * -4}deg) rotateY(${mouseOffset.x * 5}deg)`
              }}
            />

            {/* 3D Tilted Orbit Container */}
            <div
              className="relative w-full h-full flex items-center justify-center transition-transform duration-300 ease-out"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${16 + mouseOffset.y * -5}deg) rotateY(${mouseOffset.x * 6}deg)`
              }}
            >
              {/* ================================================================= */}
              {/* CENTRAL PRODUCT PREVIEW CARD (Center-stage Prominence)           */}
              {/* ================================================================= */}
              {activeProduct && (
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 pointer-events-auto"
                  style={{
                    width: `${centerWidth}px`,
                    height: `${centerHeight}px`,
                    zIndex: 50,
                    transform: 'translate(-50%, -50%) translateZ(0px)'
                  }}
                >
                  <div className="group relative w-full h-full rounded-3xl bg-card border-2 border-primary/40 hover:border-primary shadow-[0_20px_50px_-12px_rgba(234,88,12,0.22)] flex flex-col justify-between overflow-hidden transition-all duration-300">
                    {/* Top Image Preview Area */}
                    <div className="relative w-full h-[54%] overflow-hidden bg-muted">
                      <Link href={`/product/${activeProduct.id}`} className="block w-full h-full">
                        <img
                          src={activeProduct.image}
                          alt={activeProduct.name}
                          loading="eager"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </Link>

                      {/* Subtle Vignette at Image Bottom Edge */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                      {/* Badges */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="bg-primary text-primary-foreground text-[9px] md:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-md">
                          New Arrival
                        </span>
                        {activeProduct.discount !== undefined && activeProduct.discount > 0 && (
                          <span className="bg-destructive text-white text-[9px] md:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-md">
                            -{activeProduct.discount}%
                          </span>
                        )}
                      </div>

                      {activeProduct.storeName && (
                        <span className="absolute bottom-2 left-2.5 text-[9px] md:text-[10px] font-bold text-white/90 bg-black/60 backdrop-blur-sm px-2 py-0.5 rounded-md">
                          {activeProduct.storeName}
                        </span>
                      )}
                    </div>

                    {/* Bottom Details Area */}
                    <div className="p-3 md:p-4 flex flex-col justify-between flex-1 text-center bg-card border-t border-border/40">
                      <div>
                        {activeProduct.category && (
                          <span className="text-[9px] md:text-[10px] uppercase font-bold tracking-wider text-muted-foreground block mb-0.5">
                            {activeProduct.category}
                          </span>
                        )}
                        <h3 className="font-extrabold text-xs md:text-sm text-foreground line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                          <Link href={`/product/${activeProduct.id}`}>{activeProduct.name}</Link>
                        </h3>
                      </div>

                      <div className="mt-1 md:mt-2">
                        <div className="flex items-center justify-center gap-2 mb-2">
                          <span className="font-black text-xs md:text-base text-foreground">
                            PKR {Number(activeProduct.price || 0).toLocaleString()}
                          </span>
                          {activeProduct.oldPrice && (
                            <span className="text-[10px] md:text-xs text-muted-foreground line-through">
                              PKR {Number(activeProduct.oldPrice).toLocaleString()}
                            </span>
                          )}
                        </div>

                        {/* CTA Button */}
                        <Link
                          href={`/product/${activeProduct.id}`}
                          className="inline-flex items-center justify-center w-full py-1.5 md:py-2 px-3 rounded-xl bg-primary text-primary-foreground text-[11px] md:text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm active:scale-95"
                        >
                          View Product Details →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================================================================= */}
              {/* ORBIT THUMBNAIL CARDS (Distributed Around the 3D Elliptical Ring) */}
              {/* ================================================================= */}
              {products.map((p, idx) => {
                // Calculate angular position around the ellipse
                const angleStep = (2 * Math.PI) / Math.max(1, total);
                const itemAngle = orbitAngle + idx * angleStep;

                const sinVal = Math.sin(itemAngle);
                const cosVal = Math.cos(itemAngle);

                // Elliptical projection coordinates
                const x = sinVal * radiusX;
                const y = cosVal * radiusY;
                const z = cosVal * radiusZ;

                const isCurrentActive =
                  hoveredIndex !== null ? hoveredIndex === idx : selectedIndex === idx;

                // Scale: Larger at the front (cosVal = 1), smaller at the back (cosVal = -1)
                const baseScale = 0.76 + 0.3 * ((cosVal + 1) / 2);
                const scale = isCurrentActive ? baseScale + 0.14 : baseScale;

                // Dynamic z-index: front items (cosVal > 0) have zIndex > 50, back items have zIndex < 50
                // Active/hovered item jumps to topmost layer (95)
                const zIndex = isCurrentActive
                  ? 95
                  : Math.round(50 + cosVal * 35);

                // Natural opacity: Front is 1.0, back is 0.86 (stays sharp & recognizable)
                const opacity = 0.86 + 0.14 * ((cosVal + 1) / 2);

                // Rotate slightly toward the central preview
                const rotateY = -sinVal * 22;

                return (
                  <div
                    key={p.id || idx}
                    onMouseEnter={() => {
                      setHoveredIndex(idx);
                      setIsPaused(true);
                    }}
                    onMouseLeave={() => {
                      // Leaving thumbnail keeps the last hovered item active until another is hovered
                      pauseAndScheduleResume();
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedIndex(idx);
                      setHoveredIndex(null);
                      pauseAndScheduleResume();
                    }}
                    className={`absolute top-1/2 left-1/2 transition-transform duration-300 ease-out cursor-pointer ${
                      isCurrentActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
                    }`}
                    style={{
                      width: `${thumbWidth}px`,
                      height: `${thumbHeight}px`,
                      transform: `translate3d(calc(-50% + ${x}px), calc(-50% + ${y}px), ${z}px) rotateY(${rotateY}deg) scale(${scale})`,
                      zIndex,
                      opacity,
                      willChange: 'transform, opacity'
                    }}
                    title={p.name}
                  >
                    <div
                      className={`relative w-full h-full rounded-xl overflow-hidden bg-card border transition-all duration-300 ${
                        isCurrentActive
                          ? 'border-2 border-primary shadow-xl shadow-primary/25'
                          : 'border-border/80 shadow-md shadow-black/8 hover:border-primary/60 hover:shadow-lg'
                      }`}
                    >
                      <img
                        src={p.image}
                        alt={p.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        style={{
                          filter: isCurrentActive ? 'none' : 'brightness(0.97) contrast(1.02)'
                        }}
                      />

                      {/* Active Indicator Pulse */}
                      {isCurrentActive && (
                        <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-primary animate-ping" />
                      )}

                      {/* Small Bottom Price Tag */}
                      <div className="absolute bottom-0 inset-x-0 bg-black/65 backdrop-blur-[2px] py-0.5 text-[8px] md:text-[9px] font-bold text-white text-center line-clamp-1 px-1">
                        PKR {Number(p.price || 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile View All Link */}
        <div className="mt-4 text-center sm:hidden">
          <Link href={viewAllHref} className="text-xs font-semibold text-primary hover:underline">
            View All Products →
          </Link>
        </div>
      </div>
    </section>
  );
}
