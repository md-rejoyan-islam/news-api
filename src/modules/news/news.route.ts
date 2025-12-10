import { Router } from "express";
import { ROLE } from "../../app/types";
import { authorize } from "../../middlewares/authorized";
import validate from "../../middlewares/validate";
import { isLoggedIn } from "../../middlewares/verify";
import {
  createNews,
  deleteNews,
  getFeaturedNews,
  getNews,
  getNewsByAuthor,
  getNewsByCategory,
  getNewsById,
  getNewsBySlug,
  publishNews,
  toggleNewsFeatured,
  trackNewsView,
  unpublishNews,
  updateNews,
} from "./news.controller";
import {
  createNewsSchema,
  getNewsByIdSchema,
  getNewsQuerySchema,
  publishNewsSchema,
  toggleFeaturedSchema,
  updateNewsSchema,
} from "./news.validation";

const newsRouter = Router();

// Public routes
newsRouter.get("/", validate(getNewsQuerySchema), getNews);
newsRouter.get("/featured", validate(getNewsQuerySchema), getFeaturedNews);
newsRouter.get("/slug/:slug", getNewsBySlug);
newsRouter.get(
  "/category/:categoryId",
  validate(getNewsQuerySchema),
  getNewsByCategory
);
newsRouter.get(
  "/author/:authorId",
  validate(getNewsQuerySchema),
  getNewsByAuthor
);
newsRouter.get("/:id", validate(getNewsByIdSchema), getNewsById);

// Track view - public endpoint for analytics
newsRouter.post("/:id/view", trackNewsView);

// Protected routes - admin and editor
newsRouter.post(
  "/",
  isLoggedIn,
  authorize([ROLE.ADMIN, ROLE.EDITOR]),
  validate(createNewsSchema),
  createNews
);

newsRouter.put(
  "/:id",
  isLoggedIn,
  authorize([ROLE.ADMIN, ROLE.EDITOR]),
  validate(updateNewsSchema),
  updateNews
);

newsRouter.patch(
  "/:id/featured",
  isLoggedIn,
  authorize([ROLE.ADMIN, ROLE.EDITOR]),
  validate(toggleFeaturedSchema),
  toggleNewsFeatured
);

newsRouter.patch(
  "/:id/publish",
  isLoggedIn,
  authorize([ROLE.ADMIN, ROLE.EDITOR]),
  validate(publishNewsSchema),
  publishNews
);

newsRouter.patch(
  "/:id/unpublish",
  isLoggedIn,
  authorize([ROLE.ADMIN, ROLE.EDITOR]),
  unpublishNews
);

// Admin only
newsRouter.delete("/:id", isLoggedIn, authorize([ROLE.ADMIN]), deleteNews);

export default newsRouter;
