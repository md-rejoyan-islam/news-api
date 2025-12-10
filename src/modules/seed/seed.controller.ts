import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { successResponse } from "../../utils/response-handler";
import { SeedService } from "./seed.service";

// Seed all data
export const seedAll = asyncHandler(async (_req: Request, res: Response) => {
  const data = await SeedService.seedAll();
  successResponse(res, {
    statusCode: 201,
    message: "Database seeded successfully",
    payload: { data },
  });
});

// Seed users only
export const seedUsers = asyncHandler(async (_req: Request, res: Response) => {
  const data = await SeedService.seedUsers();
  successResponse(res, {
    statusCode: 201,
    message: "Users seeded successfully",
    payload: { data },
  });
});

// Seed categories only
export const seedCategories = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await SeedService.seedCategories();
    successResponse(res, {
      statusCode: 201,
      message: "Categories seeded successfully",
      payload: { data },
    });
  }
);

// Seed news only
export const seedNews = asyncHandler(async (_req: Request, res: Response) => {
  const data = await SeedService.seedNews();
  successResponse(res, {
    statusCode: 201,
    message: "News seeded successfully",
    payload: { data },
  });
});

// Clear all data
export const clearAll = asyncHandler(async (_req: Request, res: Response) => {
  const data = await SeedService.clearAll();
  successResponse(res, {
    statusCode: 200,
    message: "All data cleared successfully",
    payload: { data },
  });
});

// Reset and reseed
export const resetAndSeed = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await SeedService.resetAndSeed();
    successResponse(res, {
      statusCode: 201,
      message: "Database reset and reseeded successfully",
      payload: { data },
    });
  }
);
