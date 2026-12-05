import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { OrderStatus } from "@prisma/client";
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { OrdersService } from "./orders.service";
import { CreateOrderDto } from "./orders.dto";

class AdvanceOrderDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  reason?: string;
}

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@Body() body: CreateOrderDto) {
    return this.orders.createOrder(body);
  }

  @Get(":orderNumber/track")
  track(
    @Param("orderNumber") orderNumber: string,
    @Headers("x-order-tracking-token") token: string | undefined,
  ) {
    if (!token || token.length < 32 || token.length > 64) {
      throw new BadRequestException({ code: "ORDER_TRACKING_TOKEN_REQUIRED" });
    }
    return this.orders.track(orderNumber, token);
  }

  @Get()
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("orders.read")
  list() {
    return this.orders.listOrders();
  }

  @Patch(":id/status")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("orders.status.advance")
  advance(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: AdvanceOrderDto,
  ) {
    return this.orders.advanceStatus(
      id,
      body.status,
      request.staff!.id,
      body.reason,
    );
  }
}
