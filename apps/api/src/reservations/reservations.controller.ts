import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Prisma, ReservationStatus } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { PrismaService } from "../prisma/prisma.service";
import { BusinessSettingsService } from "../business/business-settings.service";
import { Throttle } from "@nestjs/throttler";
import { CreateReservationDto, hasExplicitTimezone } from "./reservation.dto";
import { wouldExceedReservationCapacity } from "./capacity";
import { ReservationStatusDto } from "./reservation-status.dto";
import {
  CreateSeatingZoneDto,
  UpdateSeatingZoneDto,
} from "./seating-zone.dto";

const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = [
  ReservationStatus.PENDING,
  ReservationStatus.CONFIRMED,
  ReservationStatus.SEATED,
];

@Controller("reservations")
export class ReservationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: BusinessSettingsService,
  ) {}

  @Get("zones")
  getZones() {
    return this.prisma.seatingZone.findMany({
      where: { isActive: true },
      select: { id: true, name: true, description: true, capacity: true },
      orderBy: { name: "asc" },
    });
  }

  @Get("zones/manage")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("reservations.zones.write")
  listManageableZones() {
    return this.prisma.seatingZone.findMany({
      orderBy: { name: "asc" },
    });
  }

  @Post("zones")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("reservations.zones.write")
  async createZone(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateSeatingZoneDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const zone = await transaction.seatingZone.create({
        data: {
          name: body.name.trim(),
          description: body.description.trim(),
          capacity: body.capacity,
          dioramaKey: body.dioramaKey.trim(),
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "reservation.zone_created",
          entity: "seatingZone",
          entityId: zone.id,
          details: { capacity: zone.capacity },
        },
      });
      return zone;
    });
  }

  @Patch("zones/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("reservations.zones.write")
  async updateZone(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: UpdateSeatingZoneDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.seatingZone.findUnique({
        where: { id },
        select: { id: true, capacity: true, isActive: true },
      });
      if (!current) throw new NotFoundException({ code: "SEATING_ZONE_NOT_FOUND" });
      const capacityReduced =
        body.capacity !== undefined && body.capacity < current.capacity;
      const deactivated = body.isActive === false && current.isActive;
      if (capacityReduced || deactivated) {
        const activeReservations = await transaction.reservation.count({
          where: {
            zoneId: id,
            slotEnd: { gt: new Date() },
            status: {
              in: [
                ReservationStatus.PENDING,
                ReservationStatus.CONFIRMED,
                ReservationStatus.SEATED,
              ],
            },
          },
        });
        if (activeReservations > 0) {
          throw new ConflictException({
            code: "ZONE_HAS_ACTIVE_RESERVATIONS",
          });
        }
      }

      const zone = await transaction.seatingZone.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name.trim() } : {}),
          ...(body.description !== undefined
            ? { description: body.description.trim() }
            : {}),
          ...(body.capacity !== undefined ? { capacity: body.capacity } : {}),
          ...(body.dioramaKey !== undefined
            ? { dioramaKey: body.dioramaKey.trim() }
            : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "reservation.zone_updated",
          entity: "seatingZone",
          entityId: id,
          details: {
            capacity: zone.capacity,
            isActive: zone.isActive,
          },
        },
      });
      return zone;
    });
  }

  @Get()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("reservations.manage")
  list() {
    return this.prisma.reservation.findMany({
      take: 100,
      orderBy: { slotStart: "asc" },
      select: {
        id: true,
        bookingCode: true,
        customerName: true,
        customerPhone: true,
        partySize: true,
        slotStart: true,
        slotEnd: true,
        status: true,
        zone: { select: { name: true } },
      },
    });
  }

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async create(@Body() body: CreateReservationDto) {
    if (!hasExplicitTimezone(body.slotStart)) {
      throw new BadRequestException({ code: "TIMEZONE_REQUIRED" });
    }
    const start = new Date(body.slotStart);
    if (!Number.isFinite(start.getTime()) || start <= new Date()) {
      throw new BadRequestException({ code: "RESERVATION_TIME_INVALID" });
    }

    const durationMinutes = await this.settings.reservationDurationMinutes();
    const end = new Date(start.getTime() + durationMinutes * 60_000);
    if (!(await this.settings.reservationFitsOpeningHours(start, end))) {
      throw new ConflictException({ code: "OUTSIDE_OPENING_HOURS" });
    }
    const bookingCode = `COZY-${randomBytes(4).toString("hex").toUpperCase()}`;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${body.zoneId}))`;
          const zone = await transaction.seatingZone.findFirst({
            where: { id: body.zoneId, isActive: true },
            select: { id: true, capacity: true },
          });
          if (!zone) throw new NotFoundException({ code: "SEATING_ZONE_NOT_FOUND" });
          if (body.partySize > zone.capacity) {
            throw new ConflictException({ code: "PARTY_EXCEEDS_ZONE_CAPACITY" });
          }

          const existing = await transaction.reservation.findMany({
            where: {
              zoneId: zone.id,
              status: { in: ACTIVE_RESERVATION_STATUSES },
              slotStart: { lt: end },
              slotEnd: { gt: start },
            },
            select: { partySize: true, slotStart: true, slotEnd: true },
          });
          if (
            wouldExceedReservationCapacity(
              zone.capacity,
              body.partySize,
              start,
              end,
              existing,
            )
          ) {
            throw new ConflictException({ code: "RESERVATION_CAPACITY_EXCEEDED" });
          }

          const reservation = await transaction.reservation.create({
            data: {
              bookingCode,
              zoneId: zone.id,
              customerName: body.customerName.trim(),
              customerPhone: body.customerPhone.trim(),
              partySize: body.partySize,
              slotStart: start,
              slotEnd: end,
              notes: body.notes?.trim() || null,
              status: ReservationStatus.PENDING,
            },
            select: {
              bookingCode: true,
              status: true,
              slotStart: true,
              slotEnd: true,
            },
          });
          await transaction.auditLog.create({
            data: {
              action: "reservation.created",
              entity: "reservation",
              entityId: reservation.bookingCode,
              details: { zoneId: zone.id, partySize: body.partySize },
            },
          });
          return reservation;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        throw new ConflictException({ code: "RESERVATION_RETRY_REQUIRED" });
      }
      throw error;
    }
  }

  @Patch(":id/status")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("reservations.manage")
  async updateStatus(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: ReservationStatusDto,
  ) {
    const allowedTransitions: Partial<
      Record<ReservationStatus, readonly ReservationStatus[]>
    > = {
      PENDING: [ReservationStatus.CONFIRMED, ReservationStatus.CANCELLED],
      CONFIRMED: [ReservationStatus.SEATED, ReservationStatus.CANCELLED],
      SEATED: [ReservationStatus.COMPLETED],
    };
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.reservation.findUnique({
        where: { id },
        select: { id: true, status: true, bookingCode: true },
      });
      if (!current) throw new NotFoundException({ code: "RESERVATION_NOT_FOUND" });
      if (!allowedTransitions[current.status]?.includes(body.status)) {
        throw new ConflictException({ code: "RESERVATION_TRANSITION_NOT_ALLOWED" });
      }
      const reservation = await transaction.reservation.update({
        where: { id },
        data: { status: body.status },
        select: { id: true, bookingCode: true, status: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "reservation.status_changed",
          entity: "reservation",
          entityId: id,
          details: { from: current.status, to: body.status },
        },
      });
      return reservation;
    });
  }
}
