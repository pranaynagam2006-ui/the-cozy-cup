import { ReservationStatus } from "@prisma/client";
import { IsEnum } from "class-validator";

export class ReservationStatusDto {
  @IsEnum(ReservationStatus)
  status!: ReservationStatus;
}
