import type { RowDataPacket } from "mysql2";
import { getPool } from "../../config/db";
import { INewsMeta } from "../news/type";

export interface DateRangeQuery {
  start_date?: string;
  end_date?: string;
  period?: "today" | "week" | "month" | "year";
}

interface OverviewRow extends RowDataPacket {
  total_news: number;
  total_categories: number;
  total_users: number;
  published_news: number;
  draft_news: number;
  featured_news: number;
}

// Helper to build date conditions
const buildDateCondition = (
  query: DateRangeQuery,
  dateField: string
): { condition: string; params: string[] } => {
  const conditions: string[] = [];
  const params: string[] = [];

  if (query.period) {
    switch (query.period) {
      case "today":
        conditions.push(`DATE(${dateField}) = CURDATE()`);
        break;
      case "week":
        conditions.push(`${dateField} >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)`);
        break;
      case "month":
        conditions.push(`${dateField} >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`);
        break;
      case "year":
        conditions.push(`${dateField} >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR)`);
        break;
    }
  } else {
    if (query.start_date) {
      conditions.push(`${dateField} >= ?`);
      params.push(query.start_date);
    }
    if (query.end_date) {
      conditions.push(`${dateField} <= ?`);
      params.push(`${query.end_date} 23:59:59`);
    }
  }

  return {
    condition: conditions.length > 0 ? conditions.join(" AND ") : "",
    params,
  };
};

export class AnalyticsService {
  private static get pool() {
    return getPool();
  }

  // Dashboard overview - counts from all tables with date filter
  static async getDashboardOverview(query?: DateRangeQuery) {
    const { condition, params } = buildDateCondition(query || {}, "created_at");

    const dateFilter = condition ? `AND ${condition}` : "";

    const [result] = await this.pool.execute<OverviewRow[]>(
      `SELECT
        (SELECT COUNT(*) FROM news WHERE is_deleted = FALSE ${dateFilter}) as total_news,
        (SELECT COUNT(*) FROM categories WHERE is_deleted = FALSE) as total_categories,
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL) as total_users,
        (SELECT COUNT(*) FROM news WHERE is_deleted = FALSE AND published_at IS NOT NULL ${dateFilter}) as published_news,
        (SELECT COUNT(*) FROM news WHERE is_deleted = FALSE AND published_at IS NULL ${dateFilter}) as draft_news,
        (SELECT COUNT(*) FROM news WHERE is_deleted = FALSE AND is_featured = TRUE ${dateFilter}) as featured_news`,
      [...params, ...params, ...params, ...params]
    );

    return result[0];
  }

  // Get total views with date filter
  static async getTotalViews(query?: DateRangeQuery) {
    const [result] = await this.pool.execute<
      (RowDataPacket & { id: number; meta: INewsMeta | null })[]
    >("SELECT id, meta FROM news WHERE is_deleted = FALSE AND meta IS NOT NULL");

    let totalViews = 0;
    const uniqueIps = new Set<string>();

    for (const row of result) {
      if (row.meta?.views) {
        for (const view of row.meta.views) {
          // Filter by date range if provided
          if (query?.start_date || query?.end_date || query?.period) {
            const viewDate = new Date(view.timestamp);
            const now = new Date();

            if (query.period) {
              let startDate: Date;
              switch (query.period) {
                case "today":
                  startDate = new Date(now.setHours(0, 0, 0, 0));
                  break;
                case "week":
                  startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                  break;
                case "month":
                  startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                  break;
                case "year":
                  startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
                  break;
                default:
                  startDate = new Date(0);
              }
              if (viewDate < startDate) continue;
            } else {
              if (query.start_date && viewDate < new Date(query.start_date))
                continue;
              if (
                query.end_date &&
                viewDate > new Date(`${query.end_date} 23:59:59`)
              )
                continue;
            }
          }

          totalViews += 1;
          uniqueIps.add(view.ip);
        }
      }
    }

    return {
      total_views: totalViews,
      unique_visitors: uniqueIps.size,
      articles_with_views: result.length,
    };
  }

  // Get most viewed news articles
  static async getMostViewedNews(limit: number = 10) {
    const [result] = await this.pool.execute<
      (RowDataPacket & {
        id: number;
        title: string;
        slug: string;
        category_name: string;
        author_name: string;
        is_featured: boolean;
        published_at: Date | null;
        meta: INewsMeta | null;
      })[]
    >(
      `SELECT
        n.id,
        n.title,
        n.slug,
        c.name as category_name,
        u.name as author_name,
        n.is_featured,
        n.published_at,
        n.meta
      FROM news n
      LEFT JOIN categories c ON n.category_id = c.id
      LEFT JOIN users u ON n.author_id = u.id
      WHERE n.is_deleted = FALSE AND n.meta IS NOT NULL
      ORDER BY JSON_EXTRACT(n.meta, '$.view_count') DESC
      LIMIT ?`,
      [String(limit)]
    );

    return result.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      category_name: row.category_name,
      author_name: row.author_name,
      is_featured: row.is_featured,
      published_at: row.published_at,
      view_count: row.meta?.view_count || 0,
    }));
  }

  // Get view statistics by device type with date filter
  static async getViewsByDevice(query?: DateRangeQuery) {
    const [result] = await this.pool.execute<
      (RowDataPacket & { meta: INewsMeta | null })[]
    >("SELECT meta FROM news WHERE is_deleted = FALSE AND meta IS NOT NULL");

    const deviceStats: Record<string, number> = {
      desktop: 0,
      mobile: 0,
      tablet: 0,
    };

    for (const row of result) {
      if (row.meta?.views) {
        for (const view of row.meta.views) {
          // Filter by date range if provided
          if (query?.start_date || query?.end_date || query?.period) {
            const viewDate = new Date(view.timestamp);
            const now = new Date();

            if (query.period) {
              let startDate: Date;
              switch (query.period) {
                case "today":
                  startDate = new Date(now.setHours(0, 0, 0, 0));
                  break;
                case "week":
                  startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                  break;
                case "month":
                  startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                  break;
                case "year":
                  startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
                  break;
                default:
                  startDate = new Date(0);
              }
              if (viewDate < startDate) continue;
            } else {
              if (query.start_date && viewDate < new Date(query.start_date))
                continue;
              if (
                query.end_date &&
                viewDate > new Date(`${query.end_date} 23:59:59`)
              )
                continue;
            }
          }

          const device = view.device_type || "desktop";
          deviceStats[device] = (deviceStats[device] || 0) + 1;
        }
      }
    }

    return deviceStats;
  }

  // Get views by hour (peak engagement times) with date filter
  static async getViewsByHour(query?: DateRangeQuery) {
    const [result] = await this.pool.execute<
      (RowDataPacket & { meta: INewsMeta | null })[]
    >("SELECT meta FROM news WHERE is_deleted = FALSE AND meta IS NOT NULL");

    const hourlyStats: Record<number, number> = {};
    for (let i = 0; i < 24; i++) {
      hourlyStats[i] = 0;
    }

    for (const row of result) {
      if (row.meta?.views) {
        for (const view of row.meta.views) {
          const viewDate = new Date(view.timestamp);

          // Filter by date range if provided
          if (query?.start_date || query?.end_date || query?.period) {
            const now = new Date();

            if (query.period) {
              let startDate: Date;
              switch (query.period) {
                case "today":
                  startDate = new Date(now.setHours(0, 0, 0, 0));
                  break;
                case "week":
                  startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                  break;
                case "month":
                  startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                  break;
                case "year":
                  startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
                  break;
                default:
                  startDate = new Date(0);
              }
              if (viewDate < startDate) continue;
            } else {
              if (query.start_date && viewDate < new Date(query.start_date))
                continue;
              if (
                query.end_date &&
                viewDate > new Date(`${query.end_date} 23:59:59`)
              )
                continue;
            }
          }

          const hour = viewDate.getHours();
          hourlyStats[hour] = (hourlyStats[hour] || 0) + 1;
        }
      }
    }

    return hourlyStats;
  }

  // Get user post analytics - posts created by each user
  static async getUserPostAnalytics(query?: DateRangeQuery) {
    const { condition, params } = buildDateCondition(
      query || {},
      "n.created_at"
    );

    const dateFilter = condition ? `AND ${condition}` : "";

    const [result] = await this.pool.execute<
      (RowDataPacket & {
        user_id: number;
        user_name: string;
        user_email: string;
        role: string;
        total_posts: number;
        published_posts: number;
        draft_posts: number;
        featured_posts: number;
      })[]
    >(
      `SELECT
        u.id as user_id,
        u.name as user_name,
        u.email as user_email,
        u.role,
        COUNT(n.id) as total_posts,
        SUM(CASE WHEN n.published_at IS NOT NULL THEN 1 ELSE 0 END) as published_posts,
        SUM(CASE WHEN n.published_at IS NULL THEN 1 ELSE 0 END) as draft_posts,
        SUM(CASE WHEN n.is_featured = TRUE THEN 1 ELSE 0 END) as featured_posts
      FROM users u
      LEFT JOIN news n ON u.id = n.author_id AND n.is_deleted = FALSE ${dateFilter}
      WHERE u.deleted_at IS NULL AND u.role IN ('admin', 'editor')
      GROUP BY u.id, u.name, u.email, u.role
      ORDER BY total_posts DESC`,
      params
    );

    return result;
  }
}
