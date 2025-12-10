export interface ISuccessResponse {
  statusCode?: number;
  message?: string;
  payload?: object;
}

export interface IErrorResponse {
  success: boolean;
  message: string;
  errors: { path: string | number; message: string }[];
  stack?: string;
}

export interface IPagination {
  items: number;
  limit: number;
  page: number;
  totalPages: number;
}

export interface IResultsWithPagination<T> {
  data: T[];
  pagination: IPagination;
}

export enum ROLE {
  ADMIN = "admin",
  EDITOR = "editor",
  VIEWER = "viewer",
}

export interface IJwtPayload {
  id: number;
  email: string;
  role: ROLE;
}
