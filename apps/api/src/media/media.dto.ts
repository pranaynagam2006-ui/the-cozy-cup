import { IsEnum, IsInt, IsString, MaxLength, Min } from "class-validator";

export enum MediaUploadKind {
  PRODUCT_IMAGE = "PRODUCT_IMAGE",
  THREE_D_MODEL = "THREE_D_MODEL",
}

export class RequestUploadDto {
  @IsString()
  @MaxLength(120)
  fileName!: string;

  @IsString()
  @MaxLength(100)
  contentType!: string;

  @IsInt()
  @Min(1)
  sizeBytes!: number;

  @IsEnum(MediaUploadKind)
  kind!: MediaUploadKind;
}
