import {
  BadRequestException,
  Controller,
  Headers,
  Post,
  Req,
} from "@nestjs/common";
import { RawBodyRequest } from "@nestjs/common";
import { Request } from "express";
import { OrdersService } from "../orders/orders.service";

@Controller("payments/razorpay")
export class PaymentsController {
  constructor(private readonly orders: OrdersService) {}

  @Post("webhook")
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers("x-razorpay-signature") signature: string | undefined,
  ) {
    if (!request.rawBody) {
      throw new BadRequestException({ code: "WEBHOOK_BODY_UNAVAILABLE" });
    }
    return this.orders.handleWebhook(
      request.rawBody,
      signature,
      request.body as unknown,
    );
  }
}
