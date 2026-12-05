"use client";

import Link from "next/link";
import { Calendar, Coffee, Menu, ShoppingBag, X } from "lucide-react";
import { useCartStore } from "@/store/useCartStore";
import { useState } from "react";

export function Navbar() {
  const itemCount = useCartStore((state) => state.getItemCount());
  const toggleCart = useCartStore((state) => state.toggleCart);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const links = [
    { href: "/menu", label: "Menu" },
    { href: "/story", label: "Our story" },
    { href: "/reservations", label: "Reservations" },
    { href: "/visit", label: "Visit" },
  ];

  return (
    <header className="fixed left-0 right-0 top-0 z-50 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-700/50 text-amber-400 transition-colors group-hover:bg-amber-950/50">
            <Coffee className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-serif text-lg font-semibold tracking-wide text-stone-100">
              THE COZY CUP
            </span>
            <span className="block text-[10px] uppercase tracking-[0.18em] text-stone-500">
              Coffee · comfort · community
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-stone-300 md:flex" aria-label="Main navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-amber-300"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/reservations"
            className="hidden items-center gap-2 rounded-full border border-stone-700 px-3 py-2 text-xs text-stone-200 transition-colors hover:border-amber-600/60 hover:text-amber-300 sm:flex"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Reserve
          </Link>
          <button
            onClick={toggleCart}
            aria-label={`Open cart${itemCount ? `, ${itemCount} items` : ""}`}
            className="relative rounded-full border border-stone-700 p-2.5 text-stone-200 transition-colors hover:border-amber-600/60 hover:text-amber-300"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="p-2 text-stone-300 hover:text-white md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="space-y-1 border-t border-stone-800 bg-stone-950 px-4 py-3 md:hidden" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-3 text-sm text-stone-200 hover:bg-stone-900 hover:text-amber-300"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
