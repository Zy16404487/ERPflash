import { Request, Response, NextFunction } from "express";
import logger from "../common/logger";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public errors: string[] = []
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorHandler(err: Error, req: Request, res: Response, next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors,
    });
  }

  logger.error("Unhandled error:", err);
  return res.status(500).json({
    success: false,
    message: "服务器内部错误",
    errors: [],
  });
}
