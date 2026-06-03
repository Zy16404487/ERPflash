import { Response } from "express";
import { z } from "zod";
import * as kingdeeService from "./kingdee.service";
import { AuthRequest } from "../../middleware/auth";
import { success } from "../../common/response";

const dateRangeSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export async function syncAccounts(req: AuthRequest, res: Response) {
  const result = await kingdeeService.syncAccounts(req.companyId!);
  success(res, result, `同步完成：${result.synced}/${result.total} 条新增`);
}

export async function syncVouchers(req: AuthRequest, res: Response) {
  const data = dateRangeSchema.parse(req.body);
  const now = new Date();
  const startDate = data.startDate || new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const endDate = data.endDate || now.toISOString().slice(0, 10);
  const result = await kingdeeService.syncVouchers(req.companyId!, startDate, endDate);
  success(res, result, `同步完成：${result.synced}/${result.total} 条新增`);
}

export async function syncPartners(req: AuthRequest, res: Response) {
  const result = await kingdeeService.syncPartners(req.companyId!);
  success(res, result, `同步完成：${result.synced}/${result.total} 条新增`);
}

export async function syncArAp(req: AuthRequest, res: Response) {
  const data = dateRangeSchema.parse(req.body);
  const now = new Date();
  const startDate = data.startDate || new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const endDate = data.endDate || now.toISOString().slice(0, 10);
  const result = await kingdeeService.syncArAp(req.companyId!, startDate, endDate);
  success(res, result, `同步完成：${result.synced} 条新增`);
}

export async function listSyncLogs(req: AuthRequest, res: Response) {
  const logs = await kingdeeService.getSyncLogs(req.companyId!);
  success(res, logs);
}
