import { Module } from "@nestjs/common";
import { BusinessModule } from "../business/business.module";
import { ReservationsController } from "./reservations.controller";

@Module({
  imports: [BusinessModule],
  controllers: [ReservationsController],
})
export class ReservationsModule {}
