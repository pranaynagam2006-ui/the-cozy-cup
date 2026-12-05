import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { isCurrencySupported } from "./business-settings.validation";

interface CheckoutConfiguration {
  currency: string;
  taxBasisPoints: number;
  deliveryFeePaise: number;
  deliveryEnabled: boolean;
  deliveryPostalCodes: string[];
}

@Injectable()
export class BusinessSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async checkoutConfiguration(): Promise<CheckoutConfiguration> {
    const settings = await this.prisma.businessSetting.findMany({
      where: {
        key: {
          in: [
            "business.currency",
            "checkout.taxBasisPoints",
            "checkout.deliveryFeePaise",
            "checkout.deliveryEnabled",
            "checkout.deliveryPostalCodes",
          ],
        },
      },
    });
    const values = new Map<string, Prisma.JsonValue>(
      settings.map((setting) => [setting.key, setting.value]),
    );
    const currency = values.get("business.currency");
    const taxBasisPoints = values.get("checkout.taxBasisPoints");
    const deliveryFeePaise = values.get("checkout.deliveryFeePaise");
    const deliveryEnabled = values.get("checkout.deliveryEnabled");
    const deliveryPostalCodes = values.get("checkout.deliveryPostalCodes");

    if (
      typeof currency !== "string" ||
      !/^[A-Z]{3}$/.test(currency) ||
      !isCurrencySupported(currency) ||
      typeof taxBasisPoints !== "number" ||
      !Number.isInteger(taxBasisPoints) ||
      taxBasisPoints < 0 ||
      taxBasisPoints > 10000 ||
      typeof deliveryFeePaise !== "number" ||
      !Number.isInteger(deliveryFeePaise) ||
      deliveryFeePaise < 0 ||
      typeof deliveryEnabled !== "boolean"
    ) {
      throw new ServiceUnavailableException({
        code: "CHECKOUT_NOT_CONFIGURED",
        message: "Owner must configure currency, tax, and delivery settings",
      });
    }
    if (
      deliveryEnabled &&
      (!Array.isArray(deliveryPostalCodes) ||
        deliveryPostalCodes.length === 0 ||
        deliveryPostalCodes.some(
          (code) =>
            typeof code !== "string" ||
            !/^[A-Z0-9 -]{3,16}$/.test(code),
        ) ||
        new Set(deliveryPostalCodes).size !== deliveryPostalCodes.length)
    ) {
      throw new ServiceUnavailableException({
        code: "DELIVERY_NOT_CONFIGURED",
        message: "Owner must configure delivery postal codes before enabling delivery",
      });
    }
    return {
      currency,
      taxBasisPoints,
      deliveryFeePaise,
      deliveryEnabled,
      deliveryPostalCodes: Array.isArray(deliveryPostalCodes)
        ? deliveryPostalCodes.filter(
            (code): code is string => typeof code === "string",
          )
        : [],
    };
  }

  async reservationDurationMinutes(): Promise<number> {
    const setting = await this.prisma.businessSetting.findUnique({
      where: { key: "reservations.durationMinutes" },
      select: { value: true },
    });
    const value = setting?.value;
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 15 ||
      value > 240
    ) {
      throw new ServiceUnavailableException({
        code: "RESERVATIONS_NOT_CONFIGURED",
        message: "Owner must configure the reservation duration",
      });
    }
    return value;
  }

  async reservationFitsOpeningHours(
    slotStart: Date,
    slotEnd: Date,
  ): Promise<boolean> {
    const settings = await this.prisma.businessSetting.findMany({
      where: {
        key: { in: ["business.timeZone", "business.openingHours"] },
      },
    });
    const values = new Map<string, Prisma.JsonValue>(
      settings.map((setting) => [setting.key, setting.value]),
    );
    const timeZone = values.get("business.timeZone");
    const openingHours = values.get("business.openingHours");
    if (
      typeof timeZone !== "string" ||
      !openingHours ||
      typeof openingHours !== "object" ||
      Array.isArray(openingHours)
    ) {
      throw new ServiceUnavailableException({
        code: "RESERVATIONS_NOT_CONFIGURED",
        message: "Owner must configure the timezone and opening hours",
      });
    }

    let startParts: ReturnType<typeof localDateParts>;
    let endParts: ReturnType<typeof localDateParts>;
    try {
      startParts = localDateParts(slotStart, timeZone);
      endParts = localDateParts(slotEnd, timeZone);
    } catch {
      throw new ServiceUnavailableException({
        code: "BUSINESS_TIME_ZONE_INVALID",
        message: "Owner must configure a valid IANA timezone",
      });
    }
    if (startParts.weekday !== endParts.weekday || startParts.date !== endParts.date) {
      return false;
    }
    const daySchedule = openingHours[startParts.weekday.toLowerCase()];
    if (!Array.isArray(daySchedule)) return false;

    return daySchedule.some((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return false;
      }
      if (!("open" in entry) || !("close" in entry)) {
        return false;
      }
      if (typeof entry.open !== "string" || typeof entry.close !== "string") {
        return false;
      }
      const opening = parseClock(entry.open);
      const closing = parseClock(entry.close);
      return (
        opening !== null &&
        closing !== null &&
        startParts.minutes >= opening &&
        endParts.minutes <= closing
      );
    });
  }
}

function localDateParts(
  date: Date,
  timeZone: string,
): { weekday: string; date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const hour = Number(values.get("hour"));
  const minute = Number(values.get("minute"));
  return {
    weekday: values.get("weekday") ?? "",
    date: `${values.get("year")}-${values.get("month")}-${values.get("day")}`,
    minutes: hour * 60 + minute,
  };
}

function parseClock(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
