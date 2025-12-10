import createError from "http-errors";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { IPagination } from "../../app/types";
import { getPool } from "../../config/db";
import {
  deleteCache,
  generateCacheKey,
  getCache,
  setCache,
} from "../../utils/cache";
import { generateSlug } from "../../utils/generate-slug";
import {
  CreateNewsInput,
  GetNewsQuery,
  UpdateNewsInput,
} from "./news.validation";
import { INewsMeta, INewsViewMeta, INewsWithRelations } from "./type";

interface NewsRow extends RowDataPacket, INewsWithRelations {}
interface CountRow extends RowDataPacket {
  total: number;
}

export const NEWS_RESOURCE = "news";

const defaultFields = [
  "n.id",
  "n.title",
  "n.content",
  "n.slug",
  "n.author_id",
  "n.category_id",
  "n.is_featured",
  "n.published_at",
  "n.created_at",
  "n.updated_at",
];

const defaultFieldsWithRelations = [
  ...defaultFields,
  "u.name as author_name",
  "u.email as author_email",
  "c.name as category_name",
  "c.slug as category_slug",
];

export class NewsService {
  private static get pool() {
    return getPool();
  }

  static async list(query: GetNewsQuery) {
    const {
      search,
      category_id,
      author_id,
      is_featured,
      is_published,
      fields,
      page = 1,
      limit = 10,
      sortBy = "created_at",
      sortOrder = "desc",
    } = query || {};

    const cacheKey = generateCacheKey({
      resource: NEWS_RESOURCE,
      query: {
        search,
        category_id,
        author_id,
        is_featured,
        is_published,
        page,
        limit,
        sortBy,
        sortOrder,
        fields,
      },
    });
    const cached = await getCache<{
      data: Partial<INewsWithRelations>[];
      pagination: IPagination;
    }>(cacheKey);
    if (cached) return cached;

    // Use fields with relations for list
    let selectFields = defaultFieldsWithRelations;
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      if (requestedFields.length > 0) {
        selectFields = requestedFields.map((f) => `n.${f}`);
      }
    }

    // Build WHERE conditions
    const conditions: string[] = ["n.is_deleted = FALSE"];
    const params: (string | number | boolean)[] = [];

    if (category_id !== undefined) {
      conditions.push("n.category_id = ?");
      params.push(category_id);
    }

    if (author_id !== undefined) {
      conditions.push("n.author_id = ?");
      params.push(author_id);
    }

    if (is_featured !== undefined) {
      conditions.push("n.is_featured = ?");
      params.push(is_featured ? 1 : 0);
    }

    if (is_published === true) {
      conditions.push("n.published_at IS NOT NULL");
    } else if (is_published === false) {
      conditions.push("n.published_at IS NULL");
    }

    if (search) {
      conditions.push("(n.title LIKE ? OR n.content LIKE ? OR n.slug LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.join(" AND ");

    // Validate sortBy to prevent SQL injection
    const allowedSortFields = [
      "id",
      "title",
      "slug",
      "is_featured",
      "published_at",
      "created_at",
      "updated_at",
    ];
    const safeSortBy = allowedSortFields.includes(sortBy!)
      ? `n.${sortBy}`
      : "n.created_at";
    const safeSortOrder = sortOrder === "asc" ? "ASC" : "DESC";

    const offset = (Number(page) - 1) * Number(limit);

    // Execute queries in parallel
    const [dataResult, countResult] = await Promise.all([
      this.pool.execute<NewsRow[]>(
        `SELECT ${selectFields.join(", ")}
         FROM news n
         LEFT JOIN users u ON n.author_id = u.id
         LEFT JOIN categories c ON n.category_id = c.id
         WHERE ${whereClause}
         ORDER BY ${safeSortBy} ${safeSortOrder}
         LIMIT ? OFFSET ?`,
        [...params, String(limit), String(offset)]
      ),
      this.pool.execute<CountRow[]>(
        `SELECT COUNT(*) as total FROM news n WHERE ${whereClause}`,
        params
      ),
    ]);

    const data = dataResult[0];
    const total = countResult[0][0]?.total || 0;

    const pagination: IPagination = {
      items: total,
      limit: Number(limit),
      page: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
    };

    const payload = { data, pagination };
    await setCache(cacheKey, payload);
    return payload;
  }

  static async getById(id: number, fields?: string) {
    const cacheKey = generateCacheKey({
      resource: `${NEWS_RESOURCE}:${id}`,
      query: { fields },
    });
    const cached = await getCache<Partial<INewsWithRelations>>(cacheKey);
    if (cached) return cached;

    let selectFields = defaultFieldsWithRelations;
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      if (requestedFields.length > 0) {
        selectFields = requestedFields.map((f) => `n.${f}`);
      }
    }

    const [news] = await this.pool.execute<NewsRow[]>(
      `SELECT ${selectFields.join(", ")}
       FROM news n
       LEFT JOIN users u ON n.author_id = u.id
       LEFT JOIN categories c ON n.category_id = c.id
       WHERE n.id = ? AND n.is_deleted = FALSE`,
      [id]
    );

    const article = news[0];
    if (!article) {
      throw createError.NotFound("News article not found");
    }

    await setCache(cacheKey, article);
    return article;
  }

  static async getBySlug(slug: string, fields?: string) {
    let selectFields = defaultFieldsWithRelations;
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      if (requestedFields.length > 0) {
        selectFields = requestedFields.map((f) => `n.${f}`);
      }
    }

    const [news] = await this.pool.execute<NewsRow[]>(
      `SELECT ${selectFields.join(", ")}
       FROM news n
       LEFT JOIN users u ON n.author_id = u.id
       LEFT JOIN categories c ON n.category_id = c.id
       WHERE n.slug = ? AND n.is_deleted = FALSE`,
      [slug]
    );

    const article = news[0];
    if (!article) {
      throw createError.NotFound("News article not found");
    }

    return article;
  }

  static async create(authorId: number, data: CreateNewsInput) {
    // Generate slug if not provided
    const slug = data.slug || generateSlug(data.title);

    // Check if slug exists
    const [existingSlug] = await this.pool.execute<NewsRow[]>(
      "SELECT id FROM news WHERE slug = ? AND is_deleted = FALSE",
      [slug]
    );

    if (existingSlug.length > 0) {
      throw createError.Conflict("News article with this slug already exists");
    }

    // Check if category exists
    const [category] = await this.pool.execute<RowDataPacket[]>(
      "SELECT id FROM categories WHERE id = ? AND is_deleted = FALSE",
      [data.category_id]
    );

    if (category.length === 0) {
      throw createError.BadRequest("Category not found");
    }

    // Build insert query
    const insertFields = [
      "title",
      "content",
      "slug",
      "author_id",
      "category_id",
    ];
    const placeholders = ["?", "?", "?", "?", "?"];
    const values: (string | number | boolean | null)[] = [
      data.title,
      data.content,
      slug,
      authorId,
      data.category_id,
    ];

    if (data.is_featured !== undefined) {
      insertFields.push("is_featured");
      placeholders.push("?");
      values.push(data.is_featured);
    }

    if (data.published_at !== undefined) {
      insertFields.push("published_at");
      placeholders.push("?");
      // Convert ISO format to MySQL datetime format (or null)
      const publishedAt = data.published_at
        ? new Date(data.published_at).toISOString().slice(0, 19).replace("T", " ")
        : null;
      values.push(publishedAt);
    }

    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO news (${insertFields.join(
        ", "
      )}) VALUES (${placeholders.join(", ")})`,
      values
    );

    // Clear list cache
    await deleteCache(generateCacheKey({ resource: NEWS_RESOURCE }));

    return { id: result.insertId, slug };
  }

  static async update(id: number, data: UpdateNewsInput) {
    // Check news exists
    const [existing] = await this.pool.execute<NewsRow[]>(
      "SELECT id, slug FROM news WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("News article not found");
    }

    // If slug is being updated, check for uniqueness
    if (data.slug && data.slug !== existing[0].slug) {
      const [slugExists] = await this.pool.execute<NewsRow[]>(
        "SELECT id FROM news WHERE slug = ? AND id != ? AND is_deleted = FALSE",
        [data.slug, id]
      );

      if (slugExists.length > 0) {
        throw createError.Conflict(
          "News article with this slug already exists"
        );
      }
    }

    // Check if category exists if being updated
    if (data.category_id) {
      const [category] = await this.pool.execute<RowDataPacket[]>(
        "SELECT id FROM categories WHERE id = ? AND is_deleted = FALSE",
        [data.category_id]
      );

      if (category.length === 0) {
        throw createError.BadRequest("Category not found");
      }
    }

    // Build update query dynamically
    const allowedFields = [
      "title",
      "content",
      "slug",
      "category_id",
      "is_featured",
      "published_at",
    ];
    const updates: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(data)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updates.push(`${key} = ?`);
        // Convert published_at ISO format to MySQL datetime format
        if (key === "published_at" && value) {
          values.push(
            new Date(value as string).toISOString().slice(0, 19).replace("T", " ")
          );
        } else {
          values.push(value);
        }
      }
    }

    if (updates.length === 0) {
      throw createError.BadRequest("No valid fields to update");
    }

    values.push(id);
    await this.pool.execute(
      `UPDATE news SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    // Fetch updated news
    const [news] = await this.pool.execute<NewsRow[]>(
      `SELECT n.*, u.name as author_name, c.name as category_name
       FROM news n
       LEFT JOIN users u ON n.author_id = u.id
       LEFT JOIN categories c ON n.category_id = c.id
       WHERE n.id = ?`,
      [id]
    );

    await deleteCache(generateCacheKey({ resource: `${NEWS_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: NEWS_RESOURCE }));

    return news[0];
  }

  static async toggleFeatured(id: number, is_featured: boolean) {
    return this.update(id, { is_featured });
  }

  static async publish(id: number, published_at?: string | null) {
    // Check news exists
    const [existing] = await this.pool.execute<NewsRow[]>(
      "SELECT id FROM news WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("News article not found");
    }

    // Convert ISO format to MySQL datetime format
    const publishDate = published_at
      ? new Date(published_at).toISOString().slice(0, 19).replace("T", " ")
      : new Date().toISOString().slice(0, 19).replace("T", " ");

    await this.pool.execute("UPDATE news SET published_at = ? WHERE id = ?", [
      publishDate,
      id,
    ]);

    await deleteCache(generateCacheKey({ resource: `${NEWS_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: NEWS_RESOURCE }));

    return { id, published_at: publishDate };
  }

  static async unpublish(id: number) {
    // Check news exists
    const [existing] = await this.pool.execute<NewsRow[]>(
      "SELECT id FROM news WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("News article not found");
    }

    await this.pool.execute(
      "UPDATE news SET published_at = NULL WHERE id = ?",
      [id]
    );

    await deleteCache(generateCacheKey({ resource: `${NEWS_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: NEWS_RESOURCE }));

    return { id, published_at: null };
  }

  static async remove(id: number) {
    // Soft delete - set is_deleted flag
    const [result] = await this.pool.execute<ResultSetHeader>(
      "UPDATE news SET is_deleted = TRUE WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (result.affectedRows === 0) {
      throw createError.NotFound("News article not found");
    }

    await deleteCache(generateCacheKey({ resource: `${NEWS_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: NEWS_RESOURCE }));

    return { id };
  }

  static async getByCategory(categoryId: number, query: GetNewsQuery) {
    return this.list({ ...query, category_id: categoryId });
  }

  static async getByAuthor(authorId: number, query: GetNewsQuery) {
    return this.list({ ...query, author_id: authorId });
  }

  static async getFeatured(query: GetNewsQuery) {
    return this.list({ ...query, is_featured: true, is_published: true });
  }

  // Track view for analytics - stores meta data in news table
  static async trackView(
    newsId: number,
    viewData: {
      ip: string;
      device_type?: string;
      browser?: string;
      location?: string;
    }
  ) {
    // Check news exists
    const [existing] = await this.pool.execute<
      (RowDataPacket & { meta: INewsMeta | null })[]
    >("SELECT id, meta FROM news WHERE id = ? AND is_deleted = FALSE", [
      newsId,
    ]);

    if (existing.length === 0) {
      return null;
    }

    const currentMeta: INewsMeta = existing[0].meta || {
      views: [],
      view_count: 0,
    };

    const newView: INewsViewMeta = {
      ip: viewData.ip,
      device_type: viewData.device_type || null,
      browser: viewData.browser || null,
      location: viewData.location || null,
      timestamp: new Date().toISOString(),
    };

    // Add new view and increment count
    currentMeta.views.push(newView);
    currentMeta.view_count += 1;

    // Update meta in database
    await this.pool.execute("UPDATE news SET meta = ? WHERE id = ?", [
      JSON.stringify(currentMeta),
      newsId,
    ]);

    return { view_count: currentMeta.view_count };
  }

  // Get view count for a news article
  static async getViewCount(newsId: number): Promise<number> {
    const [result] = await this.pool.execute<
      (RowDataPacket & { meta: INewsMeta | null })[]
    >("SELECT meta FROM news WHERE id = ? AND is_deleted = FALSE", [newsId]);

    if (result.length === 0) {
      return 0;
    }

    return result[0].meta?.view_count || 0;
  }
}
