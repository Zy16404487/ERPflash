import { Response } from "express";
import { z } from "zod";
import * as bomService from "./bom.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createBomSchema = z.object({
  materialId: z.string().uuid(),
  version: z.string().min(1).max(20),
  baseQuantity: z.number().positive().default(1),
  effectiveDate: z.string().optional(),
  expiryDate: z.string().optional(),
});

const addBomItemSchema = z.object({
  materialId: z.string().uuid(),
  sequence: z.number().int().default(0),
  quantity: z.number().positive(),
  unit: z.string().min(1).max(20),
  scrapRate: z.number().min(0).max(100).default(0),
  isAlternative: z.boolean().default(false),
  alternativeGroup: z.number().int().optional(),
  remarks: z.string().optional(),
});

export async function listBoms(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await bomService.listBoms(req.companyId!, req.query.materialId as string, pagination);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function createBom(req: AuthRequest, res: Response) {
  const data = createBomSchema.parse(req.body);
  const bom = await bomService.createBom(req.companyId!, data);
  success(res, bom, "BOM 创建成功");
}

export async function getBomTree(req: AuthRequest, res: Response) {
  const tree = await bomService.getBomTree(req.companyId!, req.params.id, 0, 5);
  success(res, tree);
}

export async function addBomItem(req: AuthRequest, res: Response) {
  const data = addBomItemSchema.parse(req.body);
  const item = await bomService.addBomItem(req.companyId!, req.params.id, data);
  success(res, item, "BOM 子项添加成功");
}

export async function removeBomItem(req: AuthRequest, res: Response) {
  await bomService.removeBomItem(req.companyId!, req.params.id, req.params.itemId);
  success(res, null, "BOM 子项已删除");
}
