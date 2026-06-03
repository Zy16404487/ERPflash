import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthRequest } from "./auth";
import { config } from "../config";
import * as licenseService from "../modules/license/license.service";

/**
 * 许可证守卫中间件
 * 解码JWT获取companyId，检查当前公司的许可证是否有效
 *
 * 豁免路径：
 *   - /api/auth/* （登录相关）
 *   - /api/license/* （许可证管理本身）
 *   - /api/health （健康检查）
 */
const EXEMPT_PREFIXES = [
  "/api/v1/auth",
  "/api/v1/license",
  "/api/health",
];

function isExempt(path: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function extractCompanyId(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, config.jwt.secret) as { companyId: string };
    return decoded.companyId || null;
  } catch {
    return null;
  }
}

export async function licenseGuard(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // 豁免路径直接放行
  if (isExempt(req.path)) {
    return next();
  }

  const companyId = extractCompanyId(req);
  if (!companyId) {
    // No JWT or no company in token — let route-level auth handle it
    return next();
  }

  try {
    const status = await licenseService.checkLicenseStatus(companyId);

    if (status.valid) {
      // 如果处于宽限期，添加响应头提示前端
      if (status.inGracePeriod) {
        res.setHeader("X-License-Status", "grace");
        res.setHeader("X-License-Grace-Days", String(status.graceDaysRemaining || 0));
      }
      return next();
    }

    // 许可证无效 - 返回 402 Payment Required
    return res.status(402).json({
      success: false,
      message: status.reason || "许可证已失效，请续费后继续使用",
      error: "LICENSE_REQUIRED",
      data: {
        status: status.status,
        daysRemaining: status.daysRemaining,
        endDate: status.endDate,
      },
    });
  } catch (err) {
    // 许可证检查本身出错时，记录日志但不阻塞业务
    console.error("License guard error:", err);
    return next();
  }
}
