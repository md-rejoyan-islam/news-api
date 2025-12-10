import createError from "http-errors";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { IJwtPayload, ROLE } from "../../app/types";
import { getPool } from "../../config/db";
import secret from "../../config/secret";
import {
  deleteCache,
  generateCacheKey,
  getCache,
  setCache,
} from "../../utils/cache";
import generateToken, { verifyToken } from "../../utils/generate-token";
import { comparePassword, hashPassword } from "../../utils/password";
import { IUser } from "../users/type";
import { RegisterInput } from "./auth.validation";

interface UserRow extends RowDataPacket, IUser {}

export class AuthService {
  private static get pool() {
    return getPool();
  }

  static async register(payload: RegisterInput) {
    // Check if email exists
    const [existing] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE email = ?",
      [payload.email]
    );

    if (existing.length > 0) {
      throw createError.Conflict("Email already exists");
    }

    // Hash password
    const hashedPassword = await hashPassword(payload.password);

    // Insert user
    const [result] = await this.pool.execute<ResultSetHeader>(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [payload.name, payload.email, hashedPassword]
    );

    return { id: result.insertId };
  }

  static async login(email: string, password: string) {
    // Find user by email
    const [users] = await this.pool.execute<UserRow[]>(
      "SELECT id, name, email, password, role, is_active FROM users WHERE email = ? AND deleted_at IS NULL",
      [email]
    );

    const user = users[0];
    if (!user) {
      throw createError.Unauthorized("User not found");
    }

    if (!user.is_active) {
      throw createError.Unauthorized("Account is deactivated");
    }

    // Compare password
    const match = await comparePassword(password, user.password);
    if (!match) {
      throw createError.Unauthorized("Invalid email or password");
    }

    // Generate JWT token
    const tokenPayload: IJwtPayload = {
      id: user.id,
      email: user.email,
      role: user.role as ROLE,
    };

    const access_token = generateToken(tokenPayload, {
      secret: secret.jwt.secret_key,
      expiresIn: secret.jwt.accessTokenExpiresIn,
    });

    const refresh_token = generateToken(tokenPayload, {
      secret: secret.jwt.secret_key,
      expiresIn: secret.jwt.refreshTokenExpiresIn,
    });

    // Update last login
    await this.pool.execute(
      "UPDATE users SET last_login = NOW() WHERE id = ?",
      [user.id]
    );

    // Set cache for rate limiting support
    const cacheKey = generateCacheKey({ resource: `auth:login:${email}` });
    await setCache(
      cacheKey,
      {
        tokenPayload,
      },
      60
    );

    return {
      access_token,
      refresh_token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  static async refresh(token: string) {
    let decoded: IJwtPayload;

    try {
      decoded = verifyToken(token, secret.jwt.secret_key);
    } catch {
      throw createError.Unauthorized("Invalid or expired refresh token");
    }

    // Check if user exists
    const [users] = await this.pool.execute<UserRow[]>(
      "SELECT id, email, role FROM users WHERE id = ? AND deleted_at IS NULL",
      [decoded.id]
    );

    const user = users[0];
    if (!user) {
      throw createError.Unauthorized("User associated with token not found");
    }

    // Generate new access token
    const tokenPayload: IJwtPayload = {
      id: user.id,
      email: user.email,
      role: user.role as ROLE,
    };

    const access_token = generateToken(tokenPayload, {
      secret: secret.jwt.secret_key,
      expiresIn: secret.jwt.accessTokenExpiresIn,
    });

    return { access_token };
  }

  static async logout(userId: number) {
    // Invalidate possible auth caches
    await deleteCache(generateCacheKey({ resource: "me", query: { userId } }));
    return { success: true };
  }

  static async me(userId: number, fields?: string) {
    const cacheKey = generateCacheKey({
      resource: "me",
      query: { userId, fields },
    });
    const cached = await getCache<Partial<IUser>>(cacheKey);
    if (cached) return cached;

    // Build select fields - exclude sensitive fields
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
      [userId]
    );

    const user = users[0];
    if (!user) {
      throw createError.NotFound("User not found");
    }

    await setCache(cacheKey, user);
    return user;
  }

  static async updateMe(
    userId: number,
    data: Record<string, string | number | boolean>
  ) {
    // Check user exists
    const [existing] = await this.pool.execute<UserRow[]>(
      "SELECT id FROM users WHERE id = ? AND deleted_at IS NULL",
      [userId]
    );

    if (existing.length === 0) {
      throw createError.NotFound("User not found");
    }

    // Build update query dynamically
    const allowedFields = ["name", "email", "bio"];
    const updates: string[] = [];
    const values: (string | number | boolean)[] = [];

    for (const [key, value] of Object.entries(data)) {
      if (allowedFields.includes(key)) {
        updates.push(`${key} = ?`);
        values.push(value);
      }
    }

    if (updates.length === 0) {
      throw createError.BadRequest("No valid fields to update");
    }

    values.push(userId);
    await this.pool.execute(
      `UPDATE users SET ${updates.join(", ")} WHERE id = ?`,
      values
    );

    // Fetch updated user
    const [users] = await this.pool.execute<UserRow[]>(
      "SELECT id, name, email, bio, role, is_active, created_at, updated_at FROM users WHERE id = ?",
      [userId]
    );

    await deleteCache(generateCacheKey({ resource: "me", query: { userId } }));
    return users[0];
  }

  static async changeMyPassword(
    userId: number,
    old_password: string,
    new_password: string
  ) {
    // Get user with password
    const [users] = await this.pool.execute<UserRow[]>(
      "SELECT id, password FROM users WHERE id = ? AND deleted_at IS NULL",
      [userId]
    );

    const user = users[0];
    if (!user) {
      throw createError.NotFound("User not found");
    }

    // Verify old password
    const match = await comparePassword(old_password, user.password);
    if (!match) {
      throw createError.Unauthorized("Old password incorrect");
    }

    // Hash new password and update
    const hashedPassword = await hashPassword(new_password);
    await this.pool.execute("UPDATE users SET password = ? WHERE id = ?", [
      hashedPassword,
      userId,
    ]);

    await deleteCache(generateCacheKey({ resource: "me", query: { userId } }));
    return { id: userId };
  }
}
