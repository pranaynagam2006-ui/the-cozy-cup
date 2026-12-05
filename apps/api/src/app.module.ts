import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { HealthController } from "./health/health.controller";
import { AuthModule } from "./auth/auth.module";
import { PrismaModule } from "./prisma/prisma.module";
import { MenuModule } from "./menu/menu.module";
import { StaffModule } from "./staff/staff.module";
import { ReservationsModule } from "./reservations/reservations.module";
import { BusinessModule } from "./business/business.module";
import { OrdersModule } from "./orders/orders.module";
import { CouponsModule } from "./coupons/coupons.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { MediaModule } from "./media/media.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    MenuModule,
    StaffModule,
    ReservationsModule,
    BusinessModule,
    OrdersModule,
    CouponsModule,
    AnalyticsModule,
    MediaModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
