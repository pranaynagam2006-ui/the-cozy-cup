import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash, timingSafeEqual } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedRequest } from "./auth.types";

const SESSION_COOKIE = "cozy_staff_session";

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function constantTimeHexEquals(left: string, right: string): boolean {
  if (!/^[\da-f]{64}$/i.test(left) || !/^[\da-f]{64}$/i.test(right)) {
    return false;
  }
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

function readCookie(header: string | string[] | undefined, name: string): string | undefined {
  const rawHeader = Array.isArray(header) ? header.join(";") : header;
  if (!rawHeader) return undefined;
  for (const part of rawHeader.split(";")) {
    const [key, ...valueParts] = part.trim().split("=");
    if (key === name) return valueParts.join("=");
  }
  return undefined;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawToken = readCookie(request.headers.cookie, SESSION_COOKIE);
    if (!rawToken) throw new UnauthorizedException({ code: "AUTH_REQUIRED" });

    const session = await this.prisma.staffSession.findUnique({
      where: { tokenHash: hash(rawToken) },
      include: { staffUser: true },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.staffUser.isActive
    ) {
      throw new UnauthorizedException({ code: "SESSION_INVALID" });
    }

    if (!["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase())) {
      const csrf = request.headers["x-csrf-token"];
      const csrfValue = Array.isArray(csrf) ? csrf[0] : csrf;
      if (!csrfValue || !constantTimeHexEquals(hash(csrfValue), session.csrfTokenHash)) {
        throw new UnauthorizedException({ code: "CSRF_TOKEN_INVALID" });
      }
    }

    request.staff = {
      id: session.staffUser.id,
      email: session.staffUser.email,
      displayName: session.staffUser.displayName,
      role: session.staffUser.role,
    };
    request.staffSession = {
      id: session.id,
      csrfTokenHash: session.csrfTokenHash,
    };
    return true;
  }
}
