import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateSeatingZoneDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsString()
  @MaxLength(500)
  description!: string;

  @IsInt()
  @Min(1)
  @Max(500)
  capacity!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  dioramaKey!: string;
}

export class UpdateSeatingZoneDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  capacity?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  dioramaKey?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
