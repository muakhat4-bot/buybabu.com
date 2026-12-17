'use client';

import * as React from 'react';
import Link from 'next/link';

export interface QuadItem {
  title: string;
  image: string;
}

export interface PromoCard {
  id: string;
  tag: string;
  title: string;
  href: string;
  ctaText: string;
  type: 'hero' | 'quad';
  heroImage?: string;
  heroAlt?: string;
  quadItems?: [QuadItem, QuadItem, QuadItem, QuadItem];
  badge?: string;
}

const PROMO_CARDS: PromoCard[] = [
  {
    id: 'card-1',
    type: 'hero',
    tag: 'Cyber Monday deals',
    title: 'Save up to 45%',
    href: '/search?category=smart-gadgets',
    ctaText: 'Shop electronics deals',
    heroImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Premium Wireless Headphones & Audio',
    badge: 'Save 45%',
  },
  {
    id: 'card-2',
    type: 'quad',
    tag: 'Low prices, every day',
    title: 'Spend less on home & kitchen',
    href: '/category/kitchen',
    ctaText: 'Explore kitchen essentials',
    quadItems: [
      {
        title: 'Baking dishes',
        image: 'https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Coffee makers',
        image: 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Dinnerware',
        image: 'https://images.unsplash.com/photo-1615865417491-9941019fbc00?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Stand mixers',
        image: 'https://images.unsplash.com/photo-1578643463396-0997cb5328c1?w=300&auto=format&fit=crop&q=80',
      },
    ],
  },
  {
    id: 'card-3',
    type: 'quad',
    tag: 'Stock up for the holidays',
    title: 'Great prices on hosting essentials',
    href: '/category/home',
    ctaText: 'Shop hosting essentials',
    quadItems: [
      {
        title: 'Serving bowls',
        image: 'https://images.unsplash.com/photo-1615865417491-9941019fbc00?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Holiday mugs',
        image: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Dutch ovens',
        image: 'https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Glassware',
        image: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=300&auto=format&fit=crop&q=80',
      },
    ],
  },
  {
    id: 'card-4',
    type: 'hero',
    tag: 'Great prices every day',
    title: 'Spend less on beauty',
    href: '/category/beauty',
    ctaText: 'Shop beauty & cosmetics',
    heroImage: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Beauty & Skincare Cosmetics',
    badge: 'Popular',
  },
  {
    id: 'card-5',
    type: 'hero',
    tag: 'Shop Cyber Monday deals',
    title: 'Up to 45% off kitchen essentials',
    href: '/category/kitchen',
    ctaText: 'Shop small appliances',
    heroImage: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Modern Digital Kitchen Appliances',
    badge: 'Up to 45% Off',
  },
  {
    id: 'card-6',
    type: 'hero',
    tag: 'Next-Gen Tech Deals',
    title: 'Save big on smart gadgets',
    href: '/category/smart-gadgets',
    ctaText: 'Explore smart gadgets',
    heroImage: 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Smart Gadgets & Connected Tech',
    badge: 'Trending Tech',
  },
  {
    id: 'card-7',
    type: 'quad',
    tag: 'Mother & Baby Care',
    title: 'Everyday essentials for less',
    href: '/category/baby-care',
    ctaText: 'Shop baby care items',
    quadItems: [
      {
        title: 'Feeding bottles',
        image: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Baby apparel',
        image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Gentle skincare',
        image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Plush & nursery',
        image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=300&auto=format&fit=crop&q=80',
      },
    ],
  },
  {
    id: 'card-8',
    type: 'hero',
    tag: 'Apparel & Footwear',
    title: 'Trending styles on sale',
    href: '/category/apparel',
    ctaText: 'Discover fashion deals',
    heroImage: 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Apparel Footwear & Sports Sneakers',
    badge: 'Top Fashion',
  },
  {
    id: 'card-9',
    type: 'quad',
    tag: 'Gift Ideas Under PKR 2,500',
    title: 'Perfect for everyone on your list',
    href: '/flash-deals',
    ctaText: 'Shop gift collection',
    quadItems: [
      {
        title: 'Travel tumblers',
        image: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Desk lighting',
        image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Pocket leather',
        image: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Gadget tools',
        image: 'https://images.unsplash.com/photo-1581244277943-fe4a9c777189?w=300&auto=format&fit=crop&q=80',
      },
    ],
  },
  {
    id: 'card-10',
    type: 'hero',
    tag: 'Bath & Wellness',
    title: 'Upgrade your daily routine',
    href: '/category/bath',
    ctaText: 'Shop bath collection',
    heroImage: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Bath Towels & Spa Wellness',
    badge: 'Luxury Comfort',
  },
  {
    id: 'card-11',
    type: 'hero',
    tag: 'Health & Fitness',
    title: 'Gear up and save up to 40%',
    href: '/category/fitness',
    ctaText: 'Shop fitness gear',
    heroImage: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80',
    heroAlt: 'Fitness Equipment & Gym Gear',
    badge: 'Save 40%',
  },
  {
    id: 'card-12',
    type: 'quad',
    tag: 'Tools & Home Improvement',
    title: 'Quality gear for less',
    href: '/category/tools',
    ctaText: 'Shop hardware & tools',
    quadItems: [
      {
        title: 'Power drills',
        image: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Toolkits',
        image: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Laser levels',
        image: 'https://images.unsplash.com/photo-1616401784845-180882ba9ba8?w=300&auto=format&fit=crop&q=80',
      },
      {
        title: 'Safety gear',
        image: 'https://images.unsplash.com/photo-1586864387789-628af9feed72?w=300&auto=format&fit=crop&q=80',
      },
    ],
  },
];

export function AmazonHeroCarousel() {
  const cardCount = PROMO_CARDS.length;
  const [isMobile, setIsMobile] = React.useState(false);

  // On mobile, render 1x cards (12 cards) to cut DOM nodes & images by 67%;
  // on tablet/desktop, duplicate 3x for seamless infinite circular wrapping.
  const allCards = React.useMemo(
    () => (isMobile ? PROMO_CARDS : [...PROMO_CARDS, ...PROMO_CARDS, ...PROMO_CARDS]),
    [isMobile]
  );

  const [currentIndex, setCurrentIndex] = React.useState(cardCount); // Start at index 12 (middle set on desktop)
  const [isTransitioning, setIsTransitioning] = React.useState(true);
  const [isPaused, setIsPaused] = React.useState(false);
  const isPausedRef = React.useRef(false);
  const [cardWidth, setCardWidth] = React.useState(295);
  const cardGap = 16; // 1rem gap

  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const timerRef = React.useRef<NodeJS.Timeout | null>(null);

  const setPausedState = React.useCallback((paused: boolean) => {
    isPausedRef.current = paused;
    setIsPaused(paused);
  }, []);

  // Measure card width & mobile viewport responsively
  const measureCard = React.useCallback(() => {
    const mobileNow = typeof window !== 'undefined' && window.innerWidth < 640;
    setIsMobile((prev) => {
      if (prev !== mobileNow) {
        setIsTransitioning(false);
        setCurrentIndex(mobileNow ? 0 : cardCount);
      }
      return mobileNow;
    });
    if (trackRef.current && trackRef.current.children.length > 0) {
      const firstCard = trackRef.current.children[0] as HTMLElement;
      if (firstCard && firstCard.offsetWidth > 0) {
        setCardWidth(firstCard.offsetWidth);
      }
    }
  }, [cardCount]);

  React.useEffect(() => {
    measureCard();
    window.addEventListener('resize', measureCard);
    return () => window.removeEventListener('resize', measureCard);
  }, [measureCard]);

  // Advance right-to-left (next slide moves cards leftward)
  const handleNext = React.useCallback(() => {
    if (isPausedRef.current) return;
    setIsTransitioning(true);
    setCurrentIndex((prev) => (isMobile ? (prev + 1) % cardCount : prev + 1));
  }, [isMobile, cardCount]);

  // Advance left-to-right (previous slide)
  const handlePrev = React.useCallback(() => {
    setIsTransitioning(true);
    setCurrentIndex((prev) => (isMobile ? (prev - 1 + cardCount) % cardCount : prev - 1));
  }, [isMobile, cardCount]);

  // Auto-advance every 3 seconds (3000ms), paused when hovered or interacting
  React.useEffect(() => {
    if (isPaused) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      if (!isPausedRef.current) {
        handleNext();
      }
    }, 3000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPaused, handleNext]);

  // Seamless jump without animation when boundaries are exceeded (desktop/tablet)
  const handleTransitionEnd = () => {
    if (isMobile) return;
    if (currentIndex >= cardCount * 2) {
      // Reached the end of the second set, jump back to middle set
      setIsTransitioning(false);
      setCurrentIndex(currentIndex - cardCount);
    } else if (currentIndex < cardCount) {
      // Reached before the middle set, jump forward to middle set
      setIsTransitioning(false);
      setCurrentIndex(currentIndex + cardCount);
    }
  };

  // Touch swipe support for mobile
  const touchStartXRef = React.useRef<number | null>(null);
  const touchEndXRef = React.useRef<number | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    setPausedState(true);
    if (e.targetTouches?.[0]) {
      touchStartXRef.current = e.targetTouches[0].clientX;
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.targetTouches?.[0]) {
      touchEndXRef.current = e.targetTouches[0].clientX;
    }
  };

  const onTouchEnd = () => {
    setPausedState(false);
    if (!touchStartXRef.current || !touchEndXRef.current) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    if (distance > 45) {
      handleNext();
    } else if (distance < -45) {
      handlePrev();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const stepDistance = cardWidth + cardGap;
  const translateX = -(currentIndex * stepDistance);

  return (
    <div
      data-testid="amazon-hero-carousel"
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#b8001f] via-[#940019] to-[#6e0013] py-6 sm:py-8 select-none"
      onMouseEnter={() => setPausedState(true)}
      onMouseLeave={() => setPausedState(false)}
      onPointerEnter={() => setPausedState(true)}
      onPointerLeave={() => setPausedState(false)}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Decorative festive sparkle accents */}
      <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="container mx-auto px-4 relative">
        {/* Track container */}
        <div className="overflow-visible">
          <div
            ref={trackRef}
            className="flex items-stretch gap-4"
            style={{
              transform: `translateX(${translateX}px)`,
              transition: isTransitioning ? 'transform 600ms cubic-bezier(0.25, 1, 0.5, 1)' : 'none',
              willChange: 'transform',
            }}
            onTransitionEnd={handleTransitionEnd}
          >
            {allCards.map((card, idx) => (
              <div
                key={`${card.id}-${idx}`}
                className="w-[275px] sm:w-[290px] md:w-[305px] h-[420px] sm:h-[435px] flex-shrink-0"
              >
                <div
                  className="w-full h-full rounded-2xl sm:rounded-3xl p-4 sm:p-5 flex flex-col justify-between bg-gradient-to-b from-[#C41230] via-[#B30E29] to-[#8E0B20] text-white shadow-2xl border border-white/10 hover:border-white/30 transition-all duration-300 hover:shadow-[0_12px_32px_rgba(0,0,0,0.4)] group relative overflow-hidden"
                >
                  {/* Subtle holiday inner shine overlay */}
                  <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-white/15 to-transparent rounded-bl-full pointer-events-none" />

                  {/* Header Text */}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-white/90 flex items-center gap-1">
                        <span className="text-amber-300 text-xs">✦</span>
                        {card.tag}
                      </span>
                      {card.badge && (
                        <span className="text-[10px] font-black bg-white/25 md:bg-white/20 text-white md:backdrop-blur-sm px-2 py-0.5 rounded-full uppercase tracking-wider border border-white/20">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg sm:text-xl font-black text-white leading-tight mt-1 tracking-tight">
                      {card.title}
                    </h3>
                  </div>

                  {/* Card Body: Quad Grid vs Hero Composition */}
                  <div className="relative z-10 my-auto py-2">
                    {card.type === 'quad' && card.quadItems ? (
                      <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                        {card.quadItems.map((item, itemIdx) => (
                          <Link
                            key={itemIdx}
                            href={card.href}
                            className="bg-white rounded-xl p-2 flex flex-col items-center justify-between shadow-sm hover:shadow-md hover:scale-[1.03] transition-all duration-200 group/quad cursor-pointer"
                          >
                            <div className="w-full h-[76px] sm:h-[84px] relative overflow-hidden rounded-lg flex items-center justify-center bg-gray-50">
                              <img
                                src={item.image}
                                alt={item.title}
                                className="w-full h-full object-cover rounded-md group-hover/quad:scale-105 transition-transform duration-300"
                                loading="lazy"
                                decoding="async"
                              />
                            </div>
                            <span className="text-[10px] sm:text-[11px] font-bold text-gray-800 text-center line-clamp-1 mt-1.5 group-hover/quad:text-[#C41230] transition-colors">
                              {item.title}
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <Link
                        href={card.href}
                        className="block relative w-full h-[190px] sm:h-[205px] rounded-xl overflow-hidden bg-white/5 border border-white/10 group/hero cursor-pointer shadow-inner"
                      >
                        <img
                          src={card.heroImage}
                          alt={card.heroAlt || card.title}
                          className="w-full h-full object-cover group-hover/hero:scale-105 transition-transform duration-500"
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-2.5">
                          <span className="text-[11px] font-bold text-white bg-black/55 md:bg-black/40 md:backdrop-blur-md px-2.5 py-1 rounded-md border border-white/20">
                            Featured Deal
                          </span>
                        </div>
                      </Link>
                    )}
                  </div>

                  {/* Card Bottom CTA Link */}
                  <div className="relative z-10 pt-1 border-t border-white/10">
                    <Link
                      href={card.href}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white hover:text-amber-200 transition-colors group/cta"
                    >
                      <span>{card.ctaText}</span>
                      <span className="transform group-hover/cta:translate-x-1 transition-transform duration-200">
                        →
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Carousel Navigation Arrows (Amazon Style) */}
        <button
          onClick={handlePrev}
          aria-label="Previous promotional deals"
          className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white text-gray-900 shadow-xl hover:bg-gray-100 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <button
          onClick={handleNext}
          aria-label="Next promotional deals"
          className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white text-gray-900 shadow-xl hover:bg-gray-100 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
