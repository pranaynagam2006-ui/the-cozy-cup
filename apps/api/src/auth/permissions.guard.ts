import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedRequest } from "./auth.types";
import { hasStaffPermission, StaffPermission } from "./permissions";
import { STAFF_PERMISSION_KEY } from "./require-permission.decorator";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissions = this.reflector.getAllAndOverride<StaffPermission[]>(
      STAFF_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!permissions?.length) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.staff) {
      throw new ForbiddenException({ code: "PERMISSION_DENIED" });
    }

    for (const permission of permissions) {
      const override = await this.prisma.staffPermissionOverride.findUnique({
        where: {
          staffUserId_permission: {
            staffUserId: request.staff.id,
            permission,
          },
        },
        select: { allowed: true },
      });
      if (!hasStaffPermission(request.staff.role, permission, override?.allowed)) {
        throw new ForbiddenException({ code: "PERMISSION_DENIED" });
      }
    }
    return true;
  }
}
