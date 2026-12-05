import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from "class-validator";

export class CreateReservationDto {
  @IsString()
  zoneId!: string;

  @IsString()
  @MaxLength(100)
  customerName!: string;

  @IsString()
  @Matches(/^[+0-9()\-\s]{6,24}$/)
  customerPhone!: string;

  @IsInt()
  @Min(1)
  partySize!: number;

  @IsDateString({ strict: true })
  slotStart!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export function hasExplicitTimezone(value: string): boolean {
  return /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
}
