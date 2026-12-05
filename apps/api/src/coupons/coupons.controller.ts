import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { PrismaService } from "../prisma/prisma.service";
import { CouponDto } from "./coupon.dto";

@Controller("coupons")
@UseGuards(SessionAuthGuard, PermissionsGuard)
@RequirePermission("coupons.write")
export class CouponsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        discountPercent: true,
        discountPaise: true,
        minimumSubtotal: true,
        maximumDiscount: true,
        startsAt: true,
        expiresAt: true,
        usageLimit: true,
        usageCount: true,
        isActive: true,
      },
    });
  }

  @Post()
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CouponDto,
  ) {
    const data = this.validatedData(body);
    return this.prisma.$transaction(async (transaction) => {
      const coupon = await transaction.coupon.create({ data });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "coupon.created",
          entity: "coupon",
          entityId: coupon.id,
          details: { code: coupon.code },
        },
      });
      return coupon;
    });
  }

  @Patch(":id")
  async update(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: CouponDto,
  ) {
    const data = this.validatedData(body);
    return this.prisma.$transaction(async (transaction) => {
      const coupon = await transaction.coupon.update({
        where: { id },
        data,
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "coupon.updated",
          entity: "coupon",
          entityId: id,
          details: { code: coupon.code },
        },
      });
      return coupon;
    });
  }

  private validatedData(body: CouponDto) {
    if (
      (body.discountPercent === undefined) ===
      (body.discountPaise === undefined)
    ) {
      throw new BadRequestException({
        code: "COUPON_DISCOUNT_CONFIGURATION_INVALID",
      });
    }
    const startsAt = body.startsAt ? new Date(body.startsAt) : undefined;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;
    if (
      (startsAt && !Number.isFinite(startsAt.getTime())) ||
      (expiresAt && !Number.isFinite(expiresAt.getTime())) ||
      (startsAt && expiresAt && startsAt >= expiresAt)
    ) {
      throw new BadRequestException({ code: "COUPON_DATES_INVALID" });
    }
    if (
      body.maximumDiscount !== undefined &&
      body.discountPaise !== undefined &&
      body.maximumDiscount < body.discountPaise
    ) {
      throw new BadRequestException({
        code: "COUPON_MAXIMUM_DISCOUNT_INVALID",
      });
    }
    return {
      code: body.code.trim().toUpperCase(),
      discountPercent: body.discountPercent,
      discountPaise: body.discountPaise,
      minimumSubtotal: body.minimumSubtotal,
      maximumDiscount: body.maximumDiscount,
      startsAt,
      expiresAt,
      usageLimit: body.usageLimit,
      isActive: body.isActive,
    };
  }
}
