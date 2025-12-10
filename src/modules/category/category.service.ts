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
  CreateCategoryInput,
  GetCategoriesQuery,
  UpdateCategoryInput,
} from "./category.validation";
import { ICategory } from "./type";

interface CategoryRow extends RowDataPacket, ICategory {}
interface CountRow extends RowDataPacket {
  total: number;
}

export const CATEGORY_RESOURCE = "categories";

const defaultFields = [
  "id",
  "name",
  "description",
  "slug",
  "is_active",
  "parent_id",
  "created_at",
  "updated_at",
];

export class CategoryService {
  private static get pool() {
    return getPool();
  }

  static async list(query: GetCategoriesQuery) {
    const {
      search,
      is_active,
      parent_id,
      fields,
      page = 1,
      limit = 10,
      sortBy = "created_at",
      sortOrder = "desc",
    } = query || {};

    const cacheKey = generateCacheKey({
      resource: CATEGORY_RESOURCE,
      query: {
        search,
        is_active,
        parent_id,
        page,
        limit,
        sortBy,
        sortOrder,
        fields,
      },
    });
    const cached = await getCache<{
      data: Partial<ICategory>[];
      pagination: IPagination;
    }>(cacheKey);
    if (cached) return cached;

    let selectFields: string[];
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      selectFields =
        requestedFields.length > 0 ? requestedFields : defaultFields;
    } else {
      selectFields = defaultFields;
    }

    // Build WHERE conditions
    const conditions: string[] = ["is_deleted = FALSE"];
    const params: (string | number | boolean)[] = [];

    if (is_active !== undefined) {
      conditions.push("is_active = ?");
      params.push(is_active ? 1 : 0);
    }

    if (parent_id !== undefined) {
      conditions.push("parent_id = ?");
      params.push(parent_id);
    }

    if (search) {
      conditions.push("(name LIKE ? OR description LIKE ? OR slug LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.join(" AND ");

    // Validate sortBy to prevent SQL injection
    const allowedSortFields = [
      "id",
      "name",
      "slug",
      "is_active",
      "created_at",
      "updated_at",
    ];
    const safeSortBy = allowedSortFields.includes(sortBy!)
      ? sortBy
      : "created_at";
    const safeSortOrder = sortOrder === "asc" ? "ASC" : "DESC";

    const offset = (Number(page) - 1) * Number(limit);

    // Execute queries in parallel
    const [dataResult, countResult] = await Promise.all([
      this.pool.execute<CategoryRow[]>(
        `SELECT ${selectFields.join(
          ", "
        )} FROM categories WHERE ${whereClause} ORDER BY ${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`,
        [...params, String(limit), String(offset)]
      ),
      this.pool.execute<CountRow[]>(
        `SELECT COUNT(*) as total FROM categories WHERE ${whereClause}`,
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
      resource: `${CATEGORY_RESOURCE}:${id}`,
      query: { fields },
    });
    const cached = await getCache<Partial<ICategory>>(cacheKey);
    if (cached) return cached;

    let selectFields: string[];
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      selectFields =
        requestedFields.length > 0 ? requestedFields : defaultFields;
    } else {
      selectFields = defaultFields;
    }

    const [categories] = await this.pool.execute<CategoryRow[]>(
      `SELECT ${selectFields.join(
        ", "
      )} FROM categories WHERE id = ? AND is_deleted = FALSE`,
      [id]
    );

    const category = categories[0];
    if (!category) {
      throw createError.NotFound("Category not found");
    }

    await setCache(cacheKey, category);
    return category;
  }

  static async getBySlug(slug: string, fields?: string) {
    let selectFields: string[];
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f);
      selectFields =
        requestedFields.length > 0 ? requestedFields : defaultFields;
    } else {
      selectFields = defaultFields;
    }

    const [categories] = await this.pool.execute<CategoryRow[]>(
      `SELECT ${selectFields.join(
        ", "
      )} FROM categories WHERE slug = ? AND is_deleted = FALSE`,
      [slug]
    );

    const category = categories[0];
    if (!category) {
      throw createError.NotFound("Category not found");
    }

    return category;
  }

  static async create(data: CreateCategoryInput) {
    // Generate slug if not provided
    const slug = data.slug || generateSlug(data.name);

    // Check if slug exists
    const [existing] = await this.pool.execute<CategoryRow[]>(
      "SELECT id FROM categories WHERE slug = ? AND is_deleted = FALSE",
      [slug]
    );

    if (existing.length > 0) {
      throw createError.Conflict("Category with this slug already exists");
    }

    // Check if parent_id is valid
    if (data.parent_id) {
      const [parent] = await this.pool.execute<CategoryRow[]>(
        "SELECT id FROM categories WHERE id = ? AND is_deleted = FALSE",
        [data.parent_id]
      );

      if (parent.length === 0) {
        throw createError.BadRequest("Parent category not found");
      }
    }

    // Build insert query
    const fields = ["name", "slug"];
    const placeholders = ["?", "?"];
    const values: (string | boolean | number | null)[] = [data.name, slug];

    if (data.description !== undefined) {
      fields.push("description");
      placeholders.push("?");
      values.push(data.description);
    }

    if (data.is_active !== undefined) {
      fields.push("is_active");
      placeholders.push("?");
      values.push(data.is_active);
    }

    if (data.parent_id !== undefined) {
      fields.push("parent_id");
      placeholders.push("?");
      values.push(data.parent_id);
    }

    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO categories (${fields.join(
        ", "
      )}) VALUES (${placeholders.join(", ")})`,
      values
    );

    // Clear list cache
    await deleteCache(generateCacheKey({ resource: CATEGORY_RESOURCE }));

    return { id: result.insertId, slug };
  }

  static async update(id: number, data: UpdateCategoryInput) {
    // Check category exists
    const [existing] = await this.pool.execute<CategoryRow[]>(
      "SELECT id, slug FROM categories WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("Category not found");
    }

    // If slug is being updated, check for uniqueness
    if (data.slug && data.slug !== existing[0].slug) {
      const [slugExists] = await this.pool.execute<CategoryRow[]>(
        "SELECT id FROM categories WHERE slug = ? AND id != ? AND is_deleted = FALSE",
        [data.slug, id]
      );

      if (slugExists.length > 0) {
        throw createError.Conflict("Category with this slug already exists");
      }
    }

    // Check if parent_id is valid
    if (data.parent_id) {
      if (data.parent_id === id) {
        throw createError.BadRequest("Category cannot be its own parent");
      }

      const [parent] = await this.pool.execute<CategoryRow[]>(
        "SELECT id FROM categories WHERE id = ? AND is_deleted = FALSE",
        [data.parent_id]
      );

      if (parent.length === 0) {
        throw createError.BadRequest("Parent category not found");
      }
    }

    // Build update query dynamically
    const allowedFields = [
      "name",
      "description",
      "slug",
      "is_active",
      "parent_id",
    ];
    const updates: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(data)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updates.push(`${key} = ?`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      throw createError.BadRequest("No valid fields to update");
    }

    values.push(id);
    await this.pool.execute(
      `UPDATE categories SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    // Fetch updated category
    const [categories] = await this.pool.execute<CategoryRow[]>(
      "SELECT id, name, description, slug, is_active, parent_id, created_at, updated_at FROM categories WHERE id = ?",
      [id]
    );

    await deleteCache(
      generateCacheKey({ resource: `${CATEGORY_RESOURCE}:${id}` })
    );
    await deleteCache(generateCacheKey({ resource: CATEGORY_RESOURCE }));

    return categories[0];
  }

  static async changeStatus(id: number, is_active: boolean) {
    return this.update(id, { is_active });
  }

  static async remove(id: number) {
    // Soft delete - set is_deleted flag
    const [result] = await this.pool.execute<ResultSetHeader>(
      "UPDATE categories SET is_deleted = TRUE WHERE id = ? AND is_deleted = FALSE",
      [id]
    );

    if (result.affectedRows === 0) {
      throw createError.NotFound("Category not found");
    }

    await deleteCache(
      generateCacheKey({ resource: `${CATEGORY_RESOURCE}:${id}` })
    );
    await deleteCache(generateCacheKey({ resource: CATEGORY_RESOURCE }));

    return { id };
  }

  static async getChildren(parentId: number) {
    const [categories] = await this.pool.execute<CategoryRow[]>(
      "SELECT id, name, description, slug, is_active, parent_id, created_at, updated_at FROM categories WHERE parent_id = ? AND is_deleted = FALSE",
      [parentId]
    );

    return categories;
  }
}
