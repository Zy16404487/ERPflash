import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import db from "../config/database";

export interface AuthRequest extends Request {
  userId?: string;
  companyId?: string;
  username?: string;
}

interface JwtPayload {
  userId: string;
  companyId: string;
  username: string;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "未登录" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    req.userId = decoded.userId;
    req.companyId = decoded.companyId;
    req.username = decoded.username;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "登录已过期" });
  }
}

// Alias for route-level usage
export const authenticate = authMiddleware;

/** 要求超级管理员权限的中间件 */
export async function requireSuperAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authReq = req as AuthRequest;
  if (!authReq.userId) {
    return res.status(401).json({ success: false, message: "未登录" });
  }

  try {
    const user = await db("users").where({ id: authReq.userId }).first();
    if (!user || !user.is_super_admin) {
      return res.status(403).json({ success: false, message: "需要超级管理员权限" });
    }
    next();
  } catch {
    return res.status(500).json({ success: false, message: "权限检查失败" });
  }
}
