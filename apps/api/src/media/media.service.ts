import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { MediaAssetStatus } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { MediaUploadKind, RequestUploadDto } from "./media.dto";

const IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_MODEL_BYTES = 25 * 1024 * 1024;

interface StorageConfiguration {
  bucket: string;
  publicBaseUrl: string;
  client: S3Client;
}

function storageConfiguration(): StorageConfiguration {
  const bucket = process.env.S3_BUCKET;
  const publicBaseUrl = process.env.MEDIA_PUBLIC_BASE_URL;
  const region = process.env.S3_REGION;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const endpoint = process.env.S3_ENDPOINT;
  if (!bucket || !publicBaseUrl || !region || !accessKeyId || !secretAccessKey) {
    throw new ServiceUnavailableException({
      code: "MEDIA_STORAGE_NOT_CONFIGURED",
    });
  }
  try {
    new URL(publicBaseUrl);
  } catch {
    throw new ServiceUnavailableException({
      code: "MEDIA_STORAGE_CONFIGURATION_INVALID",
    });
  }
  return {
    bucket,
    publicBaseUrl,
    client: new S3Client({
      region,
      endpoint,
      forcePathStyle: Boolean(endpoint),
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}

@Injectable()
export class MediaService {
  constructor(private readonly prisma: PrismaService) {}

  async requestUpload(staffId: string, input: RequestUploadDto) {
    const extension =
      input.kind === MediaUploadKind.PRODUCT_IMAGE
        ? IMAGE_TYPES.get(input.contentType)
        : input.contentType === "model/gltf-binary" &&
            input.fileName.toLowerCase().endsWith(".glb")
          ? "glb"
          : undefined;
    const maxBytes =
      input.kind === MediaUploadKind.PRODUCT_IMAGE
        ? MAX_IMAGE_BYTES
        : MAX_MODEL_BYTES;
    if (!extension || input.sizeBytes > maxBytes) {
      throw new BadRequestException({ code: "MEDIA_FILE_NOT_ALLOWED" });
    }

    const storage = storageConfiguration();
    const objectKey = `uploads/${input.kind.toLowerCase()}/${randomUUID()}.${extension}`;
    const command = new PutObjectCommand({
      Bucket: storage.bucket,
      Key: objectKey,
      ContentType: input.contentType,
      ContentLength: input.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(storage.client, command, {
      expiresIn: 300,
    });

    const asset = await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.mediaAsset.create({
        data: {
          objectKey,
          contentType: input.contentType,
          sizeBytes: input.sizeBytes,
          uploadedById: staffId,
        },
        select: { id: true, objectKey: true, status: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: staffId,
          action: "media.upload_requested",
          entity: "mediaAsset",
          entityId: created.id,
          details: { contentType: input.contentType, sizeBytes: input.sizeBytes },
        },
      });
      return created;
    });
    return {
      mediaAssetId: asset.id,
      objectKey: asset.objectKey,
      uploadUrl,
      expiresInSeconds: 300,
    };
  }

  async completeUpload(staffId: string, mediaAssetId: string) {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: mediaAssetId },
    });
    if (
      !asset ||
      asset.uploadedById !== staffId ||
      asset.status !== MediaAssetStatus.PENDING
    ) {
      throw new NotFoundException({ code: "MEDIA_ASSET_NOT_FOUND" });
    }
    const storage = storageConfiguration();
    let head;
    let firstBytes: Uint8Array;
    try {
      [head, firstBytes] = await Promise.all([
        storage.client.send(
          new HeadObjectCommand({
            Bucket: storage.bucket,
            Key: asset.objectKey,
          }),
        ),
        storage.client
          .send(
            new GetObjectCommand({
              Bucket: storage.bucket,
              Key: asset.objectKey,
              Range: "bytes=0-11",
            }),
          )
          .then(async (response) => {
            if (!response.Body) throw new Error("Uploaded file body is missing");
            return response.Body.transformToByteArray();
          }),
      ]);
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404) {
        throw new ConflictException({ code: "MEDIA_UPLOAD_NOT_FOUND" });
      }
      console.error("Media upload verification failed", error);
      throw new BadGatewayException({ code: "MEDIA_UPLOAD_VERIFICATION_FAILED" });
    }

    if (
      head.ContentLength !== asset.sizeBytes ||
      head.ContentType !== asset.contentType ||
      !matchesFileSignature(asset.contentType, firstBytes)
    ) {
      await this.prisma.mediaAsset.update({
        where: { id: asset.id },
        data: { status: MediaAssetStatus.REJECTED },
      });
      throw new BadRequestException({ code: "MEDIA_FILE_CONTENT_INVALID" });
    }

    const publicUrl = new URL(
      asset.objectKey,
      `${storage.publicBaseUrl.replace(/\/+$/, "")}/`,
    ).toString();
    return this.prisma.$transaction(async (transaction) => {
      const active = await transaction.mediaAsset.update({
        where: { id: asset.id },
        data: { status: MediaAssetStatus.ACTIVE, publicUrl },
        select: { id: true, publicUrl: true, contentType: true, sizeBytes: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: staffId,
          action: "media.upload_completed",
          entity: "mediaAsset",
          entityId: active.id,
        },
      });
      return active;
    });
  }

  list() {
    return this.prisma.mediaAsset.findMany({
      where: { status: MediaAssetStatus.ACTIVE },
      select: {
        id: true,
        publicUrl: true,
        contentType: true,
        sizeBytes: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }
}

function matchesFileSignature(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  return (
    contentType === "model/gltf-binary" &&
    bytes.length >= 4 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "glTF"
  );
}
