import {
  Body,
  Controller,
  Param,
  Post,
  Req,
  Get,
  UseGuards,
} from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth.types";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import { RequestUploadDto } from "./media.dto";
import { MediaService } from "./media.service";

@Controller("media")
@UseGuards(SessionAuthGuard, PermissionsGuard)
@RequirePermission("media.write")
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get()
  list() {
    return this.media.list();
  }

  @Post("uploads")
  requestUpload(
    @Req() request: AuthenticatedRequest,
    @Body() body: RequestUploadDto,
  ) {
    return this.media.requestUpload(request.staff!.id, body);
  }

  @Post(":id/complete")
  completeUpload(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.media.completeUpload(request.staff!.id, id);
  }
}
