import { StaffRole } from "@prisma/client";

export const STAFF_PERMISSIONS = [
  "analytics.read",
  "business.settings.write",
  "coupons.write",
  "menu.availability.write",
  "menu.price.write",
  "menu.write",
  "media.write",
  "orders.read",
  "orders.status.advance",
  "reservations.manage",
  "reservations.zones.write",
  "staff.manage",
] as const;

export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<StaffRole, ReadonlySet<StaffPermission>> = {
  OWNER: new Set(STAFF_PERMISSIONS),
  MANAGER: new Set([
    "analytics.read",
    "business.settings.write",
    "coupons.write",
    "menu.availability.write",
    "menu.price.write",
    "menu.write",
    "media.write",
    "orders.read",
    "orders.status.advance",
    "reservations.manage",
    "reservations.zones.write",
  ]),
  BARISTA: new Set([
    "menu.availability.write",
    "orders.read",
    "orders.status.advance",
  ]),
  FRONT_OF_HOUSE: new Set(["orders.read", "reservations.manage"]),
};

export function hasStaffPermission(
  role: StaffRole,
  permission: StaffPermission,
  override?: boolean,
): boolean {
  return override ?? ROLE_PERMISSIONS[role].has(permission);
}
