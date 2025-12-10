import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { successResponse } from "../../utils/response-handler";
import { NewsService } from "./news.service";
import { GetNewsQuery } from "./news.validation";

export const getNews = asyncHandler(async (req: Request, res: Response) => {
  const data = await NewsService.list(req.query as unknown as GetNewsQuery);
  successResponse(res, {
    statusCode: 200,
    message: "News articles fetched",
    payload: { ...data },
  });
});

export const getNewsById = asyncHandler(async (req: Request, res: Response) => {
  const fields = req.query.fields as string | undefined;
  const data = await NewsService.getById(+req.params.id, fields);

  // Track view automatically
  const ip =
    (req.headers["x-forwarded-for"] as string)?.split(",")[0] ||
    req.socket.remoteAddress ||
    "unknown";
  const userAgent = req.headers["user-agent"] || "";
  const device_type = /mobile/i.test(userAgent)
    ? "mobile"
    : /tablet/i.test(userAgent)
      ? "tablet"
      : "desktop";
  const browser =
    userAgent.match(/(chrome|safari|firefox|edge|opera|ie)/i)?.[0] || "unknown";

  // Track view in background (don't await)
  NewsService.trackView(+req.params.id, { ip, device_type, browser }).catch(
    () => {}
  );

  successResponse(res, {
    statusCode: 200,
    message: "News article fetched",
    payload: { data },
  });
});

export const getNewsBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const fields = req.query.fields as string | undefined;
    const data = await NewsService.getBySlug(req.params.slug, fields);

    // Track view automatically
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      req.socket.remoteAddress ||
      "unknown";
    const userAgent = req.headers["user-agent"] || "";
    const device_type = /mobile/i.test(userAgent)
      ? "mobile"
      : /tablet/i.test(userAgent)
        ? "tablet"
        : "desktop";
    const browser =
      userAgent.match(/(chrome|safari|firefox|edge|opera|ie)/i)?.[0] ||
      "unknown";

    // Track view in background using the news id from data
    if (data.id) {
      NewsService.trackView(data.id, { ip, device_type, browser }).catch(
        () => {}
      );
    }

    successResponse(res, {
      statusCode: 200,
      message: "News article fetched",
      payload: { data },
    });
  }
);

export const createNews = asyncHandler(async (req: Request, res: Response) => {
  const authorId = req.user!.id;
  const data = await NewsService.create(authorId, req.body);
  successResponse(res, {
    statusCode: 201,
    message: "News article created",
    payload: { data },
  });
});

export const updateNews = asyncHandler(async (req: Request, res: Response) => {
  const data = await NewsService.update(+req.params.id, req.body);
  successResponse(res, {
    statusCode: 200,
    message: "News article updated",
    payload: { data },
  });
});

export const toggleNewsFeatured = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await NewsService.toggleFeatured(
      +req.params.id,
      req.body.is_featured
    );
    successResponse(res, {
      statusCode: 200,
      message: "News article featured status updated",
      payload: { data },
    });
  }
);

export const publishNews = asyncHandler(async (req: Request, res: Response) => {
  const data = await NewsService.publish(+req.params.id, req.body.published_at);
  successResponse(res, {
    statusCode: 200,
    message: "News article published",
    payload: { data },
  });
});

export const unpublishNews = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await NewsService.unpublish(+req.params.id);
    successResponse(res, {
      statusCode: 200,
      message: "News article unpublished",
      payload: { data },
    });
  }
);

export const deleteNews = asyncHandler(async (req: Request, res: Response) => {
  const data = await NewsService.remove(+req.params.id);
  successResponse(res, {
    statusCode: 200,
    message: "News article deleted",
    payload: { data },
  });
});

export const getNewsByCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await NewsService.getByCategory(
      +req.params.categoryId,
      req.query as unknown as GetNewsQuery
    );
    successResponse(res, {
      statusCode: 200,
      message: "News articles by category fetched",
      payload: { ...data },
    });
  }
);

export const getNewsByAuthor = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await NewsService.getByAuthor(
      +req.params.authorId,
      req.query as unknown as GetNewsQuery
    );
    successResponse(res, {
      statusCode: 200,
      message: "News articles by author fetched",
      payload: { ...data },
    });
  }
);

export const getFeaturedNews = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await NewsService.getFeatured(
      req.query as unknown as GetNewsQuery
    );
    successResponse(res, {
      statusCode: 200,
      message: "Featured news articles fetched",
      payload: { ...data },
    });
  }
);

// Track view - public endpoint for analytics
export const trackNewsView = asyncHandler(
  async (req: Request, res: Response) => {
    const newsId = +req.params.id;
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      req.socket.remoteAddress ||
      "unknown";
    const userAgent = req.headers["user-agent"] || "";

    // Parse device type and browser from user agent
    const device_type = /mobile/i.test(userAgent)
      ? "mobile"
      : /tablet/i.test(userAgent)
        ? "tablet"
        : "desktop";
    const browser = userAgent.match(/(chrome|safari|firefox|edge|opera|ie)/i)?.[0] || "unknown";

    const data = await NewsService.trackView(newsId, {
      ip,
      device_type,
      browser,
      location: req.body.location || null,
    });

    successResponse(res, {
      statusCode: 200,
      message: "View tracked",
      payload: { data },
    });
  }
);
