import Link from "next/link";
import { Coffee, Mail, MapPin, Phone } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-stone-800 bg-stone-950 text-stone-400">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div className="space-y-4">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-700/50 text-amber-400">
              <Coffee className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-serif text-lg font-semibold tracking-wide text-stone-100">
              THE COZY CUP
            </span>
          </Link>
          <p className="max-w-xs text-xs leading-6 text-stone-500">
            Thoughtful coffee, comforting bakes, and a warm welcome in
            Indiranagar.
          </p>
        </div>

        <div>
          <h2 className="font-serif text-sm font-semibold text-stone-200">Explore</h2>
          <ul className="mt-4 space-y-3 text-xs">
            <li><Link href="/menu" className="hover:text-amber-300">Menu</Link></li>
            <li><Link href="/story" className="hover:text-amber-300">Our story</Link></li>
            <li><Link href="/reservations" className="hover:text-amber-300">Reservations</Link></li>
            <li><Link href="/visit" className="hover:text-amber-300">Visit</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="font-serif text-sm font-semibold text-stone-200">Contact</h2>
          <ul className="mt-4 space-y-3 text-xs">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <Link href="/visit" className="hover:text-amber-300">Find us in Bengaluru</Link>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <Link href="/visit" className="hover:text-amber-300">Contact & opening hours</Link>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <Link href="/visit" className="hover:text-amber-300">Get in touch</Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-serif text-sm font-semibold text-stone-200">Cafe details</h2>
          <p className="mt-4 text-xs leading-6 text-stone-500">
            A neighborhood coffee stop for slow mornings, afternoon resets,
            and one more conversation.
          </p>
        </div>
      </div>
      <div className="border-t border-stone-900 px-4 py-5 text-center text-[11px] text-stone-600">
        © {new Date().getFullYear()} The Cozy Cup
      </div>
    </footer>
  );
}
