import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { NotificationsService } from '../notifications/notifications.service';
import {
  NotificationSeverity,
  NotificationType,
} from '../notifications/dto/notification.dto';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  findAll() {
    return this.prisma.product.findMany({
      include: { category: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string): Promise<Product> {
    const row = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!row) throw new NotFoundException(`Product ${id} not found`);
    return row;
  }

  async create(dto: CreateProductDto): Promise<Product> {
    let row: Product;
    try {
      row = await this.prisma.product.create({
        data: {
          sku: dto.sku,
          name: dto.name,
          description: dto.description?.trim() ? dto.description : null,
          categoryId: dto.categoryId,
          currentStock: dto.currentStock ?? 0,
          safetyStock: dto.safetyStock,
          purchasePrice: dto.purchasePrice.toFixed(2),
          retailPrice: dto.retailPrice.toFixed(2),
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
          throw new ConflictException(
            `A product with SKU "${dto.sku}" already exists.`,
          );
        }
        if (err.code === 'P2003') {
          throw new BadRequestException(
            `Category "${dto.categoryId}" does not exist. Please pick a valid category.`,
          );
        }
      }
      this.logger.error(
        `Failed to create product (sku=${dto.sku}, categoryId=${dto.categoryId}): ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }

    try {
      await this.notifications.create({
        type: NotificationType.PRODUCT_CREATED,
        severity: NotificationSeverity.INFO,
        title: `New product: ${row.name}`.slice(0, 200),
        message: `SKU ${row.sku} added with initial stock ${row.currentStock}.`,
        productId: row.id,
      });
    } catch (err) {
      this.logger.warn(
        `Product ${row.id} created, but notification failed: ${(err as Error).message}`,
      );
    }

    return row;
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    const data: Prisma.ProductUpdateInput = {};
    if (dto.sku !== undefined) data.sku = dto.sku;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined)
      data.description = dto.description.trim() ? dto.description : null;
    if (dto.categoryId !== undefined)
      data.category = { connect: { id: dto.categoryId } };
    if (dto.currentStock !== undefined) data.currentStock = dto.currentStock;
    if (dto.safetyStock !== undefined) data.safetyStock = dto.safetyStock;
    if (dto.purchasePrice !== undefined) data.purchasePrice = dto.purchasePrice.toFixed(2);
    if (dto.retailPrice !== undefined) data.retailPrice = dto.retailPrice.toFixed(2);

    let row: Product;
    try {
      row = await this.prisma.product.update({ where: { id }, data });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2025') {
          throw new NotFoundException(`Product ${id} not found`);
        }
        if (err.code === 'P2002') {
          throw new ConflictException(
            `A product with SKU "${dto.sku}" already exists.`,
          );
        }
        if (err.code === 'P2003') {
          throw new BadRequestException('Referenced category does not exist.');
        }
      }
      this.logger.error(
        `Failed to update product ${id}: ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }

    const changedKeys = Object.keys(data);
    if (changedKeys.length > 0) {
      try {
        await this.notifications.create({
          type: NotificationType.PRODUCT_UPDATED,
          severity: NotificationSeverity.INFO,
          title: `Product updated: ${row.name}`.slice(0, 200),
          message: `SKU ${row.sku} — fields changed: ${changedKeys.join(', ')}.`,
          productId: row.id,
        });
      } catch (err) {
        this.logger.warn(
          `Product ${id} updated, but notification failed: ${(err as Error).message}`,
        );
      }
    }

    return row;
  }

  async remove(id: string): Promise<{ id: string }> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Product ${id} not found`);

    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2025') {
          throw new NotFoundException(`Product ${id} not found`);
        }
        if (err.code === 'P2003') {
          throw new BadRequestException(
            'Product cannot be deleted because it is still referenced elsewhere.',
          );
        }
      }
      this.logger.error(
        `Failed to delete product ${id}: ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }

    try {
      await this.notifications.create({
        type: NotificationType.PRODUCT_DELETED,
        severity: NotificationSeverity.WARNING,
        title: `Product deleted: ${existing.name}`,
        message: `SKU ${existing.sku} was removed from the catalog.`,
      });
    } catch (err) {
      this.logger.warn(
        `Product ${id} deleted, but notification failed: ${(err as Error).message}`,
      );
    }

    return { id };
  }
}
