import {
  Body,
  Controller,
  ConflictException,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { hashStaffPassword } from "../auth/auth.service";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import {
  CreateStaffDto,
  SetPermissionOverrideDto,
  SetStaffRoleDto,
} from "./staff.dto";

@Controller("staff")
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class StaffController {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @RequirePermission("staff.manage")
  list() {
    return this.prisma.staffUser.findMany({
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
        overrides: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });
  }

  @Post()
  @RequirePermission("staff.manage")
  async create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateStaffDto,
  ) {
    const passwordHash = await hashStaffPassword(body.password);
    return this.prisma.$transaction(async (transaction) => {
      const staffUser = await transaction.staffUser.create({
        data: {
          email: body.email.trim().toLowerCase(),
          displayName: body.displayName.trim(),
          passwordHash,
          role: body.role,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          isActive: true,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "staff.created",
          entity: "staff",
          entityId: staffUser.id,
          details: { role: staffUser.role },
        },
      });
      return staffUser;
    });
  }

  @Patch(":id/role")
  @RequirePermission("staff.manage")
  async changeRole(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: SetStaffRoleDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const target = await transaction.staffUser.findUnique({ where: { id } });
      if (!target) throw new NotFoundException({ code: "STAFF_NOT_FOUND" });
      if (target.role === "OWNER" && body.role !== "OWNER" && target.isActive) {
        const activeOwners = await transaction.staffUser.count({
          where: { role: "OWNER", isActive: true },
        });
        if (activeOwners <= 1) {
          throw new ConflictException({ code: "LAST_OWNER_REQUIRED" });
        }
      }
      const updated = await transaction.staffUser.update({
        where: { id },
        data: { role: body.role },
        select: { id: true, email: true, displayName: true, role: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "staff.role_changed",
          entity: "staff",
          entityId: id,
          details: { from: target.role, to: body.role },
        },
      });
      return updated;
    });
  }

  @Patch(":id/permissions")
  @RequirePermission("staff.manage")
  async setPermissionOverride(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: SetPermissionOverrideDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const target = await transaction.staffUser.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!target) throw new NotFoundException({ code: "STAFF_NOT_FOUND" });
      const override = await transaction.staffPermissionOverride.upsert({
        where: {
          staffUserId_permission: {
            staffUserId: id,
            permission: body.permission,
          },
        },
        create: {
          staffUserId: id,
          permission: body.permission,
          allowed: body.allowed,
        },
        update: { allowed: body.allowed },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "staff.permission_override_changed",
          entity: "staff",
          entityId: id,
          details: {
            permission: body.permission,
            allowed: body.allowed,
          },
        },
      });
      return override;
    });
  }

  @Patch(":id/deactivate")
  @RequirePermission("staff.manage")
  async deactivate(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    if (request.staff!.id === id) {
      throw new ForbiddenException({ code: "CANNOT_DEACTIVATE_SELF" });
    }
    return this.prisma.$transaction(async (transaction) => {
      const target = await transaction.staffUser.findUnique({ where: { id } });
      if (!target) throw new NotFoundException({ code: "STAFF_NOT_FOUND" });
      if (target.role === "OWNER" && target.isActive) {
        const activeOwners = await transaction.staffUser.count({
          where: { role: "OWNER", isActive: true },
        });
        if (activeOwners <= 1) {
          throw new ConflictException({ code: "LAST_OWNER_REQUIRED" });
        }
      }
      const updated = await transaction.staffUser.update({
        where: { id },
        data: { isActive: false, sessions: { updateMany: { where: { revokedAt: null }, data: { revokedAt: new Date() } } } },
        select: { id: true, email: true, isActive: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "staff.deactivated",
          entity: "staff",
          entityId: id,
        },
      });
      return updated;
    });
  }
}
