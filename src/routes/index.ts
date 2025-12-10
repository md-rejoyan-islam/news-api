import { Request, Response, Router } from "express";
import fs from "fs";
import createError from "http-errors";
import yaml from "js-yaml";
import path from "path";
import swaggerUi from "swagger-ui-express";
import errorHandler from "../middlewares/error-handler";
import { register } from "../middlewares/matrics-middleware";
import analyticsRouter from "../modules/analytics/analytics.route";
import authRouter from "../modules/auth/auth.route";
import categoryRouter from "../modules/category/category.route";
import newsRouter from "../modules/news/news.route";
import seedRouter from "../modules/seed/seed.route";
import userRouter from "../modules/users/user.route";
import { asyncHandler } from "../utils/async-handler";
import { successResponse } from "../utils/response-handler";

const yamltoJson = yaml.load(
  fs.readFileSync(path.join(process.cwd(), "docs", "openapi.yaml"), "utf8")
);

const router = Router();

// home route
router.get("/", (_: Request, res: Response) => {
  successResponse(res, {
    message: "Welcome to News API Service!",
    statusCode: 200,
  });
});

// health check route
router.get("/health", (_: Request, res: Response) => {
  successResponse(res, {
    message: "Service is running smoothly!",
    statusCode: 200,
  });
});

// metrics route
router.get(
  "/metrics",
  asyncHandler(async (_: Request, res: Response) => {
    res.setHeader("Content-Type", register.contentType);
    res.end(await register.metrics());
  })
);

// Serve Swagger UI at /docs using the loaded document
router.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(yamltoJson as object, {
    explorer: true,
  })
);

// auth routes
router.use("/api/v1/auth", authRouter);
// user routes
router.use("/api/v1/users", userRouter);
// news routes
router.use("/api/v1/news", newsRouter);
// category routes
router.use("/api/v1/categories", categoryRouter);
// analytics routes
router.use("/api/v1/analytics", analyticsRouter);
// seeds routes
router.use("/api/v1/seed", seedRouter);

// 404 route
router.use("", (req: Request, _res: Response) => {
  throw createError.NotFound(
    `Did not find the requested resource- ${req.originalUrl}`
  );
});

// error handler
router.use(errorHandler);

export default router;
