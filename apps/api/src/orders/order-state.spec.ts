import { describe, expect, it } from "vitest";
import { OrderStatus } from "@prisma/client";
import { canTransitionOrder } from "./order-state";

describe("order state transitions", () => {
  it("accepts only the next lifecycle state", () => {
    expect(
      canTransitionOrder(OrderStatus.PLACED, OrderStatus.ACCEPTED),
    ).toBe(true);
    expect(
      canTransitionOrder(OrderStatus.PLACED, OrderStatus.COMPLETED),
    ).toBe(false);
    expect(
      canTransitionOrder(OrderStatus.PENDING_PAYMENT, OrderStatus.ACCEPTED),
    ).toBe(false);
  });

  it("does not allow reopening a completed order", () => {
    expect(
      canTransitionOrder(OrderStatus.COMPLETED, OrderStatus.PREPARING),
    ).toBe(false);
  });
});
