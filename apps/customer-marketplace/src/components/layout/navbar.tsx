'use client';

import * as React from 'react';
import Link from 'next/link';
import { Card, Input } from '@villex/ui';
import { MegaMenu } from './mega-menu';
import { CartDrawer } from './cart-drawer';
import { useCart } from '@/features/checkout/context/cart-context';
import { useCustomerAuth } from '@/context/customer-auth-context';

export function Navbar() {
  const [isMegaMenuOpen, setIsMegaMenuOpen] = React.useState(false);
  const { isCartOpen, setIsCartOpen, cartItems } = useCart();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const { isLoggedIn, profile, signOut } = useCustomerAuth();
  const [isDropdownOpen, setIsDropdownOpen] = React.useState(false);

  // Search autocomplete suggestion list
  const suggestions = [
    { title: 'Sony ANC headphones WH-1000XM5', category: 'Electronics' },
    { title: 'Pro mechanical keyboards wired/wireless', category: 'Accessories' },
    { title: 'Red-Pro Sports custom sneaker running shoes', category: 'Footwear' },
    { title: 'Digital Air Fryer 5.5L touchscreen', category: 'Kitchen' },
    { title: 'Ceramic Casserole Baker holiday set', category: 'Home' },
  ].filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()));

  const totalCartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <>
      <header className="sticky top-0 z-50 w-full shadow-md bg-[#F58220] text-white">
        {/* 1. Main Header Row */}
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-3 sm:gap-6 relative">
          {/* Brand Logo & Deliver To */}
          <div className="flex items-center gap-4 sm:gap-6 flex-shrink-0">
            <Link href="/" className="flex items-center focus:outline-none group">
              <div className="bg-white/95 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 shadow-sm group-hover:bg-white transition-colors flex items-center">
                <img
                  src="/buybabu-logo.png"
                  alt="Buy Babu"
                  className="h-7 sm:h-8 md:h-9 w-auto object-contain select-none"
                />
              </div>
            </Link>

            {/* Delivery Location Pill (Amazon style) */}
            <div className="hidden xl:flex items-center gap-1.5 text-xs text-white/95 cursor-default hover:text-white">
              <svg className="w-4 h-4 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <div className="flex flex-col leading-tight">
                <span className="text-[10px] text-white/80 font-normal">Deliver to</span>
                <span className="font-bold text-white">Pakistan</span>
              </div>
            </div>
          </div>

          {/* Search Bar with autocomplete suggestions dropdown */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) {
                window.location.href = `/search?q=${encodeURIComponent(searchQuery.trim())}`;
              }
            }}
            className="flex-1 max-w-2xl relative hidden md:block"
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
          >
            <div className="relative flex items-center">
              <Input
                type="text"
                placeholder="Search BuyBabu products, deals, categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full bg-white text-gray-900 border-0 placeholder:text-gray-500 rounded-lg text-xs sm:text-sm font-medium shadow-inner pl-4 pr-12 focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit Search"
                className="absolute right-1 top-1 bottom-1 px-3.5 bg-[#E07000] hover:bg-[#CC6600] active:bg-[#B35900] text-white rounded-md flex items-center justify-center transition-colors shadow-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>
            </div>

            {/* Suggestions list popup overlay */}
            {showSuggestions && searchQuery.trim().length > 0 && (
              <Card className="absolute top-11 left-0 right-0 p-2 z-50 border border-gray-200 bg-white text-gray-900 shadow-2xl rounded-xl space-y-1 text-xs">
                {suggestions.length === 0 ? (
                  <p className="p-2 text-gray-500 font-medium">No results found for &ldquo;{searchQuery}&rdquo;</p>
                ) : (
                  suggestions.map((s, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        setSearchQuery(s.title);
                        window.location.href = `/search?q=${encodeURIComponent(s.title)}`;
                      }}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-orange-50 cursor-pointer font-medium text-gray-900 transition-colors"
                    >
                      <span className="truncate">{s.title}</span>
                      <span className="text-[10px] text-[#E07000] uppercase font-bold tracking-wider">{s.category}</span>
                    </div>
                  ))
                )}
              </Card>
            )}
          </form>

          {/* Right Actions: Account dashboard status and Cart Drawer toggle */}
          <div className="flex items-center gap-3 sm:gap-5 flex-shrink-0">
            {/* Returns & Orders quick link (desktop) */}
            <Link
              href={isLoggedIn ? "/dashboard?tab=orders" : "/login"}
              className="hidden lg:flex flex-col text-xs leading-tight text-white/90 hover:text-white transition-colors"
            >
              <span className="text-[10px] text-white/80">Returns</span>
              <span className="font-bold text-white">&amp; Orders</span>
            </Link>

            {/* Cart Button with high-contrast Amazon-style counter badge */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-1.5 p-1.5 text-white hover:text-white/90 transition-colors group"
              type="button"
              aria-label="View Cart"
            >
              <div className="relative">
                <svg className="w-7 h-7 text-white group-hover:scale-105 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-amber-400 text-gray-950 text-[10px] font-black shadow-md">
                  {totalCartCount}
                </span>
              </div>
              <span className="hidden sm:inline-block text-xs font-bold text-white pt-2">Cart</span>
            </button>

            {/* Authentication Login / Account Dropdown */}
            {!isLoggedIn ? (
              <Link href="/login">
                <button
                  type="button"
                  className="inline-flex items-center justify-center h-8 sm:h-9 px-3 sm:px-4 text-xs font-bold uppercase tracking-wider bg-white text-[#F58220] hover:bg-white/90 active:bg-gray-100 rounded-lg shadow-sm transition-all"
                >
                  Sign In
                </button>
              </Link>
            ) : (
              <div 
                className="relative"
                onMouseLeave={() => setIsDropdownOpen(false)}
              >
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-8 sm:w-9 h-8 sm:h-9 rounded-full bg-white p-0.5 shadow-md flex items-center justify-center font-bold text-[#F58220] text-xs uppercase hover:ring-2 hover:ring-white transition-all"
                  type="button"
                  aria-label="User Account Menu"
                >
                  <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#F58220] font-black">
                    {profile ? `${profile.first_name?.[0] || ''}${profile.last_name?.[0] || ''}`.toUpperCase() : 'U'}
                  </div>
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-2xl py-2 z-50 animate-fade-in text-xs font-semibold text-gray-800">
                    <Link
                      href="/dashboard?tab=profile"
                      onClick={() => setIsDropdownOpen(false)}
                      className="block px-4 py-2 hover:bg-orange-50 text-gray-800 hover:text-[#E07000] transition-colors"
                    >
                      My Profile
                    </Link>
                    <Link
                      href="/dashboard?tab=orders"
                      onClick={() => setIsDropdownOpen(false)}
                      className="block px-4 py-2 hover:bg-orange-50 text-gray-800 hover:text-[#E07000] transition-colors"
                    >
                      My Orders
                    </Link>
                    <Link
                      href="/dashboard?tab=wishlist"
                      onClick={() => setIsDropdownOpen(false)}
                      className="block px-4 py-2 hover:bg-orange-50 text-gray-800 hover:text-[#E07000] transition-colors"
                    >
                      Wishlist
                    </Link>
                    <hr className="border-gray-200 my-1" />
                    <button
                      onClick={() => {
                        setIsDropdownOpen(false);
                        signOut();
                      }}
                      className="w-full text-left block px-4 py-2 text-red-600 hover:bg-red-50 transition-colors"
                      type="button"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2. Amazon-Style Sub-Navigation Row */}
        <div className="bg-[#E07000] text-white border-t border-white/15 px-4 h-10 flex items-center justify-between text-xs sm:text-sm font-medium">
          <div className="container mx-auto flex items-center gap-4 sm:gap-6 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {/* All / Categories Button (Triggers MegaMenu) */}
            <div
              className="relative flex-shrink-0"
              onMouseEnter={() => setIsMegaMenuOpen(true)}
              onMouseLeave={() => setIsMegaMenuOpen(false)}
            >
              <button
                type="button"
                className="flex items-center gap-1.5 font-bold text-white hover:text-white/80 py-2 transition-colors focus:outline-none"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span>All Categories</span>
                <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${isMegaMenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* MegaMenu Hover Container */}
              <div className="absolute left-0 top-full pt-1 z-50">
                <MegaMenu isOpen={isMegaMenuOpen} />
              </div>
            </div>

            {/* Quick Navigation Links */}
            <Link
              href="/flash-deals"
              className="flex items-center gap-1 font-bold text-amber-200 hover:text-white transition-colors flex-shrink-0"
            >
              <span className="animate-pulse">⚡</span>
              <span>Flash Deals</span>
            </Link>

            <Link
              href="/category/kitchen"
              className="text-white/90 hover:text-white transition-colors flex-shrink-0"
            >
              Kitchen &amp; Home
            </Link>

            <Link
              href="/category/smart-gadgets"
              className="text-white/90 hover:text-white transition-colors flex-shrink-0"
            >
              Smart Gadgets
            </Link>

            <Link
              href="/category/beauty"
              className="text-white/90 hover:text-white transition-colors flex-shrink-0"
            >
              Beauty &amp; Care
            </Link>

            <Link
              href="/search?sort=trending"
              className="text-white/90 hover:text-white transition-colors flex-shrink-0 hidden sm:inline-block"
            >
              Best Sellers
            </Link>

            <Link
              href="/return-policy"
              className="text-white/90 hover:text-white transition-colors flex-shrink-0 hidden md:inline-block"
            >
              Customer Service
            </Link>
          </div>
        </div>

        {/* 3. Mobile Search Bar (underneath on small devices) */}
        <div className="md:hidden px-4 pb-2.5 pt-1 bg-[#F58220]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchQuery.trim()) {
                window.location.href = `/search?q=${encodeURIComponent(searchQuery.trim())}`;
              }
            }}
            className="relative flex items-center"
          >
            <Input
              type="text"
              placeholder="Search BuyBabu products, deals..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-full bg-white text-gray-900 border-0 placeholder:text-gray-500 rounded-lg text-xs font-medium shadow-inner pl-3 pr-10 focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="submit"
              aria-label="Submit Search"
              className="absolute right-1 top-1 bottom-1 px-2.5 bg-[#E07000] text-white rounded-md flex items-center justify-center"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
          </form>
        </div>
      </header>

      {/* Cart Drawer Layer */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
