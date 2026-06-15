import { Injectable, NotFoundException } from '@nestjs/common';
import { Notification, Prisma, Product } from '@prisma/client';
import { Observable, Subject } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateNotificationDto,
  NotificationSeverity,
  NotificationType,
} from './dto/notification.dto';

export type NotificationEvent =
  | { type: 'created'; notification: Notification }
  | { type: 'updated'; notification: Notification }
  | { type: 'deleted'; id: string }
  | { type: 'bulk' };

export interface ListNotificationsOptions {
  userId?: string;
  unreadOnly?: boolean;
  limit?: number;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly events$ = new Subject<NotificationEvent>();

  get stream(): Observable<NotificationEvent> {
    return this.events$.asObservable();
  }

  private scopeFilter(userId?: string): Prisma.NotificationWhereInput {
    if (!userId) return {};
    return { OR: [{ userId }, { userId: null }] };
  }

  findAll(opts: ListNotificationsOptions = {}): Promise<Notification[]> {
    const { userId, unreadOnly, limit = 100 } = opts;
    const where: Prisma.NotificationWhereInput = { ...this.scopeFilter(userId) };
    if (unreadOnly) where.isRead = false;
    return this.prisma.notification.findMany({
      where,
      include: { product: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async unreadCount(userId?: string): Promise<{ unread: number }> {
    const unread = await this.prisma.notification.count({
      where: { isRead: false, ...this.scopeFilter(userId) },
    });
    return { unread };
  }

  async create(dto: CreateNotificationDto): Promise<Notification> {
    const row = await this.prisma.notification.create({
      data: {
        type: dto.type,
        severity: dto.severity ?? NotificationSeverity.INFO,
        title: dto.title,
        message: dto.message,
        productId: dto.productId ?? null,
        userId: dto.userId ?? null,
      },
    });
    this.events$.next({ type: 'created', notification: row });
    return row;
  }

  async markRead(id: string): Promise<Notification> {
    let row: Notification;
    try {
      row = await this.prisma.notification.update({
        where: { id },
        data: { isRead: true, readAt: new Date() },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException(`Notification ${id} not found`);
      }
      throw err;
    }
    this.events$.next({ type: 'updated', notification: row });
    return row;
  }

  async markAllRead(userId?: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { isRead: false, ...this.scopeFilter(userId) },
      data: { isRead: true, readAt: new Date() },
    });
    if (result.count > 0) this.events$.next({ type: 'bulk' });
    return { updated: result.count };
  }

  async remove(id: string): Promise<{ id: string }> {
    try {
      await this.prisma.notification.delete({ where: { id } });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException(`Notification ${id} not found`);
      }
      throw err;
    }
    this.events$.next({ type: 'deleted', id });
    return { id };
  }

  async clearRead(userId?: string): Promise<{ removed: number }> {
    const result = await this.prisma.notification.deleteMany({
      where: { isRead: true, ...this.scopeFilter(userId) },
    });
    if (result.count > 0) this.events$.next({ type: 'bulk' });
    return { removed: result.count };
  }

  async emitForStockChange(
    product: Pick<Product, 'id' | 'sku' | 'name' | 'currentStock' | 'safetyStock'>,
    previousStock: number,
  ): Promise<void> {
    const now = product.currentStock;
    const safety = product.safetyStock;
    const crossedDown = previousStock > safety && now <= safety;
    const wentToZero = previousStock > 0 && now <= 0;
    const recoveredAbove = previousStock <= safety && now > safety;

    if (wentToZero) {
      await this.create({
        type: NotificationType.OUT_OF_STOCK,
        severity: NotificationSeverity.CRITICAL,
        title: `Out of stock: ${product.name}`,
        message: `SKU ${product.sku} is depleted (current stock 0).`,
        productId: product.id,
      });
      return;
    }
    if (crossedDown) {
      await this.create({
        type: NotificationType.LOW_STOCK,
        severity: NotificationSeverity.WARNING,
        title: `Low stock: ${product.name}`,
        message: `SKU ${product.sku} fell to ${now} units (safety: ${safety}).`,
        productId: product.id,
      });
      return;
    }
    if (recoveredAbove) {
      await this.create({
        type: NotificationType.RESTOCKED,
        severity: NotificationSeverity.INFO,
        title: `Restocked: ${product.name}`,
        message: `SKU ${product.sku} is back above safety threshold (${now} units).`,
        productId: product.id,
      });
    }
  }
}
