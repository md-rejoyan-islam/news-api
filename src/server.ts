import http from "http";

import { closeDB, connectDB } from "./config/db";

import app from "./app/app";
import { connectRedis } from "./config/redis";
import secret from "./config/secret";
import { logger } from "./utils/logger";

const PORT = secret.port;

const server = http.createServer(app);

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();
    server.listen(PORT, () => {
      logger.info({
        message: `Server is running on http://localhost:${PORT}`,
      });
    });
  } catch (error) {
    await closeDB();

    logger.error("Failed to start server", { error });
    console.log("Failed to start server", error);
    process.exit(1);
  }
};
startServer();
