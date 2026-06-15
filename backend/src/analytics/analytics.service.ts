import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface DashboardKpis {
  totalSkus: number;
  totalUnits: number;
  totalInventoryValue: number;
  lowStockAlerts: number;
}

export interface TrendBucket {
  bucket: string;
  inbound: number;
  outbound: number;
}

export interface CategoryDistribution {
  category: string;
  units: number;
  value: number;
}

export interface LowStockItem {
  id: string;
  sku: string;
  name: string;
  currentStock: number;
  safetyStock: number;
  category: string;
}

export interface DashboardPayload {
  kpis: DashboardKpis;
  trends: TrendBucket[];
  categoryDistribution: CategoryDistribution[];
  lowStock: LowStockItem[];
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(months = 6): Promise<DashboardPayload> {
    const [kpis, trends, distribution, lowStock] = await Promise.all([
      this.getKpis(),
      this.getTrends(months),
      this.getCategoryDistribution(),
      this.getLowStock(),
    ]);
    return { kpis, trends, categoryDistribution: distribution, lowStock };
  }

  private async getKpis(): Promise<DashboardKpis> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        totalSkus: bigint | number;
        totalUnits: string | number;
        totalInventoryValue: string | number;
        lowStockAlerts: string | number;
      }>
    >`
      SELECT
        COUNT(*) AS totalSkus,
        COALESCE(SUM(current_stock), 0) AS totalUnits,
        COALESCE(SUM(current_stock * purchase_price), 0) AS totalInventoryValue,
        COALESCE(SUM(CASE WHEN current_stock <= safety_stock THEN 1 ELSE 0 END), 0) AS lowStockAlerts
      FROM products
    `;
    const agg = rows[0];
    return {
      totalSkus: Number(agg?.totalSkus ?? 0),
      totalUnits: Number(agg?.totalUnits ?? 0),
      totalInventoryValue: Number(agg?.totalInventoryValue ?? 0),
      lowStockAlerts: Number(agg?.lowStockAlerts ?? 0),
    };
  }

  private async getTrends(months: number): Promise<TrendBucket[]> {
    const from = new Date();
    from.setMonth(from.getMonth() - (months - 1));
    from.setDate(1);
    from.setHours(0, 0, 0, 0);

    const rows = await this.prisma.$queryRaw<
      Array<{ bucket: string; inbound: string | number; outbound: string | number }>
    >`
      SELECT
        DATE_FORMAT(occurred_at, '%Y-%m') AS bucket,
        COALESCE(SUM(CASE WHEN type = 'INBOUND' THEN quantity ELSE 0 END), 0) AS inbound,
        COALESCE(SUM(CASE WHEN type = 'OUTBOUND' THEN quantity ELSE 0 END), 0) AS outbound
      FROM stock_transactions
      WHERE occurred_at >= ${from}
      GROUP BY DATE_FORMAT(occurred_at, '%Y-%m')
      ORDER BY bucket
    `;

    const map = new Map(rows.map((r) => [r.bucket, r]));
    const result: TrendBucket[] = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(from.getFullYear(), from.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = map.get(key);
      result.push({
        bucket: key,
        inbound: Number(row?.inbound ?? 0),
        outbound: Number(row?.outbound ?? 0),
      });
    }
    return result;
  }

  private async getCategoryDistribution(): Promise<CategoryDistribution[]> {
    const rows = await this.prisma.$queryRaw<
      Array<{ category: string; units: string | number; value: string | number }>
    >`
      SELECT
        c.name AS category,
        COALESCE(SUM(p.current_stock), 0) AS units,
        COALESCE(SUM(p.current_stock * p.purchase_price), 0) AS value
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id, c.name
      ORDER BY c.name
    `;

    return rows.map((r) => ({
      category: r.category,
      units: Number(r.units),
      value: Number(r.value),
    }));
  }

  private async getLowStock(): Promise<LowStockItem[]> {
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        sku: string;
        name: string;
        currentStock: number | string;
        safetyStock: number | string;
        category: string;
      }>
    >`
      SELECT
        p.id AS id,
        p.sku AS sku,
        p.name AS name,
        p.current_stock AS currentStock,
        p.safety_stock AS safetyStock,
        c.name AS category
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      WHERE p.current_stock <= p.safety_stock
      ORDER BY p.current_stock
      LIMIT 20
    `;

    return rows.map((r) => ({
      id: r.id,
      sku: r.sku,
      name: r.name,
      currentStock: Number(r.currentStock),
      safetyStock: Number(r.safetyStock),
      category: r.category,
    }));
  }
}
