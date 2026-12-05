import { SceneShell } from "@/components/3d/SceneShell";
import { MenuSection } from "@/components/commerce/MenuSection";
import { StorySection } from "@/components/commerce/StorySection";
import { ReservationSection } from "@/components/commerce/ReservationSection";
import { VisitHoursSection } from "@/components/commerce/VisitHoursSection";
import { ScrollReveal } from "@/components/motion/ScrollReveal";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="tactile-grain">
      <section className="relative flex min-h-[calc(100svh-5rem)] items-center overflow-hidden border-b border-stone-900">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 75% at 70% 50%, rgba(217,119,6,0.12), transparent 68%), #0c0a09",
          }}
        />
        <div className="relative mx-auto grid w-full max-w-[1500px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-10 lg:py-14">
          <div className="relative z-10 space-y-7 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-400">
              The Cozy Cup · An interactive 3D preview
            </p>
            <div className="space-y-5">
              <h1 className="font-serif text-5xl font-semibold leading-[1.02] tracking-tight text-stone-100 sm:text-6xl xl:text-7xl">
                A cafe, seen
                <br />
                <span className="amber-gradient-text">from a new angle.</span>
              </h1>
              <p className="max-w-lg text-sm leading-7 text-stone-400 sm:text-base">
                Thoughtfully pulled espresso, comforting bakery favorites, and
                a little room to slow down. Come in for your daily cup—or stay
                awhile.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="#menu" className="btn-primary group">
                Browse the menu
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="#reservations" className="btn-ghost">
                Reservation information
              </Link>
            </div>
            <div className="flex items-center gap-3 border-t border-stone-800/80 pt-5 text-xs text-stone-500">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-800 text-amber-400">
                <ArrowDown className="h-4 w-4" />
              </span>
              Drag the scene to look around · Use the menu without 3D
            </div>
          </div>

          <div className="relative min-h-[52svh] lg:col-span-7 lg:min-h-[72svh]">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-10 rounded-full bg-amber-700/10 blur-3xl"
            />
            <SceneShell />
          </div>
        </div>
      </section>

      <ScrollReveal><MenuSection /></ScrollReveal>
      <ScrollReveal><StorySection /></ScrollReveal>
      <ScrollReveal><ReservationSection /></ScrollReveal>
      <ScrollReveal><VisitHoursSection /></ScrollReveal>
    </main>
  );
}
