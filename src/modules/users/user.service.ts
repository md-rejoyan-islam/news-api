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
import { hashPassword } from "../../utils/password";
import { IUser } from "./type";
import { GetUsersQuery } from "./user.validation";

interface UserRow extends RowDataPacket, IUser {}
interface CountRow extends RowDataPacket {
  total: number;
}

const sensitiveFields = ["password"];
const defaultFields = [
  "id",
  "name",
  "email",
  "bio",
  "role",
  "is_active",
  "last_login",
  "created_at",
  "updated_at",
];

export const USER_RESOURCE = "users";

export class UserService {
  private static get pool() {
    return getPool();
  }

  static async list(query: GetUsersQuery) {
    const {
      search,
      role,
      fields,
      page = 1,
      limit = 10,
      sortBy = "created_at",
      sortOrder = "desc",
    } = query || {};

    const cacheKey = generateCacheKey({
      resource: USER_RESOURCE,
      query: { search, role, page, limit, sortBy, sortOrder, fields },
    });
    const cached = await getCache<{
      data: Partial<IUser>[];
      pagination: IPagination;
    }>(cacheKey);
    if (cached) return cached;

    let selectFields: string[];
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f && !sensitiveFields.includes(f));
      selectFields =
        requestedFields.length > 0 ? requestedFields : defaultFields;
    } else {
      selectFields = defaultFields;
    }

    // Build WHERE conditions
    const conditions: string[] = ["deleted_at IS NULL"];
    const params: (string | number)[] = [];

    if (role) {
      conditions.push("role = ?");
      params.push(role);
    }

    if (search) {
      conditions.push("(name LIKE ? OR email LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.join(" AND ");

    // Validate sortBy to prevent SQL injection
    const allowedSortFields = [
      "id",
      "name",
      "email",
      "role",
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
      this.pool.execute<UserRow[]>(
        `SELECT ${selectFields.join(
          ", "
        )} FROM users WHERE ${whereClause} ORDER BY ${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`,
        [...params, String(limit), String(offset)]
      ),
      this.pool.execute<CountRow[]>(
        `SELECT COUNT(*) as total FROM users WHERE ${whereClause}`,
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
      resource: `${USER_RESOURCE}:${id}`,
      query: { fields },
    });
    const cached = await getCache<Partial<IUser>>(cacheKey);
    if (cached) return cached;

    let selectFields: string[];
    if (fields) {
      const requestedFields = fields
        .split(",")
        .map((f) => f.trim())
        .filter((f) => f && !sensitiveFields.includes(f));
      selectFields =
        requestedFields.length > 0 ? requestedFields : defaultFields;
    } else {
      selectFields = defaultFields;
    }

    const [users] = await this.pool.execute<UserRow[]>(
      `SELECT ${selectFields.join(
        ", "
      )} FROM users WHERE id = ? AND deleted_at IS NULL`,
      [id]
    );

    const user = users[0];
    if (!user) {
      throw createError.NotFound("User not found");
    }

    await setCache(cacheKey, user);
    return user;
  }

  static async create(data: {
    name?: string;
    email: string;
    password: string;
    role?: string;
    is_active?: boolean;
  }) {
    // Check if email exists
    const [existing] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE email = ?",
      [data.email]
    );

    if (existing.length > 0) {
      throw createError.Conflict("Email already in use");
    }

    // Hash password
    const hashedPassword = await hashPassword(data.password);

    // Build insert query
    const fields = ["email", "password"];
    const placeholders = ["?", "?"];
    const values: (string | boolean)[] = [data.email, hashedPassword];

    if (data.name) {
      fields.push("name");
      placeholders.push("?");
      values.push(data.name);
    }

    if (data.role) {
      fields.push("role");
      placeholders.push("?");
      values.push(data.role);
    }

    if (data.is_active !== undefined) {
      fields.push("is_active");
      placeholders.push("?");
      values.push(data.is_active);
    }

    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO users (${fields.join(", ")}) VALUES (${placeholders.join(
        ", "
      )})`,
      values
    );

    await deleteCache(generateCacheKey({ resource: USER_RESOURCE }));
    return { id: result.insertId };
  }

  static async update(id: number, data: Record<string, unknown>) {
    // Check user exists
    const [existing] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE id = ? AND deleted_at IS NULL",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("User not found");
    }

    // Build update query dynamically
    const allowedFields = ["name", "email", "bio", "role", "is_active"];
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
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    // Fetch updated user
    const [users] = await this.pool.execute<UserRow[]>(
      "SELECT id, name, email, bio, role, is_active, last_login, created_at, updated_at FROM users WHERE id = ?",
      [id]
    );

    await deleteCache(generateCacheKey({ resource: `${USER_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: USER_RESOURCE }));
    return users[0];
  }

  static async changeStatus(id: number, is_active: boolean) {
    return this.update(id, { is_active });
  }

  static async changePassword(id: number, password: string) {
    // Check user exists
    const [existing] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE id = ? AND deleted_at IS NULL",
      [id]
    );

    if (existing.length === 0) {
      throw createError.NotFound("User not found");
    }

    const hashedPassword = await hashPassword(password);
    await this.pool.execute("UPDATE users SET password = ? WHERE id = ?", [
      hashedPassword,
      id,
    ]);

    await deleteCache(generateCacheKey({ resource: `${USER_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: USER_RESOURCE }));
    return { id };
  }

  static async remove(id: number) {
    // Soft delete - set deleted_at timestamp
    const [result] = await this.pool.execute<ResultSetHeader>(
      "UPDATE users SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL",
      [id]
    );

    if (result.affectedRows === 0) {
      throw createError.NotFound("User not found");
    }

    await deleteCache(generateCacheKey({ resource: `${USER_RESOURCE}:${id}` }));
    await deleteCache(generateCacheKey({ resource: USER_RESOURCE }));
    return { id };
  }
}
