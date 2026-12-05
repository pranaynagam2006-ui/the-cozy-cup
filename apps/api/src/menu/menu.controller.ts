import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthenticatedRequest } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";
import { RequirePermission } from "../auth/require-permission.decorator";
import { PermissionsGuard } from "../auth/permissions.guard";
import { SessionAuthGuard } from "../auth/session-auth.guard";
import {
  AddonDto,
  AvailabilityDto,
  CategoryDto,
  ItemVariantDto,
  MenuItemDto,
} from "./menu.dto";

@Controller("menu")
export class MenuController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getPublicMenu() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          include: {
            variants: { where: { isActive: true } },
            allowedAddons: { include: { addon: true } },
          },
        },
      },
    });
  }

  @Get("manage")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.availability.write")
  getManageableMenu() {
    return this.prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          orderBy: { name: "asc" },
          include: {
            variants: true,
            allowedAddons: { include: { addon: true } },
          },
        },
      },
    });
  }

  @Get("addons/manage")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write")
  listAddons() {
    return this.prisma.addon.findMany({ orderBy: { name: "asc" } });
  }

  @Get("items/:slug")
  async getPublicItem(@Param("slug") slug: string) {
    const item = await this.prisma.menuItem.findFirst({
      where: { slug, isActive: true },
      include: {
        category: true,
        variants: { where: { isActive: true } },
        allowedAddons: { include: { addon: true } },
      },
    });
    if (!item) throw new NotFoundException({ code: "MENU_ITEM_NOT_FOUND" });
    return item;
  }

  @Post("categories")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write")
  createCategory(
    @Req() request: AuthenticatedRequest,
    @Body() body: CategoryDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const category = await transaction.category.create({ data: body });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.category_created",
          entity: "category",
          entityId: category.id,
        },
      });
      return category;
    });
  }

  @Patch("categories/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write")
  updateCategory(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: CategoryDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const category = await transaction.category.update({
        where: { id },
        data: body,
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.category_updated",
          entity: "category",
          entityId: id,
        },
      });
      return category;
    });
  }

  @Post("items")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  createMenuItem(
    @Req() request: AuthenticatedRequest,
    @Body() body: MenuItemDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const item = await transaction.menuItem.create({ data: body });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.item_created",
          entity: "menuItem",
          entityId: item.id,
        },
      });
      return item;
    });
  }

  @Patch("items/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  updateMenuItem(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: MenuItemDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const item = await transaction.menuItem.update({
        where: { id },
        data: body,
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.item_updated",
          entity: "menuItem",
          entityId: id,
        },
      });
      return item;
    });
  }

  @Patch("items/:id/availability")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.availability.write")
  updateAvailability(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: AvailabilityDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const item = await transaction.menuItem.update({
        where: { id },
        data: { inStock: body.inStock },
        select: { id: true, inStock: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.item_availability_changed",
          entity: "menuItem",
          entityId: id,
          details: { inStock: item.inStock },
        },
      });
      return item;
    });
  }

  @Post("items/:id/variants")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  async createVariant(
    @Req() request: AuthenticatedRequest,
    @Param("id") menuItemId: string,
    @Body() body: ItemVariantDto,
  ) {
    const menuItem = await this.prisma.menuItem.findUnique({
      where: { id: menuItemId },
      select: { id: true },
    });
    if (!menuItem) throw new NotFoundException({ code: "MENU_ITEM_NOT_FOUND" });
    return this.prisma.$transaction(async (transaction) => {
      const variant = await transaction.itemVariant.create({
        data: { menuItemId, label: body.label.trim(), priceDelta: body.priceDelta },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.variant_created",
          entity: "itemVariant",
          entityId: variant.id,
          details: { menuItemId, priceDelta: variant.priceDelta },
        },
      });
      return variant;
    });
  }

  @Patch("variants/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  async updateVariant(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: ItemVariantDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const variant = await transaction.itemVariant.update({
        where: { id },
        data: {
          label: body.label.trim(),
          priceDelta: body.priceDelta,
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.variant_updated",
          entity: "itemVariant",
          entityId: id,
          details: {
            menuItemId: variant.menuItemId,
            priceDelta: variant.priceDelta,
            isActive: variant.isActive,
          },
        },
      });
      return variant;
    });
  }

  @Post("addons")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  createAddon(
    @Req() request: AuthenticatedRequest,
    @Body() body: AddonDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const addon = await transaction.addon.create({
        data: {
          name: body.name.trim(),
          pricePaise: body.pricePaise,
          meshKey: body.meshKey?.trim(),
          inStock: body.inStock ?? true,
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.addon_created",
          entity: "addon",
          entityId: addon.id,
          details: { pricePaise: addon.pricePaise },
        },
      });
      return addon;
    });
  }

  @Patch("addons/:id")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write", "menu.price.write")
  updateAddon(
    @Req() request: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: AddonDto,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const addon = await transaction.addon.update({
        where: { id },
        data: {
          name: body.name.trim(),
          pricePaise: body.pricePaise,
          meshKey: body.meshKey?.trim(),
          ...(body.inStock !== undefined ? { inStock: body.inStock } : {}),
        },
      });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.addon_updated",
          entity: "addon",
          entityId: id,
          details: { pricePaise: addon.pricePaise, inStock: addon.inStock },
        },
      });
      return addon;
    });
  }

  @Post("items/:id/addons/:addonId")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write")
  async attachAddon(
    @Req() request: AuthenticatedRequest,
    @Param("id") menuItemId: string,
    @Param("addonId") addonId: string,
  ) {
    const [menuItem, addon] = await Promise.all([
      this.prisma.menuItem.findUnique({ where: { id: menuItemId }, select: { id: true } }),
      this.prisma.addon.findUnique({ where: { id: addonId }, select: { id: true } }),
    ]);
    if (!menuItem) throw new NotFoundException({ code: "MENU_ITEM_NOT_FOUND" });
    if (!addon) throw new NotFoundException({ code: "ADDON_NOT_FOUND" });
    return this.prisma.$transaction(async (transaction) => {
      await transaction.itemAddon.create({ data: { menuItemId, addonId } });
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.addon_attached",
          entity: "menuItem",
          entityId: menuItemId,
          details: { addonId },
        },
      });
      return { menuItemId, addonId };
    });
  }

  @Delete("items/:id/addons/:addonId")
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @RequirePermission("menu.write")
  async detachAddon(
    @Req() request: AuthenticatedRequest,
    @Param("id") menuItemId: string,
    @Param("addonId") addonId: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const result = await transaction.itemAddon.deleteMany({
        where: { menuItemId, addonId },
      });
      if (result.count === 0) {
        throw new NotFoundException({ code: "MENU_ADDON_LINK_NOT_FOUND" });
      }
      await transaction.auditLog.create({
        data: {
          actorId: request.staff!.id,
          action: "menu.addon_detached",
          entity: "menuItem",
          entityId: menuItemId,
          details: { addonId },
        },
      });
      return { menuItemId, addonId };
    });
  }
}
