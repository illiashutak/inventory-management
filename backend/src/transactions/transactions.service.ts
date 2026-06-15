import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StockTransaction } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTransactionDto, TransactionType } from './dto/transaction.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationSeverity, NotificationType as NotifType } from '../notifications/dto/notification.dto';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  findAll(limit = 100): Promise<StockTransaction[]> {
    return this.prisma.stockTransaction.findMany({
      include: { product: true },
      orderBy: { occurredAt: 'desc' },
      take: limit,
    });
  }

  async create(dto: CreateTransactionDto): Promise<StockTransaction> {
    const result = await this.prisma.$transaction(async (tx) => {
      // Lock the product row for the duration of the transaction so concurrent
      // movements cannot race on the stock balance.
      await tx.$queryRaw`SELECT id FROM products WHERE id = ${dto.productId} FOR UPDATE`;

      const product = await tx.product.findUnique({ where: { id: dto.productId } });
      if (!product) {
        throw new NotFoundException(`Product ${dto.productId} not found`);
      }

      const delta = dto.type === TransactionType.INBOUND ? dto.quantity : -dto.quantity;
      const projected = product.currentStock + delta;

      if (projected < 0) {
        throw new BadRequestException(
          `Insufficient stock for product ${product.sku}. Current: ${product.currentStock}, requested OUTBOUND: ${dto.quantity}`,
        );
      }

      const unitPrice =
        dto.unitPrice !== undefined
          ? dto.unitPrice.toFixed(2)
          : dto.type === TransactionType.INBOUND
            ? product.purchasePrice
            : product.retailPrice;

      const row = await tx.stockTransaction.create({
        data: {
          productId: dto.productId,
          type: dto.type,
          quantity: dto.quantity,
          unitPrice,
          reference: dto.reference ?? null,
          note: dto.note ?? null,
        },
      });

      await tx.product.update({
        where: { id: dto.productId },
        data: { currentStock: { increment: delta } },
      });

      return {
        row,
        product,
        previousStock: product.currentStock,
        newStock: projected,
      };
    });

    await this.notifications.create({
      type:
        dto.type === TransactionType.INBOUND ? NotifType.INBOUND : NotifType.OUTBOUND,
      severity: NotificationSeverity.INFO,
      title: `${dto.type === TransactionType.INBOUND ? 'Inbound' : 'Outbound'}: ${result.product.name}`,
      message: `${dto.quantity} units of ${result.product.sku} (${result.previousStock} → ${result.newStock}).`,
      productId: result.product.id,
    });

    await this.notifications.emitForStockChange(
      {
        id: result.product.id,
        sku: result.product.sku,
        name: result.product.name,
        currentStock: result.newStock,
        safetyStock: result.product.safetyStock,
      },
      result.previousStock,
    );

    return result.row;
  }
}
