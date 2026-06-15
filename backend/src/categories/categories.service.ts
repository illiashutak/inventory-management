import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Category, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { NotificationsService } from '../notifications/notifications.service';
import {
  NotificationSeverity,
  NotificationType,
} from '../notifications/dto/notification.dto';

const DEFAULT_CATEGORIES: Array<{ name: string; description: string }> = [
  { name: 'Electronics', description: 'Phones, laptops, accessories' },
  { name: 'Audio', description: 'Headphones, speakers, microphones' },
  { name: 'Peripherals', description: 'Keyboards, mice, webcams' },
  { name: 'Storage', description: 'SSDs, HDDs, flash drives' },
  { name: 'Accessories', description: 'Cables, adapters, mounts' },
  { name: 'Apparel', description: 'Clothing and footwear' },
  { name: 'Groceries', description: 'Food and beverages' },
  { name: 'Home & Garden', description: 'Furniture, tools, plants' },
  { name: 'Books', description: 'Print and digital books' },
  { name: 'Sports', description: 'Equipment and gear' },
];

@Injectable()
export class CategoriesService implements OnModuleInit {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const count = await this.prisma.category.count();
      if (count > 0) return;

      await this.prisma.category.createMany({ data: DEFAULT_CATEGORIES });
      this.logger.log(
        `Seeded ${DEFAULT_CATEGORIES.length} default categories (table was empty).`,
      );
    } catch (err) {
      this.logger.warn(
        `Default-category seed skipped: ${(err as Error).message}`,
      );
    }
  }

  findAll(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: string): Promise<Category> {
    const row = await this.prisma.category.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Category ${id} not found`);
    return row;
  }

  async create(dto: CreateCategoryDto): Promise<Category> {
    const row = await this.prisma.category.create({ data: dto });

    await this.notifications.create({
      type: NotificationType.CATEGORY_CREATED,
      severity: NotificationSeverity.INFO,
      title: `New category: ${row.name}`,
      message: row.description ?? 'Category added to the catalog.',
    });

    return row;
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
    try {
      return await this.prisma.category.update({ where: { id }, data: dto });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2025'
      ) {
        throw new NotFoundException(`Category ${id} not found`);
      }
      throw err;
    }
  }

  async remove(id: string): Promise<{ id: string }> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Category ${id} not found`);

    try {
      await this.prisma.category.delete({ where: { id } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2025') {
          throw new NotFoundException(`Category ${id} not found`);
        }
        if (err.code === 'P2003') {
          throw new BadRequestException(
            'Category cannot be deleted while it still has products.',
          );
        }
      }
      throw err;
    }

    await this.notifications.create({
      type: NotificationType.CATEGORY_DELETED,
      severity: NotificationSeverity.WARNING,
      title: `Category deleted: ${existing.name}`,
      message: `Category "${existing.name}" was removed.`,
    });

    return { id };
  }
}
