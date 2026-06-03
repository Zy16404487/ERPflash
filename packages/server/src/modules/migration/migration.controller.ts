import { Response } from "express";
import { z } from "zod";
import * as migrationService from "./migration.service";
import { AuthRequest } from "../../middleware/auth";
import { success } from "../../common/response";

const createBatchSchema = z.object({
  module: z.enum(["materials", "business_partners", "chart_of_accounts", "inventory_opening", "ar_ap_opening"]),
});

const importSchema = z.object({
  records: z.array(z.any()).min(1),
});

export async function createBatch(req: AuthRequest, res: Response) {
  const { module } = createBatchSchema.parse(req.body);
  const batch = await migrationService.createBatch(req.companyId!, req.userId!, module);
  success(res, batch, "迁移批次已创建");
}

export async function importRecords(req: AuthRequest, res: Response) {
  const { records } = importSchema.parse(req.body);
  const result = await migrationService.importRecords(req.companyId!, req.params.id, records);
  success(res, result, `导入完成：成功 ${result.imported}，失败 ${result.failed}`);
}

export async function applyBatch(req: AuthRequest, res: Response) {
  const result = await migrationService.applyBatch(req.companyId!, req.params.id);
  success(res, result, `应用完成：成功 ${result.applied}，失败 ${result.failed}`);
}

export async function listBatches(req: AuthRequest, res: Response) {
  const batches = await migrationService.listBatches(req.companyId!);
  success(res, batches);
}

export async function getBatchErrors(req: AuthRequest, res: Response) {
  const errors = await migrationService.getBatchErrors(req.companyId!, req.params.id);
  success(res, errors);
}
