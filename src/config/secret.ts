import dotenv from "dotenv";
dotenv.config({
  quiet: true,
  override: true,
  path: ".env",
  debug: process.env.NODE_ENV === "development",
});

const secret = {
  node_env: process.env.NODE_ENV!,
  port: +process.env.SERVER_PORT!,
  max_requests: +process.env.MAX_REQUESTS!,
  max_requests_window: +process.env.MAX_REQUESTS_WINDOW!,
  clinetWhiteList: process.env.CLIENT_WHITELIST?.split(",") || [],
  mysql_uri: process.env.MYSQL_URI!,
  datebase_name: process.env.DATABASE_NAME!,
  redis_url: process.env.REDIS_URL!,
  jwt: {
    secret_key: process.env.JWT_SECRET_KEY!,
    accessTokenExpiresIn: parseInt(
      process.env.JWT_ACCESS_TOKEN_EXPIRES_IN || "3600",
      10
    ),
    refreshTokenExpiresIn: parseInt(
      process.env.JWT_REFRESH_TOKEN_EXPIRES_IN || "86400",
      10
    ),
  },
};

export default secret;
