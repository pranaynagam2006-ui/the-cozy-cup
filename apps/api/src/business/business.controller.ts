import {
  BadRequestException,
  Body,
  Controller,
  ConflictException,
  Get,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { PrismaService } from "../prisma/prisma.service";
import { BusinessSettingsDto } from "./business-settings.dto";
import {
  assertValidCurrency,
  assertValidOpeningHours,
  assertValidTimeZone,
} from "./business-settings.validation";

@Controller("business-settings")
@UseGuards(SessionAuthGuard, PermissionsGuard)
@RequirePermission("business.settings.write")
export class BusinessController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getSettings() {
    return this.prisma.businessSetting.findMany({
      orderBy: { key: "asc" },
    });
  }

  @Patch()
  async updateSettings(
    @Req() request: AuthenticatedRequest,
    @Body() body: BusinessSettingsDto,
  ) {
    if (body.currency !== undefined) assertValidCurrency(body.currency);
    if (body.timeZone !== undefined) assertValidTimeZone(body.timeZone);
    if (body.openingHours !== undefined) {
      assertValidOpeningHours(body.openingHours);
    }
    if (body.deliveryEnabled === true && body.deliveryPostalCodes === undefined) {
      const currentPostalCodes = await this.prisma.businessSetting.findUnique({
        where: { key: "checkout.deliveryPostalCodes" },
        select: { value: true },
      });
      if (
        !Array.isArray(currentPostalCodes?.value) ||
        currentPostalCodes.value.length === 0
      ) {
        throw new BadRequestException({
          code: "DELIVERY_POSTAL_CODES_REQUIRED",
        });
      }
    }
    if (
      body.deliveryEnabled === true &&
      body.deliveryPostalCodes !== undefined &&
      body.deliveryPostalCodes.length === 0
    ) {
      throw new BadRequestException({
        code: "DELIVERY_POSTAL_CODES_REQUIRED",
      });
    }
    const updates: Array<[string, Prisma.InputJsonValue]> = [];
    if (body.currency !== undefined) updates.push(["business.currency", body.currency]);
    if (body.taxBasisPoints !== undefined) updates.push(["checkout.taxBasisPoints", body.taxBasisPoints]);
    if (body.deliveryFeePaise !== undefined) updates.push(["checkout.deliveryFeePaise", body.deliveryFeePaise]);
    if (body.deliveryEnabled !== undefined) updates.push(["checkout.deliveryEnabled", body.deliveryEnabled]);
    if (body.deliveryPostalCodes !== undefined) {
      const postalCodes = body.deliveryPostalCodes.map((code) =>
        code.trim().toUpperCase(),
      );
      if (new Set(postalCodes).size !== postalCodes.length) {
        throw new BadRequestException({ code: "DELIVERY_POSTAL_CODES_DUPLICATE" });
      }
      updates.push(["checkout.deliveryPostalCodes", postalCodes]);
    }
    if (body.reservationDurationMinutes !== undefined) updates.push(["reservations.durationMinutes", body.reservationDurationMinutes]);
    if (body.timeZone !== undefined) updates.push(["business.timeZone", body.timeZone]);
    if (body.address !== undefined) updates.push(["business.address", body.address]);
    if (body.phone !== undefined) updates.push(["business.phone", body.phone]);
    if (body.email !== undefined) updates.push(["business.email", body.email]);
    if (body.openingHours !== undefined) {
      updates.push(["business.openingHours", body.openingHours]);
    }
    if (updates.length === 0) {
      return this.getSettings();
    }

    return this.prisma.$transaction(async (transaction) => {
      if (body.currency !== undefined) {
        const currentCurrency = await transaction.businessSetting.findUnique({
          where: { key: "business.currency" },
          select: { value: true },
        });
        if (
          typeof currentCurrency?.value === "string" &&
          currentCurrency.value !== body.currency
        ) {
          const [orderCount, menuItemCount, couponCount] = await Promise.all([
            transaction.order.count(),
            transaction.menuItem.count(),
            transaction.coupon.count(),
          ]);
          if (orderCount > 0 || menuItemCount > 0 || couponCount > 0) {
            throw new ConflictException({
              code: "BUSINESS_CURRENCY_LOCKED_AFTER_CATALOG_SETUP",
            });
          }
        }
      }
      for (const [key, value] of updates) {
        await transaction.businessSetting.upsert({
          where: { key },
          create: { key, value },
          update: { value },
        });
      }
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "business.settings_updated",
          entity: "businessSettings",
          details: { keys: updates.map(([key]) => key) },
        },
      });
      return transaction.businessSetting.findMany({
        orderBy: { key: "asc" },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
