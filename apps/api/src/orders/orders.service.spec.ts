import { BadRequestException } from "@nestjs/common";
import { OrderType } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BusinessSettingsService } from "../business/business-settings.service";
import { PrismaService } from "../prisma/prisma.service";
import { OrdersService } from "./orders.service";

describe("OrdersService product pricing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a variant that staff have deactivated", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "test-secret");

    const transaction = {
      menuItem: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "menu-item",
            inStock: true,
            basePricePaise: 500,
            variants: [
              {
                id: "inactive-variant",
                label: "Previously offered size",
                priceDelta: 100,
                isActive: false,
              },
            ],
            allowedAddons: [],
          },
        ]),
      },
    };
    const prisma = {
      $transaction: vi.fn((callback: (client: typeof transaction) => unknown) =>
        callback(transaction),
      ),
    } as unknown as PrismaService;
    const settings = {
      checkoutConfiguration: vi.fn().mockResolvedValue({
        currency: "INR",
        taxBasisPoints: 0,
        deliveryFeePaise: 0,
        deliveryEnabled: false,
        deliveryPostalCodes: [],
      }),
    } as unknown as BusinessSettingsService;
    const service = new OrdersService(prisma, settings);

    await expect(
      service.createOrder({
        type: OrderType.PICKUP,
        customerName: "Test customer",
        customerPhone: "1234567890",
        items: [
          {
            menuItemId: "menu-item",
            quantity: 1,
            variantId: "inactive-variant",
          },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });
});
