import {
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { StaffRole } from "@prisma/client";
import {
  createHash,
  randomBytes,
  scrypt as callbackScrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { PrismaService } from "../prisma/prisma.service";
import { hasStaffPermission, STAFF_PERMISSIONS } from "./permissions";

const scrypt = promisify(callbackScrypt);
const SESSION_HOURS = 8;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return (await scrypt(password, salt, 64)) as Buffer;
}

export async function hashStaffPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derivePassword(password, salt);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyStaffPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  const parts = encoded.split("$");
  const validFormat =
    parts.length === 3 &&
    parts[0] === "scrypt" &&
    /^[\da-f]{32}$/i.test(parts[1]) &&
    /^[\da-f]{128}$/i.test(parts[2]);
  const salt = validFormat ? Buffer.from(parts[1], "hex") : Buffer.alloc(16);
  const expected = validFormat ? Buffer.from(parts[2], "hex") : Buffer.alloc(64);
  const actual = await derivePassword(password, salt);
  return validFormat && timingSafeEqual(actual, expected);
}

export interface LoginResult {
  sessionToken: string;
  csrfToken: string;
  expiresAt: Date;
  staff: {
    id: string;
    email: string;
    displayName: string;
    role: StaffRole;
  };
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const staffUser = await this.prisma.staffUser.findUnique({
      where: { email: normalizedEmail },
    });
    const matches = await verifyStaffPassword(
      password,
      staffUser?.passwordHash ?? "",
    );
    if (!staffUser || !staffUser.isActive || !matches) {
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Email or password is incorrect",
      });
    }

    const sessionToken = randomBytes(32).toString("base64url");
    const csrfToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
    await this.prisma.staffSession.create({
      data: {
        tokenHash: sha256(sessionToken),
        csrfTokenHash: sha256(csrfToken),
        staffUserId: staffUser.id,
        expiresAt,
      },
    });

    return {
      sessionToken,
      csrfToken,
      expiresAt,
      staff: {
        id: staffUser.id,
        email: staffUser.email,
        displayName: staffUser.displayName,
        role: staffUser.role,
      },
    };
  }

  async getCurrentStaff(staffUserId: string) {
    const staffUser = await this.prisma.staffUser.findUniqueOrThrow({
      where: { id: staffUserId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        overrides: { select: { permission: true, allowed: true } },
      },
    });
    const overrides = new Map(
      staffUser.overrides.map((override) => [
        override.permission,
        override.allowed,
      ]),
    );
    return {
      staff: {
        id: staffUser.id,
        email: staffUser.email,
        displayName: staffUser.displayName,
        role: staffUser.role,
        permissions: STAFF_PERMISSIONS.filter((permission) =>
          hasStaffPermission(
            staffUser.role,
            permission,
            overrides.get(permission),
          ),
        ),
      },
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.staffSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }
}
