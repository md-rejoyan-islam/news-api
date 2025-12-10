import mysql from "mysql2/promise";
import { logger } from "../utils/logger";
import secret from "./secret";

let pool: mysql.Pool | null = null;

export const connectDB = async (): Promise<mysql.Pool> => {
  try {
    pool = mysql.createPool({
      uri: secret.mysql_uri,
      multipleStatements: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 10000,
      database: secret.datebase_name,
    });

    const connection = await pool.getConnection();
    logger.info(`Successfully connected to MySQL.`, {
      source: "Database",
    });
    connection.release();

    return pool;
  } catch (error) {
    console.log(error);

    logger.error("Database connection failed", {
      error,
    });

    process.exit(1);
  }
};

export const getPool = (): mysql.Pool => {
  if (!pool) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return pool;
};

export const closeDB = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info("MySQL connection pool closed", {
      source: "Database",
    });
  }
};
