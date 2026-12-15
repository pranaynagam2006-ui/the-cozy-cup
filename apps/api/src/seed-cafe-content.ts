import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Prisma, PrismaClient, ProductType } from "@prisma/client";

interface CafeCategory {
  name: string;
  slug: string;
  sortOrder: number;
}

interface CafeAddon {
  name: string;
  pricePaise: number;
  meshKey: string;
}

interface CafeVariant {
  label: string;
  priceDelta: number;
}

interface CafeProduct {
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  type: ProductType;
  basePricePaise: number;
  isVeg: boolean;
  isFeatured?: boolean;
  modelGlbUrl?: string;
  variants: CafeVariant[];
  addons: string[];
}

interface CafeZone {
  name: string;
  description: string;
  capacity: number;
  dioramaKey: string;
}

interface CafeCoupon {
  code: string;
  discountPercent: number;
  minimumSubtotal: number;
  maximumDiscount: number;
  usageLimit: number;
  isActive: boolean;
}

interface CafeContent {
  categories: CafeCategory[];
  addons: CafeAddon[];
  products: CafeProduct[];
  zones: CafeZone[];
  settings: Record<string, Prisma.InputJsonValue>;
  coupon: CafeCoupon;
}

const prisma = new PrismaClient();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCafeContent(value: unknown): value is CafeContent {
  if (!isRecord(value)) return false;
  return (
    Array.isArray(value.categories) &&
    Array.isArray(value.addons) &&
    Array.isArray(value.products) &&
    Array.isArray(value.zones) &&
    isRecord(value.settings) &&
    isRecord(value.coupon)
  );
}

async function loadCafeContent(): Promise<CafeContent> {
  const filePaths = [
    resolve(process.cwd(), "../../data/cafe-content.json"),
    resolve(process.cwd(), "data/cafe-content.json"),
  ];
  let contents: string | undefined;
  let lastError: unknown;
  for (const filePath of filePaths) {
    try {
      contents = await readFile(filePath, "utf8");
      break;
    } catch (error) {
      lastError = error;
    }
  }
  if (contents === undefined) {
    throw new Error(`Could not read cafe content file from ${filePaths.join(" or ")}`, {
      cause: lastError,
    });
  }
  const parsed: unknown = JSON.parse(contents);
  if (!isCafeContent(parsed)) {
    throw new Error(`Cafe content file has an invalid structure: ${filePaths[0]}`);
  }
  return parsed;
}

async function seedCafeContent(): Promise<void> {
  try {
    if (process.env.NODE_ENV === "production" && process.env.DEMO_CONTENT_SEED_ENABLED !== "true") {
      throw new Error("Production demo seeding requires DEMO_CONTENT_SEED_ENABLED=true for an explicitly authorized one-time seed.");
    }

    const data = await loadCafeContent();
    const categoryIds = new Map<string, string>();
    for (const category of data.categories) {
      const saved = await prisma.category.upsert({
        where: { slug: category.slug },
        create: category,
        update: {
          name: category.name,
          sortOrder: category.sortOrder,
          isActive: true,
        },
        select: { id: true },
      });
      categoryIds.set(category.slug, saved.id);
    }

    const addonIds = new Map<string, string>();
    for (const addon of data.addons) {
      const existing = await prisma.addon.findFirst({
        where: { name: addon.name },
        select: { id: true },
      });
      const saved = existing
        ? await prisma.addon.update({
            where: { id: existing.id },
            data: {
              pricePaise: addon.pricePaise,
              meshKey: addon.meshKey,
              inStock: true,
            },
            select: { id: true },
          })
        : await prisma.addon.create({
            data: addon,
            select: { id: true },
          });
      addonIds.set(addon.name, saved.id);
    }

    for (const product of data.products) {
      const categoryId = categoryIds.get(product.categorySlug);
      if (!categoryId) {
        throw new Error(`Unknown cafe category: ${product.categorySlug}`);
      }

      const saved = await prisma.menuItem.upsert({
        where: { slug: product.slug },
        create: {
          name: product.name,
          slug: product.slug,
          categoryId,
          description: product.description,
          type: product.type,
          basePricePaise: product.basePricePaise,
          isVeg: product.isVeg,
          isFeatured: product.isFeatured ?? false,
          inStock: true,
          isActive: true,
          imageUrl: "",
          modelGlbUrl: product.modelGlbUrl ?? null,
        },
        update: {
          name: product.name,
          categoryId,
          description: product.description,
          type: product.type,
          basePricePaise: product.basePricePaise,
          isVeg: product.isVeg,
          isFeatured: product.isFeatured ?? false,
          inStock: true,
          isActive: true,
          modelGlbUrl: product.modelGlbUrl ?? null,
        },
        select: { id: true },
      });

      for (const variant of product.variants) {
        const existing = await prisma.itemVariant.findFirst({
          where: { menuItemId: saved.id, label: variant.label },
          select: { id: true },
        });
        if (existing) {
          await prisma.itemVariant.update({
            where: { id: existing.id },
            data: { priceDelta: variant.priceDelta, isActive: true },
          });
        } else {
          await prisma.itemVariant.create({
            data: {
              menuItemId: saved.id,
              label: variant.label,
              priceDelta: variant.priceDelta,
            },
          });
        }
      }

      for (const addonName of product.addons) {
        const addonId = addonIds.get(addonName);
        if (!addonId) throw new Error(`Unknown cafe add-on: ${addonName}`);
        await prisma.itemAddon.upsert({
          where: {
            menuItemId_addonId: { menuItemId: saved.id, addonId },
          },
          create: { menuItemId: saved.id, addonId },
          update: {},
        });
      }
    }

    for (const zone of data.zones) {
      const existing = await prisma.seatingZone.findFirst({
        where: { name: zone.name },
        select: { id: true },
      });
      if (existing) {
        await prisma.seatingZone.update({
          where: { id: existing.id },
          data: zone,
        });
      } else {
        await prisma.seatingZone.create({ data: zone });
      }
    }

    for (const [key, value] of Object.entries(data.settings)) {
      await prisma.businessSetting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
    }

    const coupon = await prisma.coupon.upsert({
      where: { code: data.coupon.code },
      create: data.coupon,
      update: {
        discountPercent: data.coupon.discountPercent,
        minimumSubtotal: data.coupon.minimumSubtotal,
        maximumDiscount: data.coupon.maximumDiscount,
        usageLimit: data.coupon.usageLimit,
        isActive: data.coupon.isActive,
      },
    });

    console.info(
      `Seeded fictional learning content: ${data.categories.length} categories, ${data.products.length} products, ${data.zones.length} seating zones, coupon ${coupon.code}.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void seedCafeContent();
