import { Response } from "express";

interface Meta {
  page?: number;
  pageSize?: number;
  total?: number;
}

export function success(res: Response, data: unknown = null, message = "操作成功", meta?: Meta) {
  return res.json({ success: true, data, message, errors: [], meta });
}

export function fail(res: Response, message: string, errors: string[] = [], statusCode = 400) {
  return res.status(statusCode).json({ success: false, message, errors });
}

export function paginated<T>(
  res: Response,
  rows: T[],
  total: number,
  page: number,
  pageSize: number,
  message = "查询成功"
) {
  return res.json({
    success: true,
    data: rows,
    message,
    errors: [],
    meta: { page, pageSize, total },
  });
}
