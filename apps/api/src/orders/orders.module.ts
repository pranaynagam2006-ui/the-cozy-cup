import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { AuthModule } from "../auth/auth.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";
import { PaymentsController } from "../payments/payments.controller";

@Module({
  imports: [BusinessModule, AuthModule],
  controllers: [OrdersController, PaymentsController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
