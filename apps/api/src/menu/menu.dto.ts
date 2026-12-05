import { ProductType } from "@prisma/client";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from "class-validator";

export class CategoryDto {
  @IsString()
  @MaxLength(80)
  @Matches(/\S/)
  name!: string;

  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class MenuItemDto {
  @IsString()
  categoryId!: string;

  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  name!: string;

  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @IsString()
  @MaxLength(2000)
  @Matches(/\S/)
  description!: string;

  @IsEnum(ProductType)
  type!: ProductType;

  @IsInt()
  @Min(0)
  basePricePaise!: number;

  @IsBoolean()
  isVeg!: boolean;

  @IsString()
  @MaxLength(2048)
  imageUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  modelGlbUrl?: string;

  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AvailabilityDto {
  @IsBoolean()
  inStock!: boolean;
}

export class ItemVariantDto {
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  label!: string;

  @IsInt()
  @Min(0)
  priceDelta!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AddonDto {
  @IsString()
  @MaxLength(100)
  @Matches(/\S/)
  name!: string;

  @IsInt()
  @Min(0)
  pricePaise!: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  meshKey?: string;

  @IsOptional()
  @IsBoolean()
  inStock?: boolean;
}
