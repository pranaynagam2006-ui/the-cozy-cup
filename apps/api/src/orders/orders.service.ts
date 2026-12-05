import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  CouponRedemptionStatus,
  OrderStatus,
  OrderType,
  PaymentStatus,
  Prisma,
} from "@prisma/client";
import Razorpay from "razorpay";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { BusinessSettingsService } from "../business/business-settings.service";
import { PrismaService } from "../prisma/prisma.service";
import { canTransitionOrder } from "./order-state";
import { CreateOrderDto } from "./orders.dto";

interface PricedLine {
  menuItemId: string;
  quantity: number;
  variantId: string | null;
  variantLabel: string | null;
  unitPricePaise: number;
  addons: Array<{ name: string; pricePaise: number }>;
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function readField(value: unknown, key: string): unknown {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    !(key in value)
  ) {
    return undefined;
  }
  return Reflect.get(value, key);
}

function signatureMatches(expected: string, provided: string): boolean {
  if (!/^[\da-f]{64}$/i.test(expected) || !/^[\da-f]{64}$/i.test(provided)) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(expected, "hex"),
    Buffer.from(provided, "hex"),
  );
}

function razorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const requiredPrefix =
    process.env.NODE_ENV === "production" ? "rzp_live_" : "rzp_test_";
  if (!keyId || !keySecret || !keyId.startsWith(requiredPrefix)) {
    throw new ServiceUnavailableException({
      code: "PAYMENTS_NOT_CONFIGURED",
      message: `Configure ${process.env.NODE_ENV === "production" ? "live" : "sandbox"} Razorpay credentials before enabling checkout`,
    });
  }
  return { keyId, keySecret };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: BusinessSettingsService,
  ) {}

  async createOrder(body: CreateOrderDto) {
    const config = await this.settings.checkoutConfiguration();
    const credentials = razorpayCredentials();
    if (body.type === OrderType.LOCAL_DELIVERY) {
      if (!config.deliveryEnabled || !body.deliveryAddress) {
        throw new BadRequestException({ code: "DELIVERY_NOT_AVAILABLE" });
      }
      if (
        !config.deliveryPostalCodes.includes(
          body.deliveryAddress.postalCode.trim().toUpperCase(),
        )
      ) {
        throw new BadRequestException({ code: "DELIVERY_AREA_NOT_SUPPORTED" });
      }
    } else if (body.deliveryAddress) {
      throw new BadRequestException({ code: "DELIVERY_ADDRESS_NOT_ALLOWED" });
    }

    const trackingToken = randomBytes(32).toString("base64url");
    const orderNumber = `COZY-${randomBytes(6).toString("hex").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 15 * 60_000);
    const result = await this.prisma.$transaction(
      async (transaction) => {
        const ids = [...new Set(body.items.map((item) => item.menuItemId))];
        const products = await transaction.menuItem.findMany({
          where: { id: { in: ids }, isActive: true },
          include: {
            variants: true,
            allowedAddons: { include: { addon: true } },
          },
        });
        if (products.length !== ids.length) {
          throw new BadRequestException({ code: "MENU_ITEM_UNAVAILABLE" });
        }

        const pricedLines: PricedLine[] = body.items.map((requested) => {
          const product = products.find((entry) => entry.id === requested.menuItemId);
          if (!product || !product.inStock) {
            throw new ConflictException({
              code: "MENU_ITEM_OUT_OF_STOCK",
              menuItemId: requested.menuItemId,
            });
          }
          const variant = requested.variantId
            ? product.variants.find(
                (entry) =>
                  entry.id === requested.variantId && entry.isActive,
              )
            : undefined;
          if (requested.variantId && !variant) {
            throw new BadRequestException({ code: "INVALID_PRODUCT_VARIANT" });
          }
          const allowedAddons = product.allowedAddons.map((entry) => entry.addon);
          const addons = (requested.addonIds ?? []).map((addonId) => {
            const addon = allowedAddons.find((entry) => entry.id === addonId);
            if (!addon || !addon.inStock) {
              throw new BadRequestException({ code: "INVALID_PRODUCT_ADDON" });
            }
            return { name: addon.name, pricePaise: addon.pricePaise };
          });
          const unitPricePaise =
            product.basePricePaise +
            (variant?.priceDelta ?? 0) +
            addons.reduce((sum, addon) => sum + addon.pricePaise, 0);
          return {
            menuItemId: product.id,
            quantity: requested.quantity,
            variantId: variant?.id ?? null,
            variantLabel: variant?.label ?? null,
            unitPricePaise,
            addons,
          };
        });

        const subtotalPaise = pricedLines.reduce(
          (sum, line) => sum + line.unitPricePaise * line.quantity,
          0,
        );
        if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise <= 0) {
          throw new BadRequestException({ code: "ORDER_TOTAL_INVALID" });
        }

        let couponId: string | null = null;
        let discountPaise = 0;
        if (body.couponCode) {
          const code = body.couponCode.trim().toUpperCase();
          await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${code}))`;
          const coupon = await transaction.coupon.findUnique({
            where: { code },
          });
          const now = new Date();
          if (
            !coupon ||
            !coupon.isActive ||
            (coupon.startsAt && coupon.startsAt > now) ||
            (coupon.expiresAt && coupon.expiresAt <= now) ||
            subtotalPaise < coupon.minimumSubtotal
          ) {
            throw new BadRequestException({ code: "COUPON_INVALID" });
          }
          if (coupon.usageLimit !== null) {
            const pendingReservations = await transaction.couponRedemption.count({
              where: {
                couponId: coupon.id,
                status: CouponRedemptionStatus.PENDING,
                order: { expiresAt: { gt: now } },
              },
            });
            if (coupon.usageCount + pendingReservations >= coupon.usageLimit) {
              throw new ConflictException({ code: "COUPON_USAGE_LIMIT_REACHED" });
            }
          }
          if (coupon.discountPercent !== null) {
            if (
              !Number.isInteger(coupon.discountPercent) ||
              coupon.discountPercent < 1 ||
              coupon.discountPercent > 100
            ) {
              throw new BadRequestException({ code: "COUPON_CONFIGURATION_INVALID" });
            }
            discountPaise = Math.floor(
              (subtotalPaise * coupon.discountPercent) / 100,
            );
          } else if (coupon.discountPaise !== null) {
            discountPaise = coupon.discountPaise;
          } else {
            throw new BadRequestException({ code: "COUPON_CONFIGURATION_INVALID" });
          }
          if (coupon.maximumDiscount !== null) {
            discountPaise = Math.min(discountPaise, coupon.maximumDiscount);
          }
          discountPaise = Math.min(discountPaise, subtotalPaise);
          couponId = coupon.id;
        }

        const taxableAmount = subtotalPaise - discountPaise;
        const taxPaise = Math.round(
          (taxableAmount * config.taxBasisPoints) / 10_000,
        );
        const deliveryFeePaise =
          body.type === OrderType.LOCAL_DELIVERY
            ? config.deliveryFeePaise
            : 0;
        const totalPaise = taxableAmount + taxPaise + deliveryFeePaise;
        if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
          throw new BadRequestException({ code: "ORDER_TOTAL_INVALID" });
        }

        const order = await transaction.order.create({
          data: {
            orderNumber,
            type: body.type,
            status: OrderStatus.PENDING_PAYMENT,
            paymentStatus: PaymentStatus.PENDING,
            currency: config.currency,
            customerName: body.customerName.trim(),
            customerPhone: body.customerPhone.trim(),
            customerEmail: body.customerEmail?.trim().toLowerCase(),
            deliveryAddress: body.deliveryAddress
              ? {
                  line1: body.deliveryAddress.line1,
                  line2: body.deliveryAddress.line2,
                  city: body.deliveryAddress.city,
                  postalCode: body.deliveryAddress.postalCode,
                  instructions: body.deliveryAddress.instructions,
                }
              : undefined,
            subtotalPaise,
            taxPaise,
            deliveryFeePaise,
            discountPaise,
            totalPaise,
            couponId,
            couponCode: body.couponCode?.trim().toUpperCase(),
            trackingTokenHash: sha256(trackingToken),
            expiresAt,
            items: {
              create: pricedLines.map((line) => ({
                menuItemId: line.menuItemId,
                variantId: line.variantId,
                variantLabel: line.variantLabel,
                quantity: line.quantity,
                unitPricePaise: line.unitPricePaise,
                addonsSnapshot: line.addons,
              })),
            },
          },
          select: {
            id: true,
            orderNumber: true,
            totalPaise: true,
            currency: true,
          },
        });
        if (couponId) {
          await transaction.couponRedemption.create({
            data: { couponId, orderId: order.id },
          });
        }
        await transaction.paymentAttempt.create({
          data: {
            orderId: order.id,
            amountPaise: totalPaise,
            currency: config.currency,
          },
        });
        await transaction.orderStatusEvent.create({
          data: { orderId: order.id, to: OrderStatus.PENDING_PAYMENT },
        });
        await transaction.auditLog.create({
          data: {
            action: "order.created",
            entity: "order",
            entityId: order.id,
            details: { type: body.type, lineCount: pricedLines.length },
          },
        });
        return order;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    try {
      const gateway = new Razorpay({
        key_id: credentials.keyId,
        key_secret: credentials.keySecret,
      });
      const providerOrder = await gateway.orders.create({
        amount: result.totalPaise,
        currency: result.currency,
        receipt: result.orderNumber,
      });
      await this.prisma.$transaction(async (transaction) => {
        await transaction.order.update({
          where: { id: result.id },
          data: { razorpayOrderId: providerOrder.id },
        });
        await transaction.paymentAttempt.updateMany({
          where: { orderId: result.id, status: PaymentStatus.PENDING },
          data: { providerOrderId: providerOrder.id },
        });
      });
      return {
        orderNumber: result.orderNumber,
        trackingToken,
        amountPaise: result.totalPaise,
        currency: result.currency,
        payment: {
          provider: "RAZORPAY",
          keyId: credentials.keyId,
          orderId: providerOrder.id,
        },
      };
    } catch (error) {
      console.error("Razorpay order creation failed", error);
      await this.markPaymentSetupFailed(result.id);
      throw new BadGatewayException({
        code: "PAYMENT_ORDER_CREATION_FAILED",
        message: "Payment could not be initialized. Please try again.",
      });
    }
  }

  private async markPaymentSetupFailed(orderId: string): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.PAYMENT_FAILED,
          paymentStatus: PaymentStatus.FAILED,
        },
      });
      await transaction.paymentAttempt.updateMany({
        where: { orderId, status: PaymentStatus.PENDING },
        data: { status: PaymentStatus.FAILED, failureCode: "SETUP_FAILED" },
      });
      await transaction.couponRedemption.updateMany({
        where: { orderId, status: CouponRedemptionStatus.PENDING },
        data: { status: CouponRedemptionStatus.RELEASED },
      });
      await transaction.orderStatusEvent.create({
        data: {
          orderId,
          from: OrderStatus.PENDING_PAYMENT,
          to: OrderStatus.PAYMENT_FAILED,
          reason: "Payment provider initialization failed",
        },
      });
    });
  }

  async track(orderNumber: string, token: string) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        currency: true,
        createdAt: true,
        trackingTokenHash: true,
        items: {
          select: {
            quantity: true,
            variantLabel: true,
            unitPricePaise: true,
            menuItem: { select: { name: true } },
          },
        },
      },
    });
    if (!order || !signatureMatches(order.trackingTokenHash, sha256(token))) {
      throw new NotFoundException({ code: "ORDER_NOT_FOUND" });
    }

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      currency: order.currency,
      createdAt: order.createdAt,
      items: order.items,
    };
  }

  listOrders() {
    return this.prisma.order.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        type: true,
        status: true,
        paymentStatus: true,
        totalPaise: true,
        currency: true,
        createdAt: true,
        items: {
          select: {
            quantity: true,
            variantLabel: true,
            menuItem: { select: { name: true } },
          },
        },
      },
    });
  }

  async advanceStatus(
    orderId: string,
    nextStatus: OrderStatus,
    actorId: string,
    reason?: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const order = await transaction.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundException({ code: "ORDER_NOT_FOUND" });
      if (!canTransitionOrder(order.status, nextStatus)) {
        throw new ConflictException({ code: "ORDER_TRANSITION_NOT_ALLOWED" });
      }
      const updated = await transaction.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
        select: { id: true, orderNumber: true, status: true },
      });
      await transaction.orderStatusEvent.create({
        data: {
          orderId,
          from: order.status,
          to: nextStatus,
          actorId,
          reason,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId,
          action: "order.status_changed",
          entity: "order",
          entityId: orderId,
          details: { from: order.status, to: nextStatus },
        },
      });
      return updated;
    });
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined, payload: unknown) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || !signature) {
      throw new ServiceUnavailableException({ code: "WEBHOOK_NOT_CONFIGURED" });
    }
    const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
    if (!signatureMatches(expected, signature)) {
      throw new BadRequestException({ code: "PAYMENT_SIGNATURE_INVALID" });
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new BadRequestException({ code: "WEBHOOK_PAYLOAD_INVALID" });
    }
    const eventType = readField(payload, "event");
    const createdAt = readField(payload, "created_at");
    const payloadData = readField(payload, "payload");
    if (
      typeof eventType !== "string" ||
      typeof createdAt !== "number" ||
      !payloadData ||
      typeof payloadData !== "object" ||
      Array.isArray(payloadData)
    ) {
      throw new BadRequestException({ code: "WEBHOOK_PAYLOAD_INVALID" });
    }
    const paymentContainer = readField(payloadData, "payment");
    if (
      !paymentContainer ||
      typeof paymentContainer !== "object" ||
      Array.isArray(paymentContainer)
    ) {
      throw new BadRequestException({ code: "WEBHOOK_PAYLOAD_INVALID" });
    }
    const paymentEntity = readField(paymentContainer, "entity");
    if (!paymentEntity || typeof paymentEntity !== "object" || Array.isArray(paymentEntity)) {
      throw new BadRequestException({ code: "WEBHOOK_PAYLOAD_INVALID" });
    }
    const paymentId = readField(paymentEntity, "id");
    const providerOrderId = readField(paymentEntity, "order_id");
    const paymentAmount = readField(paymentEntity, "amount");
    const paymentCurrency = readField(paymentEntity, "currency");
    if (
      typeof paymentId !== "string" ||
      typeof providerOrderId !== "string" ||
      typeof paymentAmount !== "number" ||
      typeof paymentCurrency !== "string"
    ) {
      throw new BadRequestException({ code: "WEBHOOK_PAYLOAD_INVALID" });
    }

    const providerEventId = `${eventType}:${paymentId}:${createdAt}`;
    const payloadHash = sha256(rawBody.toString("utf8"));
    try {
      return await this.prisma.$transaction(async (transaction) => {
        await transaction.paymentWebhookEvent.create({
          data: {
            provider: "RAZORPAY",
            providerEventId,
            eventType,
            payloadHash,
          },
        });
        const attempt = await transaction.paymentAttempt.findUnique({
          where: { providerOrderId },
        });
        if (!attempt) throw new NotFoundException({ code: "PAYMENT_ORDER_NOT_FOUND" });
        const order = await transaction.order.findUnique({
          where: { id: attempt.orderId },
        });
        if (!order) throw new NotFoundException({ code: "ORDER_NOT_FOUND" });
        if (
          attempt.amountPaise !== paymentAmount ||
          attempt.currency !== paymentCurrency ||
          order.totalPaise !== paymentAmount ||
          order.currency !== paymentCurrency
        ) {
          throw new ConflictException({ code: "PAYMENT_AMOUNT_MISMATCH" });
        }

        if (eventType === "payment.captured") {
          if (attempt.status !== PaymentStatus.CAPTURED) {
            if (
              order.status !== OrderStatus.PENDING_PAYMENT &&
              order.status !== OrderStatus.PAYMENT_FAILED
            ) {
              throw new ConflictException({ code: "PAYMENT_STATE_MISMATCH" });
            }
            const previousStatus = order.status;
            await transaction.paymentAttempt.update({
              where: { id: attempt.id },
              data: {
                status: PaymentStatus.CAPTURED,
                providerPaymentId: paymentId,
              },
            });
            await transaction.order.update({
              where: { id: attempt.orderId },
              data: {
                status: OrderStatus.PLACED,
                paymentStatus: PaymentStatus.CAPTURED,
                razorpayPaymentId: paymentId,
              },
            });
            await transaction.orderStatusEvent.create({
              data: {
                orderId: attempt.orderId,
                from: previousStatus,
                to: OrderStatus.PLACED,
                reason: "Verified payment webhook",
              },
            });
            await transaction.auditLog.create({
              data: {
                action: "payment.captured",
                entity: "order",
                entityId: attempt.orderId,
                details: { provider: "RAZORPAY", paymentId },
              },
            });
            if (order.couponId) {
              const redemption = await transaction.couponRedemption.findUnique({
                where: { orderId: attempt.orderId },
              });
              if (redemption?.status === CouponRedemptionStatus.PENDING) {
                await transaction.couponRedemption.update({
                  where: { id: redemption.id },
                  data: { status: CouponRedemptionStatus.APPLIED },
                });
                await transaction.coupon.update({
                  where: { id: order.couponId },
                  data: { usageCount: { increment: 1 } },
                });
              }
            }
          }
        } else if (eventType === "payment.failed") {
          if (attempt.status !== PaymentStatus.CAPTURED) {
            const previousStatus = order.status;
            await transaction.paymentAttempt.update({
              where: { id: attempt.id },
              data: {
                status: PaymentStatus.FAILED,
                providerPaymentId: paymentId,
              },
            });
            await transaction.order.update({
              where: { id: attempt.orderId },
              data: {
                status: OrderStatus.PAYMENT_FAILED,
                paymentStatus: PaymentStatus.FAILED,
                razorpayPaymentId: paymentId,
              },
            });
            await transaction.couponRedemption.updateMany({
              where: {
                orderId: attempt.orderId,
                status: CouponRedemptionStatus.PENDING,
              },
              data: { status: CouponRedemptionStatus.RELEASED },
            });
            await transaction.orderStatusEvent.create({
              data: {
                orderId: attempt.orderId,
                from: previousStatus,
                to: OrderStatus.PAYMENT_FAILED,
                reason: "Verified payment failure webhook",
              },
            });
            await transaction.auditLog.create({
              data: {
                action: "payment.failed",
                entity: "order",
                entityId: attempt.orderId,
                details: { provider: "RAZORPAY", paymentId },
              },
            });
          }
        }
        await transaction.paymentWebhookEvent.update({
          where: { providerEventId },
          data: { processedAt: new Date() },
        });
        return { received: true, eventType };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return { received: true, duplicate: true };
      }
      throw error;
    }
  }
}
