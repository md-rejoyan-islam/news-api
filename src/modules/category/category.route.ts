import { Router } from "express";
import { ROLE } from "../../app/types";
import { authorize } from "../../middlewares/authorized";
import validate from "../../middlewares/validate";
import { isLoggedIn } from "../../middlewares/verify";
import {
  changeCategoryStatus,
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  getCategoryBySlug,
  getCategoryChildren,
  updateCategory,
} from "./category.controller";
import {
  changeStatusSchema,
  createCategorySchema,
  getCategoriesQuerySchema,
  getCategoryByIdSchema,
  updateCategorySchema,
} from "./category.validation";

const categoryRouter = Router();

// Public routes
categoryRouter.get("/", validate(getCategoriesQuerySchema), getCategories);
categoryRouter.get("/slug/:slug", getCategoryBySlug);
categoryRouter.get("/:id", validate(getCategoryByIdSchema), getCategoryById);
categoryRouter.get("/:id/children", getCategoryChildren);

// Protected routes - admin only
categoryRouter.post(
  "/",
  isLoggedIn,
  authorize([ROLE.ADMIN]),
  validate(createCategorySchema),
  createCategory
);

categoryRouter.put(
  "/:id",
  isLoggedIn,
  authorize([ROLE.ADMIN]),
  validate(updateCategorySchema),
  updateCategory
);

categoryRouter.patch(
  "/:id/status",
  isLoggedIn,
  authorize([ROLE.ADMIN]),
  validate(changeStatusSchema),
  changeCategoryStatus
);

categoryRouter.delete(
  "/:id",
  isLoggedIn,
  authorize([ROLE.ADMIN]),
  deleteCategory
);

export default categoryRouter;
