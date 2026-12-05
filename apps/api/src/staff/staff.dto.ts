import { StaffRole } from "@prisma/client";
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { STAFF_PERMISSIONS } from "../auth/permissions";

export class CreateStaffDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MaxLength(100)
  displayName!: string;

  @IsString()
  @MinLength(14)
  password!: string;

  @IsEnum(StaffRole)
  role!: StaffRole;
}

export class SetStaffRoleDto {
  @IsEnum(StaffRole)
  role!: StaffRole;
}

export class SetPermissionOverrideDto {
  @IsString()
  @IsIn([...STAFF_PERMISSIONS])
  permission!: string;

  @IsBoolean()
  allowed!: boolean;
}
