'use client';

import * as React from 'react';
import Link from 'next/link';
import { Product } from '@/features/catalog/components/product-card-view';
import { useCart } from '@/features/checkout/context/cart-context';

interface NewArrivals3DOrbitProps {
  products: Product[];
  isLoading?: boolean;
  title?: string;
  subtitle?: string;
  viewAllHref?: string;
}

interface RingSlot {
  slotIndex: number;
  productIndex: number;
  product: Product;
}

export function NewArrivals3DOrbit({
  products = [],
  isLoading = false,
  title = 'New Arrivals',
  subtitle = 'Explore our latest curated arrivals in an interactive 3D gallery',
  viewAllHref = '/search',
}: NewArrivals3DOrbitProps) {
  const { addToCart } = useCart();

  const [viewportWidth, setViewportWidth] = React.useState(1280);
  const [isReducedMotion, setIsReducedMotion] = React.useState(false);
  const [isInViewport, setIsInViewport] = React.useState(true);
  const [isPageVisible, setIsPageVisible] = React.useState(true);
  const [activeProductIndex, setActiveProductIndex] = React.useState(0);
  const [hoveredSlot, setHoveredSlot] = React.useState<number | null>(null);
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);
  const [addedFeedback, setAddedFeedback] = React.useState(false);

  const sectionRef = React.useRef<HTMLElement | null>(null);
  const slotRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  // Physics & animation refs (mutated inside rAF for zero-re-render 60fps motion)
  const angleRef = React.useRef(0);
  const speedRef = React.useRef(0.0028);
  const velocityRef = React.useRef(0);
  const mouseXNormRef = React.useRef(0);
  const mouseYNormRef = React.useRef(0);
  const tiltRef = React.useRef(0);
  const hoveredSlotRef = React.useRef<number | null>(null);
  const isPointerOverSectionRef = React.useRef(false);
  const isDraggingRef = React.useRef(false);
  const dragStartXRef = React.useRef(0);
  const dragLastXRef = React.useRef(0);
  const dragTravelRef = React.useRef(0);
  const frontProductIdxRef = React.useRef(0);

  const totalProducts = products.length;

  // Responsive geometry: 75vw desktop (capped 1380px), 85vw tablet, 92vw mobile
  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;

  const slotCount = isMobile ? 16 : isTablet ? 48 : 66;
  const ringWidth = isMobile
    ? viewportWidth * 0.92
    : isTablet
      ? viewportWidth * 0.85
      : Math.min(viewportWidth * 0.75, 1380);

  const rx = ringWidth / 2;
  const ry = rx * (isMobile ? 0.36 : isTablet ? 0.31 : 0.3);
  const rz = rx * (isMobile ? 0.42 : 0.48);

  const cardW = isMobile ? 30 : isTablet ? 34 : 38;
  const cardH = isMobile ? 74 : isTablet ? 84 : 94;
  const stageHeight = isMobile ? 450 : isTablet ? 520 : 570;

  // Build dense ring slots by cycling real BuyBabu products
  const ringSlots: RingSlot[] = React.useMemo(() => {
    if (totalProducts === 0) return [];
    const slots: RingSlot[] = [];
    for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
      const productIndex = slotIndex % totalProducts;
      const product = products[productIndex];
      if (product) {
        slots.push({ slotIndex, productIndex, product });
      }
    }
    return slots;
  }, [products, totalProducts, slotCount]);

  // 1. Viewport & Reduced Motion Detection
  React.useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(mediaQuery.matches);
    const mqListener = (e: MediaQueryListEvent) => setIsReducedMotion(e.matches);
    mediaQuery.addEventListener('change', mqListener);

    const updateWidth = () => {
      setViewportWidth(window.innerWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setIsInViewport(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    const handleVisibilityChange = () => {
      setIsPageVisible(!document.hidden);
    };
    setIsPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mediaQuery.removeEventListener('change', mqListener);
      window.removeEventListener('resize', updateWidth);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      observer.disconnect();
    };
  }, []);

  // 2. ESC key & body scroll lock for Lightbox Modal
  React.useEffect(() => {
    if (lightboxIndex === null) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight' && totalProducts > 0) {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % totalProducts));
      } else if (e.key === 'ArrowLeft' && totalProducts > 0) {
        setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + totalProducts) % totalProducts));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, totalProducts]);

  // 3. Single 60fps requestAnimationFrame Physics & Transform Loop
  React.useEffect(() => {
    if (totalProducts === 0 || !isInViewport || !isPageVisible) return undefined;

    let rafId = 0;
    const angleStep = (Math.PI * 2) / slotCount;

    const renderFrame = () => {
      const isHoveringSlice = hoveredSlotRef.current !== null;
      const isModalOpen = lightboxIndex !== null;

      // Target rotational speed: ambient idle, mouse-modulated, or paused on slice hover/modal
      let targetSpeed = 0;
      if (!isReducedMotion && !isDraggingRef.current && !isHoveringSlice && !isModalOpen) {
        if (isPointerOverSectionRef.current && !isMobile) {
          targetSpeed = 0.0014 + mouseXNormRef.current * 0.0055;
        } else {
          targetSpeed = 0.0026;
        }
      }

      // Damped lerp for speed, vertical tilt, and inertial drag velocity
      speedRef.current += (targetSpeed - speedRef.current) * 0.08;
      const targetTilt = isPointerOverSectionRef.current && !isMobile ? mouseYNormRef.current : 0;
      tiltRef.current += (targetTilt - tiltRef.current) * 0.08;

      if (!isDraggingRef.current) {
        angleRef.current += speedRef.current + velocityRef.current;
        velocityRef.current *= 0.93;
        if (Math.abs(velocityRef.current) < 0.00005) velocityRef.current = 0;
      }

      const effectiveRy = ry * (1 + tiltRef.current * 0.22);
      let bestCos = -2;
      let bestProductIdx = frontProductIdxRef.current;

      for (let i = 0; i < slotCount; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;

        const theta = angleRef.current + i * angleStep;
        const sinVal = Math.sin(theta);
        const cosVal = Math.cos(theta); // +1 = dead-center front, -1 = dead-center back

        if (cosVal > bestCos) {
          bestCos = cosVal;
          bestProductIdx = i % totalProducts;
        }

        const x = sinVal * rx;
        const y = cosVal * effectiveRy;
        const z = cosVal * rz;

        const isHovered = hoveredSlotRef.current === i;
        const isFront = cosVal >= 0;

        // Depth scale & opacity: front sharp (1.0 - 1.12), back recessed (0.68 - 0.78, opacity 0.42 - 0.60)
        const depthT = (cosVal + 1) / 2; // 0 (back) -> 1 (front)
        const baseScale = isFront ? 0.96 + cosVal * 0.14 : 0.68 + depthT * 0.2;
        const scale = isHovered ? Math.max(baseScale, 1.05) * 1.22 : baseScale;
        const opacity = isHovered ? 1 : isFront ? 0.92 + cosVal * 0.08 : 0.42 + depthT * 0.36;
        const rotateY = -sinVal * 26;
        const hoverLift = isHovered ? -14 : 0;

        // Back arc: 10..44 | Center Preview: 50 | Front arc: 56..96 | Hovered: 120
        const zIndex = isHovered
          ? 120
          : isFront
            ? Math.round(56 + cosVal * 40)
            : Math.round(27 + cosVal * 17);

        el.style.transform = `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${(y + hoverLift).toFixed(2)}px), ${z.toFixed(2)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
        el.style.filter = isHovered || isFront ? 'none' : 'brightness(0.92) contrast(0.95)';
      }

      // Update default Center Preview product only when front-most product changes and no slice is hovered
      if (bestProductIdx !== frontProductIdxRef.current) {
        frontProductIdxRef.current = bestProductIdx;
        if (hoveredSlotRef.current === null) {
          setActiveProductIndex(bestProductIdx);
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [totalProducts, slotCount, rx, ry, rz, isInViewport, isPageVisible, isReducedMotion, isMobile, lightboxIndex]);

  // 4. Pointer / Drag Handlers (Desktop + Touch)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drags starting inside interactive buttons if needed, but allow grabbing anywhere on stage
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragLastXRef.current = e.clientX;
    dragTravelRef.current = 0;
    velocityRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (sectionRef.current) {
      const rect = sectionRef.current.getBoundingClientRect();
      mouseXNormRef.current = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseYNormRef.current = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }

    if (isDraggingRef.current) {
      const dx = e.clientX - dragLastXRef.current;
      dragTravelRef.current += Math.abs(dx);
      dragLastXRef.current = e.clientX;
      const deltaAngle = dx * (isMobile ? 0.007 : 0.0045);
      angleRef.current += deltaAngle;
      velocityRef.current = deltaAngle * 0.85;
    }
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleSliceClick = (productIdx: number, slotIdx: number) => {
    if (dragTravelRef.current >= 6) return; // Ignore click if user dragged
    if (isMobile && hoveredSlotRef.current !== slotIdx) {
      hoveredSlotRef.current = slotIdx;
      setHoveredSlot(slotIdx);
      setActiveProductIndex(productIdx);
      return;
    }
    setLightboxIndex(productIdx);
  };

  const activeProduct: Product | undefined = products[activeProductIndex] || products[0];
  const lightboxProduct: Product | undefined =
    lightboxIndex !== null ? products[lightboxIndex] : undefined;

  const handleLightboxAddToCart = (product: Product) => {
    addToCart({
      id: product.id,
      name: product.name,
      price: Number(product.price || 0),
      image: product.image,
      brand: product.brand || product.storeName,
      stockCount: product.stock,
      quantity: 1,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  return (
    <section
      ref={sectionRef}
      role="region"
      aria-label="New Arrivals 3D Elliptical Gallery"
      onPointerEnter={() => {
        isPointerOverSectionRef.current = true;
      }}
      onPointerLeave={() => {
        isPointerOverSectionRef.current = false;
        isDraggingRef.current = false;
        hoveredSlotRef.current = null;
        setHoveredSlot(null);
        mouseXNormRef.current = 0;
        mouseYNormRef.current = 0;
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative w-full min-h-[580px] md:min-h-[660px] lg:min-h-[700px] py-10 md:py-14 bg-gradient-to-b from-orange-500 via-[#FF6B00] to-orange-500 overflow-hidden select-none touch-pan-y"
    >
      {/* Warm Radial Highlight Behind Center Preview */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 58%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 36%, transparent 70%)',
        }}
      />

      {/* Centered High-Contrast White Header */}
      <div className="relative z-20 container mx-auto px-4 text-center mb-4 md:mb-6">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 md:bg-white/15 md:backdrop-blur-sm border border-white/25 text-white text-[10px] md:text-xs font-bold uppercase tracking-widest mb-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          Curated Gallery
        </span>
        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white drop-shadow-sm">
          {title === 'New Arrivals Orbit' ? 'New Arrivals' : title}
        </h2>
        <p className="text-xs md:text-sm text-white/90 mt-1.5 max-w-xl mx-auto">
          {subtitle}
        </p>
        <div className="mt-2.5">
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-1 text-xs md:text-sm font-semibold text-white/95 hover:text-white underline underline-offset-4 transition-opacity"
          >
            View All →
          </Link>
        </div>
      </div>

      {/* Interactive 3/4-Width 3D Elliptical Stage */}
      {isLoading && totalProducts === 0 ? (
        <div
          className="relative w-full flex items-center justify-center animate-pulse"
          style={{ height: `${stageHeight}px` }}
        >
          <div className="w-[240px] h-[290px] rounded-md bg-white/90 shadow-2xl" />
        </div>
      ) : totalProducts === 0 ? (
        <div className="relative z-10 py-16 text-center text-sm text-white bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20 max-w-md mx-auto">
          No new arrivals available at the moment.
        </div>
      ) : (
        <div
          onPointerDown={handlePointerDown}
          className="relative w-full mx-auto flex items-center justify-center cursor-grab active:cursor-grabbing"
          style={{
            height: `${stageHeight}px`,
            perspective: isMobile ? '900px' : '1500px',
            perspectiveOrigin: '50% 50%',
          }}
        >
          {/* Subtle Architectural Oval Guide Ring */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-white/20 pointer-events-none"
            style={{
              width: `${rx * 2}px`,
              height: `${ry * 2}px`,
              zIndex: 5,
            }}
          />

          {/* Center Preview Stage (Dead-Center Inside the Oval Hollow) */}
          {activeProduct && (
            <div
              onClick={() => {
                if (dragTravelRef.current < 6) {
                  setLightboxIndex(activeProductIndex);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setLightboxIndex(activeProductIndex);
                }
              }}
              aria-label={`Preview ${activeProduct.name}`}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[56%] cursor-pointer group"
              style={{ zIndex: 105 }}
            >
              <div className="relative bg-white shadow-2xl rounded-md p-2.5 w-[210px] sm:w-[235px] md:w-[265px] transition-all duration-200 group-hover:scale-[1.02]">
                {/* Corner Accent Dot */}
                <span
                  className="absolute top-2 right-2 z-10 w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-white shadow-sm"
                  aria-hidden="true"
                />

                {/* Product Image */}
                <div className="relative w-full h-[170px] sm:h-[190px] md:h-[215px] bg-neutral-50 rounded overflow-hidden flex items-center justify-center">
                  <img
                    key={activeProduct.id}
                    src={activeProduct.image}
                    alt={activeProduct.name}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    className="w-full h-full object-contain p-1.5 transition-opacity duration-200"
                  />
                </div>

                {/* Product Details */}
                <div className="pt-2.5 px-1 pb-0.5 text-left">
                  <p className="text-[10px] uppercase tracking-wider font-semibold text-neutral-500 truncate">
                    {activeProduct.storeName || activeProduct.category || 'BuyBabu Featured'}
                  </p>
                  <h3 className="text-xs md:text-sm font-bold text-neutral-900 line-clamp-2 leading-snug mt-0.5 min-h-[2.25em]">
                    {activeProduct.name}
                  </h3>
                  <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-neutral-100">
                    <span className="text-sm md:text-base font-extrabold text-orange-600">
                      PKR {Number(activeProduct.price || 0).toLocaleString()}
                    </span>
                    <span className="text-[10px] font-bold tracking-wider text-neutral-700 group-hover:text-orange-600 transition-colors">
                      CLICK TO VIEW →
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Dense Architectural 3D Ring Slices */}
          {ringSlots.map(({ slotIndex, productIndex, product }) => {
            const isHovered = hoveredSlot === slotIndex;
            return (
              <button
                key={`slot-${slotIndex}`}
                ref={(el) => {
                  slotRefs.current[slotIndex] = el;
                }}
                type="button"
                aria-label={product.name}
                title={product.name}
                onPointerEnter={() => {
                  hoveredSlotRef.current = slotIndex;
                  setHoveredSlot(slotIndex);
                  setActiveProductIndex(productIndex);
                }}
                onPointerLeave={() => {
                  if (hoveredSlotRef.current === slotIndex) {
                    hoveredSlotRef.current = null;
                    setHoveredSlot(null);
                  }
                }}
                onClick={() => handleSliceClick(productIndex, slotIndex)}
                className={`absolute top-1/2 left-1/2 rounded-[2px] overflow-hidden bg-white focus:outline-none ${
                  isHovered
                    ? 'ring-2 ring-white shadow-2xl'
                    : 'shadow-[0_8px_20px_rgba(0,0,0,0.22)]'
                }`}
                style={{
                  width: `${cardW}px`,
                  height: `${cardH}px`,
                  willChange: 'transform, opacity',
                }}
              >
                <img
                  src={product.image}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Subtle Interaction Hint */}
      {totalProducts > 0 && (
        <p className="relative z-20 text-center text-[11px] font-medium text-white/80 mt-1 px-4">
          {isMobile
            ? 'Swipe to spin • Tap a slice to preview • Tap center card for quick view'
            : 'Move mouse or drag to spin • Hover any slice to preview • Click to inspect'}
        </p>
      )}

      {/* Product Quick-View Lightbox Modal */}
      {lightboxProduct && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxProduct.name}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close quick view"
              className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/10 hover:bg-black/20 text-neutral-800 flex items-center justify-center transition-colors"
            >
              ✕
            </button>

            {/* Prev / Next Lightbox Controls */}
            {totalProducts > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex - 1 + totalProducts) % totalProducts)
                  }
                  aria-label="Previous new arrival"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-neutral-900 shadow-md flex items-center justify-center transition-transform active:scale-95"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % totalProducts)}
                  aria-label="Next new arrival"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-neutral-900 shadow-md flex items-center justify-center transition-transform active:scale-95"
                >
                  ›
                </button>
              </>
            )}

            {/* High-Res Image */}
            <div className="bg-neutral-50 flex items-center justify-center p-6 min-h-[260px] md:min-h-[340px]">
              <img
                src={lightboxProduct.image}
                alt={lightboxProduct.name}
                className="max-h-[280px] w-full object-contain"
              />
            </div>

            {/* Product Info & Actions */}
            <div className="p-6 pr-12 flex flex-col justify-between text-neutral-900">
              <div>
                <span className="text-[11px] uppercase tracking-wider font-bold text-orange-600">
                  {lightboxProduct.storeName || lightboxProduct.category || 'New Arrival'}
                </span>
                <h3 className="text-lg md:text-xl font-extrabold mt-1 leading-snug">
                  {lightboxProduct.name}
                </h3>

                <div className="flex items-baseline gap-2.5 mt-3">
                  <span className="text-2xl font-black text-orange-600">
                    PKR {Number(lightboxProduct.price || 0).toLocaleString()}
                  </span>
                  {lightboxProduct.oldPrice && (
                    <span className="text-sm text-neutral-400 line-through">
                      PKR {Number(lightboxProduct.oldPrice).toLocaleString()}
                    </span>
                  )}
                </div>

                {lightboxProduct.description && (
                  <p className="text-xs text-neutral-600 mt-3 line-clamp-3 leading-relaxed">
                    {lightboxProduct.description}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  href={`/product/${lightboxProduct.id}`}
                  onClick={() => setLightboxIndex(null)}
                  className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold transition-colors shadow-sm"
                >
                  View Full Product →
                </Link>
                <button
                  type="button"
                  onClick={() => handleLightboxAddToCart(lightboxProduct)}
                  className="inline-flex items-center justify-center w-full py-2.5 px-4 rounded-lg border border-neutral-300 hover:border-orange-500 hover:text-orange-600 text-neutral-800 text-sm font-semibold transition-colors"
                >
                  {addedFeedback ? '✓ Added to Cart' : 'Add to Cart'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
