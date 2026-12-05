import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Response } from "express";
import { Throttle } from "@nestjs/throttler";
import { LoginDto } from "./auth.dto";
import { AuthService } from "./auth.service";
import { AuthenticatedRequest } from "./auth.types";
import { SessionAuthGuard } from "./session-auth.guard";

const SESSION_COOKIE = "cozy_staff_session";
const CSRF_COOKIE = "cozy_staff_csrf";

function sessionCookie(value: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

function csrfCookie(value: string, maxAgeSeconds: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CSRF_COOKIE}=${encodeURIComponent(value)}; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(body.email, body.password);
    const maxAge = Math.max(
      0,
      Math.floor((result.expiresAt.getTime() - Date.now()) / 1000),
    );
    response.setHeader("Set-Cookie", [
      sessionCookie(result.sessionToken, maxAge),
      csrfCookie(result.csrfToken, maxAge),
    ]);
    return {
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
      staff: result.staff,
    };
  }

  @Get("me")
  @UseGuards(SessionAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return this.authService.getCurrentStaff(request.staff!.id);
  }

  @Post("logout")
  @UseGuards(SessionAuthGuard)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(request.staffSession!.id);
    response.setHeader("Set-Cookie", [
      sessionCookie("", 0),
      csrfCookie("", 0),
    ]);
    return { status: "ok" };
  }
}
