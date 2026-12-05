import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BusinessController } from "./business.controller";
import { PublicBusinessController } from "./public-business.controller";
import { BusinessSettingsService } from "./business-settings.service";

@Module({
  imports: [AuthModule],
  controllers: [BusinessController, PublicBusinessController],
  providers: [BusinessSettingsService],
  exports: [BusinessSettingsService],
})
export class BusinessModule {}
