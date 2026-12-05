import { NotFoundException } from "@nestjs/common";
import { MediaAssetStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { MediaService } from "./media.service";

describe("MediaService upload ownership", () => {
  it("does not allow another staff member to complete a pending upload", async () => {
    const prisma = {
      mediaAsset: {
        findUnique: vi.fn().mockResolvedValue({
          id: "asset-id",
          uploadedById: "different-staff",
          status: MediaAssetStatus.PENDING,
        }),
      },
    } as unknown as PrismaService;
    const service = new MediaService(prisma);

    await expect(service.completeUpload("staff-id", "asset-id")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.mediaAsset.findUnique).toHaveBeenCalledOnce();
  });
});
