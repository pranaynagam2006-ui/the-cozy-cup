import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CouponsController } from "./coupons.controller";

@Module({
  imports: [AuthModule],
  controllers: [CouponsController],
})
export class CouponsModule {}
