import { createClient, RedisClientType } from "redis";

import { logger } from "../utils/logger";
import secret from "./secret";

const redisClient: RedisClientType = createClient({
  url: secret.redis_url,
});

redisClient.on("error", (err: Error) => {
  logger.error({ message: "Redis Client Error", error: err });
});

async function connectRedis(): Promise<void> {
  if (!redisClient.isOpen) {
    try {
      await redisClient.connect();
      logger.info({ message: "Successfully connected to Redis" });
    } catch (error) {
      logger.error("Failed to connect to Redis:", error);
      throw error;
    }
  }
}

export { connectRedis, redisClient };
