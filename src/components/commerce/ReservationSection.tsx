"use client";

import { FormEvent, useEffect, useState } from "react";
import { Calendar, CheckCircle2 } from "lucide-react";

interface SeatingZone {
  id: string;
  name: string;
  description: string;
  capacity: number;
}

interface PublicBusinessInfo {
  timeZone: string | null;
}

interface ReservationResult {
  bookingCode: string;
  status: string;
  slotStart: string;
}

function localDateTimeToIso(value: string, timeZone: string): string | null {
  const [date, time] = value.split("T");
  if (!date || !time) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;

  const wallTime = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const candidateInstants = new Set<number>();

  for (const offsetSample of [-36, -12, 12, 36]) {
    const sample = new Date(wallTime + offsetSample * 60 * 60 * 1000);
    const parts = Object.fromEntries(
      formatter.formatToParts(sample).map(({ type, value: partValue }) => [
        type,
        partValue,
      ]),
    );
    const formattedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    candidateInstants.add(wallTime - (formattedAsUtc - sample.getTime()));
  }

  const matchingInstants = [...candidateInstants]
    .filter((instant) => {
      const parts = Object.fromEntries(
        formatter.formatToParts(new Date(instant)).map(({ type, value: partValue }) => [
          type,
          partValue,
        ]),
      );
      return (
        Number(parts.year) === year &&
        Number(parts.month) === month &&
        Number(parts.day) === day &&
        Number(parts.hour) === hour &&
        Number(parts.minute) === minute
      );
    })
    .sort((a, b) => a - b);

  return matchingInstants.length ? new Date(matchingInstants[0]).toISOString() : null;
}

async function getApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | { code?: string };
      code?: string;
    };
    if (typeof body.message === "string") return body.message;
    if (body.message?.code) return body.message.code.replaceAll("_", " ").toLowerCase();
    if (body.code) return body.code.replaceAll("_", " ").toLowerCase();
  } catch {
    // Keep the HTTP status as the explicit fallback for non-JSON API responses.
  }
  return `Request failed (HTTP ${response.status}).`;
}

export function ReservationSection() {
  const [zones, setZones] = useState<SeatingZone[]>([]);
  const [selectedZone, setSelectedZone] = useState("");
  const [timeZone, setTimeZone] = useState<string | null>(null);
  const [dateTime, setDateTime] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ReservationResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/reservations/zones", { signal: controller.signal }),
      fetch("/api/public/business-info", { signal: controller.signal }),
    ])
      .then(async ([zonesResponse, infoResponse]) => {
        if (!zonesResponse.ok || !infoResponse.ok) {
          throw new Error("Reservation availability is temporarily unavailable.");
        }
        const [zoneData, businessInfo] = (await Promise.all([
          zonesResponse.json(),
          infoResponse.json(),
        ])) as [SeatingZone[], PublicBusinessInfo];
        setZones(zoneData);
        setSelectedZone(zoneData[0]?.id ?? "");
        setTimeZone(businessInfo.timeZone);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setError(
          cause instanceof Error
            ? cause.message
            : "Reservation availability is temporarily unavailable.",
        );
      })
      .finally(() => setIsLoading(false));
    return () => controller.abort();
  }, []);

  const handleBook = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!selectedZone || !timeZone) {
      setError("Reservation settings are not configured yet.");
      return;
    }

    let slotStart: string | null;
    try {
      slotStart = localDateTimeToIso(dateTime, timeZone);
    } catch {
      slotStart = null;
    }
    if (!slotStart) {
      setError("Choose a valid local date and time in the cafe's time zone.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          zoneId: selectedZone,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          partySize,
          slotStart,
        }),
      });
      if (!response.ok) {
        setError(await getApiError(response));
        return;
      }
      setReservation((await response.json()) as ReservationResult);
    } catch {
      setError("Could not reach the reservation service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="reservations"
      className="scroll-mt-20 border-t border-stone-900 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Reservations
          </div>
          <h2 className="font-serif text-3xl font-semibold text-stone-100 sm:text-4xl">
            Request a table
          </h2>
          <p className="mt-3 text-sm leading-6 text-stone-400">
            Requests are checked against configured opening hours and seating
            capacity. A request is pending until cafe staff confirm it.
          </p>
        </div>

        {reservation ? (
          <div
            role="status"
            className="max-w-2xl rounded-2xl border border-amber-800/60 bg-stone-900/50 p-7"
          >
            <CheckCircle2 className="h-8 w-8 text-amber-400" aria-hidden="true" />
            <h3 className="mt-3 font-serif text-xl font-semibold text-stone-100">
              Request received
            </h3>
            <p className="mt-2 text-sm leading-6 text-stone-400">
              Reference{" "}
              <strong className="text-amber-300">{reservation.bookingCode}</strong>.
              Your request is {reservation.status.toLowerCase()}; cafe staff
              must confirm it.
            </p>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              {isLoading ? (
                <p className="rounded-2xl border border-stone-800 p-6 text-sm text-stone-400">
                  Loading reservation availability…
                </p>
              ) : zones.length === 0 ? (
                <p className="rounded-2xl border border-stone-800 bg-stone-900/40 p-6 text-sm leading-6 text-stone-400">
                  Reservations are unavailable until the owner configures
                  seating zones and cafe time zone.
                </p>
              ) : (
                zones.map((zone) => (
                  <label
                    key={zone.id}
                    className={`flex cursor-pointer items-start gap-4 rounded-2xl border p-5 transition-colors ${
                      selectedZone === zone.id
                        ? "border-amber-700/70 bg-stone-900"
                        : "border-stone-800 bg-stone-900/30 hover:border-stone-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="reservation-zone"
                      value={zone.id}
                      checked={selectedZone === zone.id}
                      onChange={() => setSelectedZone(zone.id)}
                      className="mt-1 accent-amber-500"
                    />
                    <span>
                      <span className="block font-serif text-lg font-semibold text-stone-100">
                        {zone.name}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-stone-400">
                        {zone.description}
                      </span>
                      <span className="mt-2 block text-[11px] text-stone-500">
                        Maximum party size: {zone.capacity}
                      </span>
                    </span>
                  </label>
                ))
              )}
            </div>

            <form
              onSubmit={handleBook}
              className="space-y-4 rounded-2xl border border-stone-800 bg-stone-900/50 p-6 lg:col-span-6"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Guest details
              </p>
              <label className="block text-xs font-medium text-stone-300">
                Date and time
                <input
                  required
                  type="datetime-local"
                  value={dateTime}
                  onChange={(event) => setDateTime(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-3 text-sm text-stone-100 [color-scheme:dark]"
                />
                <span className="mt-1 block text-[11px] text-stone-500">
                  Enter the time at the cafe{timeZone ? ` (${timeZone})` : ""}.
                </span>
              </label>
              <label className="block text-xs font-medium text-stone-300">
                Party size
                <input
                  required
                  type="number"
                  min={1}
                  max={Math.max(1, ...zones.map((zone) => zone.capacity))}
                  value={partySize}
                  onChange={(event) => setPartySize(Number(event.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-3 text-sm text-stone-100"
                />
              </label>
              <label className="block text-xs font-medium text-stone-300">
                Name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-3 text-sm text-stone-100"
                />
              </label>
              <label className="block text-xs font-medium text-stone-300">
                Phone
                <input
                  required
                  type="tel"
                  maxLength={24}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-3 text-sm text-stone-100"
                />
              </label>
              {error && (
                <p role="alert" className="rounded-xl border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-200">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={isLoading || isSubmitting || zones.length === 0 || !timeZone}
                className="w-full rounded-full bg-amber-600 px-4 py-3.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Submitting request…" : "Request reservation"}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
