import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";

export function tenantMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.companyId) {
    return res.status(400).json({ success: false, message: "缺少公司信息" });
  }
  next();
}
