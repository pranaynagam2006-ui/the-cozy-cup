import { Controller, Get, UseGuards } from "@nestjs/common";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { PrismaService } from "../prisma/prisma.service";

@Controller("analytics")
@UseGuards(SessionAuthGuard, PermissionsGuard)
@RequirePermission("analytics.read")
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("summary")
  async summary() {
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const [orderCount, capturedSales, statusCounts] = await Promise.all([
      this.prisma.order.count({
        where: { createdAt: { gte: since } },
      }),
      this.prisma.order.aggregate({
        where: {
          createdAt: { gte: since },
          paymentStatus: PaymentStatus.CAPTURED,
        },
        _sum: { totalPaise: true },
      }),
      this.prisma.order.groupBy({
        by: ["status"],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);
    return {
      periodDays: 30,
      orderCount,
      capturedSalesPaise: capturedSales._sum.totalPaise ?? 0,
      orderCountsByStatus: statusCounts.map((entry) => ({
        status: entry.status as OrderStatus,
        count: entry._count._all,
      })),
    };
  }
}
