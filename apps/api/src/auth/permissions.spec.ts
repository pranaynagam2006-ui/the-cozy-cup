import { describe, expect, it } from "vitest";
import { StaffRole } from "@prisma/client";
import { hasStaffPermission } from "./permissions";

describe("staff permissions", () => {
  it("limits baristas to operational order and availability actions", () => {
    expect(
      hasStaffPermission(StaffRole.BARISTA, "orders.status.advance"),
    ).toBe(true);
    expect(hasStaffPermission(StaffRole.BARISTA, "menu.price.write")).toBe(
      false,
    );
    expect(hasStaffPermission(StaffRole.BARISTA, "staff.manage")).toBe(false);
    expect(
      hasStaffPermission(StaffRole.FRONT_OF_HOUSE, "reservations.zones.write"),
    ).toBe(false);
  });

  it("lets a per-user override explicitly grant or deny a permission", () => {
    expect(
      hasStaffPermission(StaffRole.FRONT_OF_HOUSE, "menu.availability.write", true),
    ).toBe(true);
    expect(
      hasStaffPermission(StaffRole.MANAGER, "orders.read", false),
    ).toBe(false);
  });
});
