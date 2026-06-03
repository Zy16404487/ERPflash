import { Request, Response } from "express";
import { z } from "zod";
import * as licenseService from "./license.service";
import { AuthRequest } from "../../middleware/auth";

const activateSchema = z.object({
  licenseKey: z.string().min(10, "请输入有效的许可证密钥"),
});

const renewSchema = z.object({
  durationMonths: z.number().int().min(1).max(60),
});

/** 获取当前许可证状态 */
export async function getStatus(req: Request, res: Response) {
  const authReq = req as AuthRequest;
  const result = await licenseService.checkLicenseStatus(authReq.companyId!);
  res.json({ success: true, data: result });
}

/** 激活许可证（输入密钥） */
export async function activate(req: Request, res: Response) {
  const authReq = req as AuthRequest;
  const { licenseKey } = activateSchema.parse(req.body);
  const result = await licenseService.activateLicense(
    authReq.companyId!,
    licenseKey,
    authReq.userId!
  );
  res.json({ success: true, data: result, message: "许可证激活成功" });
}

/** 续费许可证 */
export async function renew(req: Request, res: Response) {
  const authReq = req as AuthRequest;
  const { durationMonths } = renewSchema.parse(req.body);
  const result = await licenseService.renewLicense(
    authReq.companyId!,
    durationMonths,
    authReq.userId!
  );
  res.json({ success: true, data: result, message: "续费成功" });
}

/** 获取套餐计划列表 */
export async function getPlans(_req: Request, res: Response) {
  res.json({ success: true, data: licenseService.PLANS });
}

/** 获取审计日志 */
export async function getAuditLogs(req: Request, res: Response) {
  const authReq = req as AuthRequest;
  const logs = await licenseService.getLicenseAuditLogs(authReq.companyId!);
  res.json({ success: true, data: logs });
}
