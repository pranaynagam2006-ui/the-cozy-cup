 "use client";

import { useEffect, useState } from "react";
import { Clock, Mail, MapPin, Phone } from "lucide-react";

interface PublicBusinessInfo {
  address: string | null;
  email: string | null;
  openingHours: Record<string, Array<{ open: string; close: string }>> | null;
  phone: string | null;
  timeZone: string | null;
}

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function VisitHoursSection() {
  const [businessInfo, setBusinessInfo] = useState<PublicBusinessInfo | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public/business-info", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Business information unavailable.");
        const result = (await response.json()) as Record<string, unknown>;
        setBusinessInfo({
          address: typeof result.address === "string" ? result.address : null,
          email: typeof result.email === "string" ? result.email : null,
          openingHours:
            result.openingHours &&
            typeof result.openingHours === "object" &&
            !Array.isArray(result.openingHours)
              ? (result.openingHours as PublicBusinessInfo["openingHours"])
              : null,
          phone: typeof result.phone === "string" ? result.phone : null,
          timeZone: typeof result.timeZone === "string" ? result.timeZone : null,
        });
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setLoadError(true);
      });
    return () => controller.abort();
  }, []);

  const placeholder = loadError
    ? "Cafe information is temporarily unavailable"
    : "To be provided by the cafe owner";

  return (
    <section
      id="visit"
      className="scroll-mt-20 border-t border-stone-900 bg-stone-950/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Visit The Cozy Cup
        </p>
        <h2 className="mt-3 font-serif text-3xl font-semibold text-stone-100 sm:text-4xl">
          Find your way here.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-400">
          Find us in Indiranagar, Bengaluru. We look forward to welcoming you.
        </p>
      </div>
      <div className="mx-auto grid max-w-7xl gap-4 px-4 pt-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {[
          { title: "Address", icon: MapPin },
          { title: "Opening hours", icon: Clock },
          { title: "Phone", icon: Phone },
          { title: "Email", icon: Mail },
        ].map(({ title, icon: Icon }) => (
          <div
            key={title}
            className="rounded-2xl border border-stone-800 bg-stone-900/40 p-6"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Icon className="h-4 w-4" aria-hidden="true" />
              {title}
            </div>
            <div className="mt-3 text-sm text-stone-500">
              {title === "Address" && (businessInfo?.address ?? placeholder)}
              {title === "Phone" && (businessInfo?.phone ?? placeholder)}
              {title === "Email" && (businessInfo?.email ?? placeholder)}
              {title === "Opening hours" && (
                businessInfo?.openingHours ? (
                  <div className="space-y-1">
                    {DAYS.map((day) => {
                      const schedule =
                        businessInfo.openingHours?.[day.toLowerCase()];
                      const hours = !schedule
                        ? "Not configured"
                        : schedule.length === 0
                          ? "Closed"
                          : schedule
                              .map(({ open, close }) => `${open}–${close}`)
                              .join(", ");
                      return (
                        <p key={day} className="flex justify-between gap-3 text-xs">
                          <span>{day}</span>
                          <span>{hours}</span>
                        </p>
                      );
                    })}
                    {businessInfo.timeZone && (
                      <p className="pt-1 text-[10px] text-stone-600">
                        {businessInfo.timeZone}
                      </p>
                    )}
                  </div>
                ) : (
                  placeholder
                )
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
