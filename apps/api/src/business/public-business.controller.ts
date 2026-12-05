import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

const PUBLIC_SETTING_KEYS = [
  "business.address",
  "business.email",
  "business.openingHours",
  "business.phone",
  "business.timeZone",
  "checkout.deliveryEnabled",
  "business.currency",
] as const;

@Controller("public/business-info")
export class PublicBusinessController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getPublicBusinessInfo() {
    const settings = await this.prisma.businessSetting.findMany({
      where: { key: { in: [...PUBLIC_SETTING_KEYS] } },
      select: { key: true, value: true },
    });
    const values = new Map(settings.map(({ key, value }) => [key, value]));
    return {
      address: values.get("business.address") ?? null,
      email: values.get("business.email") ?? null,
      openingHours: values.get("business.openingHours") ?? null,
      phone: values.get("business.phone") ?? null,
      timeZone: values.get("business.timeZone") ?? null,
      deliveryEnabled: values.get("checkout.deliveryEnabled") ?? false,
      currency: values.get("business.currency") ?? null,
    };
  }
}
