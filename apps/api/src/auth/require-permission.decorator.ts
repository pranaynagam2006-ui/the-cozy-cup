import { SetMetadata } from "@nestjs/common";
import { StaffPermission } from "./permissions";

export const STAFF_PERMISSION_KEY = "staffPermission";

export const RequirePermission = (...permissions: StaffPermission[]) =>
  SetMetadata(STAFF_PERMISSION_KEY, permissions);
