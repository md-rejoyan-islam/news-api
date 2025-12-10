import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getPool } from "../../config/db";

import categoriesData from "../../../data/categories.json";
import newsData from "../../../data/news.json";
import usersData from "../../../data/users.json";
import { hashPassword } from "../../utils/password";

interface UserData {
  name: string;
  email: string;
  password: string;
  role: string;
  status: string;
}

interface CategoryData {
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
}

interface NewsData {
  title: string;
  slug: string;
  content: string;
  category_slug: string;
  is_featured: boolean;
  is_published: boolean;
}

export class SeedService {
  private static get pool() {
    return getPool();
  }

  // Seed users
  static async seedUsers(): Promise<{ inserted: number; skipped: number }> {
    let inserted = 0;
    let skipped = 0;

    for (const user of usersData as UserData[]) {
      // Check if user already exists
      const [existing] = await this.pool.execute<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ?",
        [user.email]
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      // Hash password
      const hashedPassword = await hashPassword(user.password);

      await this.pool.execute<ResultSetHeader>(
        `INSERT INTO users (name, email, password, role, status) VALUES (?, ?, ?, ?, ?)`,
        [user.name, user.email, hashedPassword, user.role, user.status]
      );
      inserted++;
    }

    return { inserted, skipped };
  }

  // Seed categories
  static async seedCategories(): Promise<{
    inserted: number;
    skipped: number;
  }> {
    let inserted = 0;
    let skipped = 0;

    for (const category of categoriesData as CategoryData[]) {
      // Check if category already exists
      const [existing] = await this.pool.execute<RowDataPacket[]>(
        "SELECT id FROM categories WHERE slug = ? AND is_deleted = FALSE",
        [category.slug]
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      await this.pool.execute<ResultSetHeader>(
        `INSERT INTO categories (name, slug, description, is_active) VALUES (?, ?, ?, ?)`,
        [category.name, category.slug, category.description, category.is_active]
      );
      inserted++;
    }

    return { inserted, skipped };
  }

  // Seed news
  static async seedNews(): Promise<{ inserted: number; skipped: number }> {
    let inserted = 0;
    let skipped = 0;

    // Get category mapping
    const [categories] = await this.pool.execute<
      (RowDataPacket & { id: number; slug: string })[]
    >("SELECT id, slug FROM categories WHERE is_deleted = FALSE");
    const categoryMap = new Map(categories.map((c) => [c.slug, c.id]));

    // Get first admin/editor user for author_id
    const [users] = await this.pool.execute<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM users WHERE role IN ('admin', 'editor') AND deleted_at IS NULL ORDER BY id LIMIT 10"
    );

    if (users.length === 0) {
      throw new Error("No admin/editor users found. Please seed users first.");
    }

    let userIndex = 0;

    for (const news of newsData as NewsData[]) {
      // Check if news already exists
      const [existing] = await this.pool.execute<RowDataPacket[]>(
        "SELECT id FROM news WHERE slug = ? AND is_deleted = FALSE",
        [news.slug]
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const categoryId = categoryMap.get(news.category_slug);
      if (!categoryId) {
        skipped++;
        continue;
      }

      // Rotate through available authors
      const authorId = users[userIndex % users.length].id;
      userIndex++;

      const publishedAt = news.is_published
        ? new Date().toISOString().slice(0, 19).replace("T", " ")
        : null;

      await this.pool.execute<ResultSetHeader>(
        `INSERT INTO news (title, slug, content, category_id, author_id, is_featured, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          news.title,
          news.slug,
          news.content,
          categoryId,
          authorId,
          news.is_featured,
          publishedAt,
        ]
      );
      inserted++;
    }

    return { inserted, skipped };
  }

  // Seed all data
  static async seedAll() {
    const users = await this.seedUsers();
    const categories = await this.seedCategories();
    const news = await this.seedNews();

    return {
      users,
      categories,
      news,
    };
  }

  // Clear all seeded data (for testing)
  static async clearAll() {
    // Delete in order due to foreign keys
    await this.pool.execute("DELETE FROM news");
    await this.pool.execute("DELETE FROM categories");
    await this.pool.execute("DELETE FROM users");

    return { message: "All data cleared successfully" };
  }

  // Reset and reseed (clear + seed)
  static async resetAndSeed() {
    await this.clearAll();
    return await this.seedAll();
  }
}
