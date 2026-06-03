import { Request } from "express";

export interface PaginationParams {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  keyword?: string;
}

export function parsePagination(req: Request): PaginationParams {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string) || 20));
  const sortBy = (req.query.sortBy as string) || "created_at";
  const sortOrder = (req.query.sortOrder as string) === "asc" ? "asc" : "desc";
  const keyword = (req.query.keyword as string) || "";
  return { page, pageSize, sortBy, sortOrder, keyword };
}

export function applyPagination(query: any, params: PaginationParams) {
  const { page, pageSize, sortBy, sortOrder } = params;
  return query
    .orderBy(sortBy!, sortOrder!)
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export function applyKeyword(query: any, keyword: string, fields: string[]) {
  if (!keyword) return query;
  return query.where(function (this: any) {
    for (const field of fields) {
      this.orWhereRaw(`CAST(${field} AS TEXT) LIKE ?`, [`%${keyword}%`]);
    }
  });
}
