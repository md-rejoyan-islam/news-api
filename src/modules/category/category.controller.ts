import { Request, Response } from "express";
import { asyncHandler } from "../../utils/async-handler";
import { successResponse } from "../../utils/response-handler";
import { CategoryService } from "./category.service";
import { GetCategoriesQuery } from "./category.validation";

export const getCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.list(
      req.query as unknown as GetCategoriesQuery
    );
    successResponse(res, {
      statusCode: 200,
      message: "Categories fetched",
      payload: { ...data },
    });
  }
);

export const getCategoryById = asyncHandler(
  async (req: Request, res: Response) => {
    const fields = req.query.fields as string | undefined;
    const data = await CategoryService.getById(+req.params.id, fields);
    successResponse(res, {
      statusCode: 200,
      message: "Category fetched",
      payload: { data },
    });
  }
);

export const getCategoryBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const fields = req.query.fields as string | undefined;
    const data = await CategoryService.getBySlug(req.params.slug, fields);
    successResponse(res, {
      statusCode: 200,
      message: "Category fetched",
      payload: { data },
    });
  }
);

export const createCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.create(req.body);
    successResponse(res, {
      statusCode: 201,
      message: "Category created",
      payload: { data },
    });
  }
);

export const updateCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.update(+req.params.id, req.body);
    successResponse(res, {
      statusCode: 200,
      message: "Category updated",
      payload: { data },
    });
  }
);

export const changeCategoryStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.changeStatus(
      +req.params.id,
      req.body.is_active
    );
    successResponse(res, {
      statusCode: 200,
      message: "Category status updated",
      payload: { data },
    });
  }
);

export const deleteCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.remove(+req.params.id);
    successResponse(res, {
      statusCode: 200,
      message: "Category deleted",
      payload: { data },
    });
  }
);

export const getCategoryChildren = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await CategoryService.getChildren(+req.params.id);
    successResponse(res, {
      statusCode: 200,
      message: "Category children fetched",
      payload: { data },
    });
  }
);
