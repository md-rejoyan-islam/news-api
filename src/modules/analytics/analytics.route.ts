import { Router } from "express";
import { ROLE } from "../../app/types";
import { authorize } from "../../middlewares/authorized";
import { isLoggedIn } from "../../middlewares/verify";
import {
  getDashboardOverview,
  getMostViewedNews,
  getTotalViews,
  getUserPostAnalytics,
  getViewsByDevice,
  getViewsByHour,
} from "./analytics.controller";

const analyticsRouter = Router();

// All analytics routes require authentication and admin/editor role
analyticsRouter.use(isLoggedIn, authorize([ROLE.ADMIN, ROLE.EDITOR]));

// Dashboard overview - total counts for quick business insights
// Query: ?period=today|week|month|year OR ?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
analyticsRouter.get("/overview", getDashboardOverview);

// View analytics - track article performance
// Query: ?period=today|week|month|year OR ?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
analyticsRouter.get("/views", getTotalViews);
analyticsRouter.get("/views/top", getMostViewedNews);
analyticsRouter.get("/views/devices", getViewsByDevice);
analyticsRouter.get("/views/peak-hours", getViewsByHour);

// User post analytics - posts created by each user
// Query: ?period=today|week|month|year OR ?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
analyticsRouter.get("/users/news", getUserPostAnalytics);

export default analyticsRouter;
