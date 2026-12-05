import { BadRequestException } from "@nestjs/common";

const WEEKDAYS = new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

function parseClock(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function assertValidTimeZone(value: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
  } catch {
    throw new BadRequestException({ code: "BUSINESS_TIME_ZONE_INVALID" });
  }
}

export function assertValidCurrency(value: string): void {
  if (!isCurrencySupported(value)) {
    throw new BadRequestException({ code: "BUSINESS_CURRENCY_INVALID" });
  }
}

export function isCurrencySupported(value: string): boolean {
  return (
    /^[A-Z]{3}$/.test(value) &&
    Intl.supportedValuesOf("currency").includes(value)
  );
}

export function assertValidOpeningHours(value: Record<string, unknown>): void {
  for (const [day, intervals] of Object.entries(value)) {
    if (!WEEKDAYS.has(day) || !Array.isArray(intervals) || intervals.length > 4) {
      throw new BadRequestException({ code: "OPENING_HOURS_INVALID" });
    }

    const parsed: Array<{ open: number; close: number }> = [];
    for (const interval of intervals) {
      if (
        typeof interval !== "object" ||
        interval === null ||
        Array.isArray(interval) ||
        !("open" in interval) ||
        !("close" in interval) ||
        typeof interval.open !== "string" ||
        typeof interval.close !== "string"
      ) {
        throw new BadRequestException({ code: "OPENING_HOURS_INVALID" });
      }
      const open = parseClock(interval.open);
      const close = parseClock(interval.close);
      if (open === null || close === null || open >= close) {
        throw new BadRequestException({ code: "OPENING_HOURS_INVALID" });
      }
      parsed.push({ open, close });
    }

    parsed.sort((left, right) => left.open - right.open);
    if (parsed.some((interval, index) => index > 0 && interval.open < parsed[index - 1].close)) {
      throw new BadRequestException({ code: "OPENING_HOURS_INVALID" });
    }
  }
}
