/* eslint-disable no-console */
import 'reflect-metadata';
import { PrismaClient, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('› Clearing existing data…');
  // Delete children before parents to respect foreign keys.
  await prisma.notification.deleteMany();
  await prisma.stockTransaction.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  console.log('› Seeding users (every role)…');
  const passwordHash = await bcrypt.hash('Password123!', 12);
  const admin = await prisma.user.create({
    data: { email: 'admin@stockpile.dev', passwordHash, fullName: 'Ada Admin', role: 'ADMIN' },
  });
  const manager = await prisma.user.create({
    data: { email: 'manager@stockpile.dev', passwordHash, fullName: 'Marvin Manager', role: 'MANAGER' },
  });
  const staff = await prisma.user.create({
    data: { email: 'staff@stockpile.dev', passwordHash, fullName: 'Sasha Staff', role: 'STAFF' },
  });
  await prisma.user.create({
    data: { email: 'nameless@stockpile.dev', passwordHash, fullName: null, role: 'STAFF' },
  });
  console.log('  · 4 users (ADMIN/MANAGER/STAFF + nameless)');

  console.log('› Seeding categories…');
  const categoryData: Prisma.CategoryCreateManyInput[] = [
    { name: 'Electronics', description: 'Phones, laptops, accessories' },
    { name: 'Apparel', description: 'Clothing and footwear' },
    { name: 'Groceries', description: 'Food and beverages' },
    { name: 'Home & Garden', description: 'Furniture, tools, plants' },
    { name: 'Books', description: null },
    { name: 'Sports', description: 'Equipment and gear' },
  ];
  const categoriesByName = new Map<string, string>();
  for (const data of categoryData) {
    const row = await prisma.category.create({ data });
    categoriesByName.set(row.name, row.id);
  }
  console.log(`  · ${categoryData.length} categories`);

  const byName = (name: string): string => {
    const id = categoriesByName.get(name);
    if (!id) throw new Error(`Category ${name} not found`);
    return id;
  };

  console.log('› Seeding products (every stock state, price tier, optional fields)…');
  const productData: Prisma.ProductCreateInput[] = [
    {
      sku: 'EL-LAPTOP-001',
      name: 'Aurora 14" Laptop',
      description: 'Lightweight 14-inch laptop with 16GB RAM.',
      category: { connect: { id: byName('Electronics') } },
      currentStock: 120,
      safetyStock: 25,
      purchasePrice: '780.00',
      retailPrice: '1199.99',
    },
    {
      sku: 'EL-PHONE-002',
      name: 'Nova Smartphone',
      description: 'Mid-range 5G smartphone.',
      category: { connect: { id: byName('Electronics') } },
      currentStock: 80,
      safetyStock: 20,
      purchasePrice: '320.50',
      retailPrice: '499.00',
    },
    {
      sku: 'EL-EARBUDS-003',
      name: 'EchoBuds Pro',
      description: 'ANC wireless earbuds.',
      category: { connect: { id: byName('Electronics') } },
      currentStock: 8,
      safetyStock: 15,
      purchasePrice: '45.00',
      retailPrice: '89.99',
    },
    {
      sku: 'AP-TSHIRT-010',
      name: 'Classic Cotton Tee',
      description: 'Unisex 100% cotton t-shirt.',
      category: { connect: { id: byName('Apparel') } },
      currentStock: 30,
      safetyStock: 30,
      purchasePrice: '4.20',
      retailPrice: '14.99',
    },
    {
      sku: 'AP-JACKET-011',
      name: 'All-Weather Jacket',
      description: 'Waterproof shell jacket.',
      category: { connect: { id: byName('Apparel') } },
      currentStock: 0,
      safetyStock: 10,
      purchasePrice: '38.00',
      retailPrice: '129.00',
    },
    {
      sku: 'GR-COFFEE-100',
      name: 'Single-Origin Coffee 250g',
      description: null,
      category: { connect: { id: byName('Groceries') } },
      currentStock: 250,
      safetyStock: 40,
      purchasePrice: '6.75',
      retailPrice: '14.50',
    },
    {
      sku: 'GR-CHOCO-101',
      name: 'Dark Chocolate Bar',
      description: '70% cocoa, 100g bar.',
      category: { connect: { id: byName('Groceries') } },
      currentStock: 12,
      safetyStock: 50,
      purchasePrice: '1.10',
      retailPrice: '3.99',
    },
    {
      sku: 'HG-PLANT-200',
      name: 'Indoor Snake Plant',
      description: 'Low-maintenance houseplant.',
      category: { connect: { id: byName('Home & Garden') } },
      currentStock: 45,
      safetyStock: 10,
      purchasePrice: '0.00',
      retailPrice: '0.00',
    },
    {
      sku: 'HG-FURN-201',
      name: 'Solid Oak Dining Table',
      description: 'Hand-finished oak table, seats 8.',
      category: { connect: { id: byName('Home & Garden') } },
      currentStock: 4,
      safetyStock: 2,
      purchasePrice: '1450.00',
      retailPrice: '3499.95',
    },
    {
      sku: 'BK-NOVEL-300',
      name: 'Hardcover Novel',
      description: 'Bestselling fiction title.',
      category: { connect: { id: byName('Books') } },
      currentStock: 75,
      safetyStock: 20,
      purchasePrice: '8.40',
      retailPrice: '24.99',
    },
    {
      sku: 'BK-TEXT-301',
      name: 'University Textbook',
      description: 'Engineering reference, 4th ed.',
      category: { connect: { id: byName('Books') } },
      currentStock: 3,
      safetyStock: 5,
      purchasePrice: '60.00',
      retailPrice: '149.50',
    },
    {
      sku: 'SP-BALL-400',
      name: 'Pro Football',
      description: 'Match-grade size 5 football.',
      category: { connect: { id: byName('Sports') } },
      currentStock: 60,
      safetyStock: 15,
      purchasePrice: '12.00',
      retailPrice: '29.99',
    },
  ];
  const productsBySku = new Map<string, { id: string; name: string; sku: string; currentStock: number; safetyStock: number }>();
  for (const data of productData) {
    const row = await prisma.product.create({ data });
    productsBySku.set(row.sku, row);
  }
  console.log(`  · ${productData.length} products`);

  const productBySku = (sku: string) => {
    const row = productsBySku.get(sku);
    if (!row) throw new Error(`Product ${sku} not found`);
    return row;
  };

  console.log('› Seeding stock transactions (INBOUND + OUTBOUND, refs, notes, dates)…');
  const now = Date.now();
  const daysAgo = (n: number) => new Date(now - n * 86_400_000);

  const txValues: Prisma.StockTransactionCreateManyInput[] = [
    {
      productId: productBySku('EL-LAPTOP-001').id,
      type: 'INBOUND',
      quantity: 50,
      unitPrice: '780.00',
      reference: 'PO-2025-0001',
      note: 'Initial stock from supplier A',
      occurredAt: daysAgo(30),
    },
    {
      productId: productBySku('EL-LAPTOP-001').id,
      type: 'OUTBOUND',
      quantity: 12,
      unitPrice: '1199.99',
      reference: 'SO-2025-0042',
      note: 'B2B order — Acme Corp',
      occurredAt: daysAgo(20),
    },
    {
      productId: productBySku('EL-PHONE-002').id,
      type: 'INBOUND',
      quantity: 100,
      unitPrice: '320.50',
      reference: 'PO-2025-0002',
      note: null,
      occurredAt: daysAgo(25),
    },
    {
      productId: productBySku('EL-PHONE-002').id,
      type: 'OUTBOUND',
      quantity: 20,
      unitPrice: '499.00',
      reference: null,
      note: 'Retail counter',
      occurredAt: daysAgo(10),
    },
    {
      productId: productBySku('EL-EARBUDS-003').id,
      type: 'OUTBOUND',
      quantity: 22,
      unitPrice: '89.99',
      reference: 'SO-2025-0099',
      note: 'Online flash sale',
      occurredAt: daysAgo(5),
    },
    {
      productId: productBySku('AP-JACKET-011').id,
      type: 'OUTBOUND',
      quantity: 10,
      unitPrice: '129.00',
      reference: 'SO-2025-0150',
      note: 'Cleared remaining stock',
      occurredAt: daysAgo(2),
    },
    {
      productId: productBySku('GR-CHOCO-101').id,
      type: 'OUTBOUND',
      quantity: 88,
      unitPrice: '3.99',
      reference: 'POS-EOD-2025-04-22',
      note: 'EOD POS sync',
      occurredAt: daysAgo(3),
    },
    {
      productId: productBySku('GR-COFFEE-100').id,
      type: 'INBOUND',
      quantity: 200,
      unitPrice: '6.75',
      reference: 'PO-2025-0003',
      note: 'Quarterly restock',
      occurredAt: daysAgo(45),
    },
    {
      productId: productBySku('HG-FURN-201').id,
      type: 'INBOUND',
      quantity: 4,
      unitPrice: '1450.00',
      reference: 'PO-2025-0004',
      note: 'Special-order furniture',
      occurredAt: daysAgo(15),
    },
    {
      productId: productBySku('BK-TEXT-301').id,
      type: 'OUTBOUND',
      quantity: 7,
      unitPrice: '149.50',
      reference: 'SO-2025-0201',
      note: 'University bulk order',
      occurredAt: daysAgo(1),
    },
  ];
  await prisma.stockTransaction.createMany({ data: txValues });
  console.log(`  · ${txValues.length} transactions`);

  console.log('› Seeding notifications (every type & severity, read + unread)…');
  const lapTop = productBySku('EL-LAPTOP-001');
  const earbuds = productBySku('EL-EARBUDS-003');
  const jacket = productBySku('AP-JACKET-011');
  const choco = productBySku('GR-CHOCO-101');
  const textbook = productBySku('BK-TEXT-301');
  const coffee = productBySku('GR-COFFEE-100');

  const hoursAgo = (h: number) => new Date(now - h * 3_600_000);

  const notificationsValues: Prisma.NotificationCreateManyInput[] = [
    {
      type: 'OUT_OF_STOCK',
      severity: 'CRITICAL',
      title: `Out of stock: ${jacket.name}`,
      message: `SKU ${jacket.sku} is depleted (current stock 0).`,
      productId: jacket.id,
      userId: null,
      isRead: false,
      createdAt: hoursAgo(1),
    },
    {
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: `Low stock: ${earbuds.name}`,
      message: `SKU ${earbuds.sku} fell to ${earbuds.currentStock} units (safety: ${earbuds.safetyStock}).`,
      productId: earbuds.id,
      userId: manager.id,
      isRead: false,
      createdAt: hoursAgo(3),
    },
    {
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: `Low stock: ${choco.name}`,
      message: `SKU ${choco.sku} fell to ${choco.currentStock} units (safety: ${choco.safetyStock}).`,
      productId: choco.id,
      userId: admin.id,
      isRead: false,
      createdAt: hoursAgo(6),
    },
    {
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: `Low stock: ${textbook.name}`,
      message: `SKU ${textbook.sku} fell to ${textbook.currentStock} units (safety: ${textbook.safetyStock}).`,
      productId: textbook.id,
      userId: null,
      isRead: true,
      readAt: hoursAgo(20),
      createdAt: hoursAgo(28),
    },
    {
      type: 'RESTOCKED',
      severity: 'INFO',
      title: `Restocked: ${coffee.name}`,
      message: `SKU ${coffee.sku} is back above safety threshold (${coffee.currentStock} units).`,
      productId: coffee.id,
      userId: null,
      isRead: true,
      readAt: hoursAgo(40),
      createdAt: hoursAgo(48),
    },
    {
      type: 'INBOUND',
      severity: 'INFO',
      title: `Inbound: ${lapTop.name}`,
      message: `50 units of ${lapTop.sku} received (PO-2025-0001).`,
      productId: lapTop.id,
      userId: staff.id,
      isRead: false,
      createdAt: hoursAgo(12),
    },
    {
      type: 'OUTBOUND',
      severity: 'INFO',
      title: `Outbound: ${lapTop.name}`,
      message: `12 units of ${lapTop.sku} shipped (SO-2025-0042).`,
      productId: lapTop.id,
      userId: null,
      isRead: true,
      readAt: hoursAgo(36),
      createdAt: hoursAgo(38),
    },
    {
      type: 'SYSTEM',
      severity: 'INFO',
      title: 'Welcome to Stockpile',
      message: 'The system was just seeded with demo data. Explore freely.',
      productId: null,
      userId: null,
      isRead: false,
      createdAt: hoursAgo(72),
    },
    {
      type: 'SYSTEM',
      severity: 'CRITICAL',
      title: 'Nightly backup failed',
      message: 'Backup job exited with status 1. Investigate logs/backup-2025-05-23.log.',
      productId: null,
      userId: admin.id,
      isRead: false,
      createdAt: hoursAgo(8),
    },
    {
      type: 'PRODUCT_CREATED',
      severity: 'INFO',
      title: `New product: ${earbuds.name}`,
      message: `SKU ${earbuds.sku} added with initial stock ${earbuds.currentStock}.`,
      productId: earbuds.id,
      userId: null,
      isRead: false,
      createdAt: hoursAgo(50),
    },
    {
      type: 'PRODUCT_UPDATED',
      severity: 'INFO',
      title: `Product updated: ${lapTop.name}`,
      message: `SKU ${lapTop.sku} — fields changed: retailPrice, safetyStock.`,
      productId: lapTop.id,
      userId: null,
      isRead: true,
      readAt: hoursAgo(18),
      createdAt: hoursAgo(20),
    },
    {
      type: 'PRODUCT_DELETED',
      severity: 'WARNING',
      title: 'Product deleted: Legacy Bluetooth Speaker',
      message: 'SKU EL-SPK-099 was removed from the catalog.',
      productId: null,
      userId: admin.id,
      isRead: false,
      createdAt: hoursAgo(4),
    },
    {
      type: 'CATEGORY_CREATED',
      severity: 'INFO',
      title: 'New category: Sports',
      message: 'Equipment and gear',
      productId: null,
      userId: null,
      isRead: true,
      readAt: hoursAgo(60),
      createdAt: hoursAgo(70),
    },
    {
      type: 'CATEGORY_DELETED',
      severity: 'WARNING',
      title: 'Category deleted: Seasonal',
      message: 'Category "Seasonal" was removed.',
      productId: null,
      userId: admin.id,
      isRead: true,
      readAt: hoursAgo(80),
      createdAt: hoursAgo(90),
    },
  ];
  await prisma.notification.createMany({ data: notificationsValues });
  console.log(`  · ${notificationsValues.length} notifications`);

  console.log('✓ Seed complete.');
  console.log('  Login: admin@stockpile.dev / Password123!');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
