import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { successResponse } from "../../utils/response-handler";
import { AnalyticsService, DateRangeQuery } from "./analytics.service";

// Helper to parse date query params
const parseDateQuery = (req: Request): DateRangeQuery => ({
  start_date: req.query.start_date as string | undefined,
  end_date: req.query.end_date as string | undefined,
  period: req.query.period as "today" | "week" | "month" | "year" | undefined,
});

// Dashboard overview - counts for quick business insights
export const getDashboardOverview = asyncHandler(
  async (req: Request, res: Response) => {
    const dateQuery = parseDateQuery(req);
    const data = await AnalyticsService.getDashboardOverview(dateQuery);
    successResponse(res, {
      statusCode: 200,
      message: "Dashboard overview fetched",
      payload: { data },
    });
  }
);

// Total views across all articles
export const getTotalViews = asyncHandler(
  async (req: Request, res: Response) => {
    const dateQuery = parseDateQuery(req);
    const data = await AnalyticsService.getTotalViews(dateQuery);
    successResponse(res, {
      statusCode: 200,
      message: "Total views fetched",
      payload: { data },
    });
  }
);

// Most viewed articles
export const getMostViewedNews = asyncHandler(
  async (req: Request, res: Response) => {
    const limit = req.query.limit ? Number(req.query.limit) : 10;
    const data = await AnalyticsService.getMostViewedNews(limit);
    successResponse(res, {
      statusCode: 200,
      message: "Most viewed news fetched",
      payload: { data },
    });
  }
);

// Views by device type
export const getViewsByDevice = asyncHandler(
  async (req: Request, res: Response) => {
    const dateQuery = parseDateQuery(req);
    const data = await AnalyticsService.getViewsByDevice(dateQuery);
    successResponse(res, {
      statusCode: 200,
      message: "Views by device fetched",
      payload: { data },
    });
  }
);

// Peak engagement hours
export const getViewsByHour = asyncHandler(
  async (req: Request, res: Response) => {
    const dateQuery = parseDateQuery(req);
    const data = await AnalyticsService.getViewsByHour(dateQuery);
    successResponse(res, {
      statusCode: 200,
      message: "Peak hours fetched",
      payload: { data },
    });
  }
);

// User post analytics
export const getUserPostAnalytics = asyncHandler(
  async (req: Request, res: Response) => {
    const dateQuery = parseDateQuery(req);
    const data = await AnalyticsService.getUserPostAnalytics(dateQuery);
    successResponse(res, {
      statusCode: 200,
      message: "User post analytics fetched",
      payload: { data },
    });
  }
);
