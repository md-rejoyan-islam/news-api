import { NextFunction, Request, Response } from "express";
import createError from "http-errors";
import jwt from "jsonwebtoken";
import type { RowDataPacket } from "mysql2";
import { IJwtPayload, ROLE } from "../app/types";
import { getPool } from "../config/db";
import secret from "../config/secret";
import { asyncHandler } from "../utils/async-handler";

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  role: ROLE;
}

export const isLoggedIn = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token =
      req.headers?.authorization?.split("Bearer ")[1] || req.cookies?.token;

    if (!token || token === "null") {
      throw createError.Unauthorized("Please login to access this resource.");
    }

    const decoded = jwt.verify(token, secret.jwt.secret_key) as IJwtPayload;

    const pool = getPool();
    const [rows] = await pool.execute<UserRow[]>(
      "SELECT id, email, role FROM users WHERE id = ? AND deleted_at IS NULL",
      [decoded.id]
    );

    const user = rows[0];

    if (!user) {
      throw createError.Unauthorized(
        "Login User not found or no longer exists!"
      );
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };
    next();
  }
);

export const isLoggedOut = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers?.authorization;
    const token = authHeader?.split(" ")[1];

    // check token
    const isValid = jwt.decode(token as string);

    if (isValid) {
      throw createError.Unauthorized("You are already logged in");
    }

    next();
  }
);
