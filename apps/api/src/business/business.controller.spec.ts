import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { BusinessController } from "./business.controller";
import { PrismaService } from "../prisma/prisma.service";

describe("BusinessController delivery settings", () => {
  it("does not enable delivery without an existing postal-code allowlist", async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const prisma = {
      businessSetting: { findUnique },
    } as unknown as PrismaService;
    const controller = new BusinessController(prisma);

    await expect(
      controller.updateSettings(
        { staff: { id: "owner-id" } } as never,
        { deliveryEnabled: true },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findUnique).toHaveBeenCalledWith({
      where: { key: "checkout.deliveryPostalCodes" },
      select: { value: true },
    });
  });

  it("rejects an empty allowlist when enabling delivery", async () => {
    const prisma = {
      businessSetting: { findUnique: vi.fn() },
    } as unknown as PrismaService;
    const controller = new BusinessController(prisma);

    await expect(
      controller.updateSettings(
        { staff: { id: "owner-id" } } as never,
        { deliveryEnabled: true, deliveryPostalCodes: [] },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.businessSetting.findUnique).not.toHaveBeenCalled();
  });

  it("prevents changing currency after priced business data exists", async () => {
    const transaction = {
      businessSetting: {
        findUnique: vi.fn().mockResolvedValue({ value: "INR" }),
      },
      order: { count: vi.fn().mockResolvedValue(0) },
      menuItem: { count: vi.fn().mockResolvedValue(1) },
      coupon: { count: vi.fn().mockResolvedValue(0) },
    };
    const prisma = {
      $transaction: vi.fn((callback: (client: typeof transaction) => unknown) =>
        callback(transaction),
      ),
    } as unknown as PrismaService;
    const controller = new BusinessController(prisma);

    await expect(
      controller.updateSettings(
        { staff: { id: "owner-id" } } as never,
        { currency: "USD" },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
