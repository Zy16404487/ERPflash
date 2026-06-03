import { Response } from "express";
import { z } from "zod";
import * as warehouseService from "./warehouse.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createWarehouseSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(100),
  warehouseType: z.enum(["raw_material", "wip", "finished_goods", "outsource"]).default("raw_material"),
  location: z.string().optional(),
  managerId: z.string().uuid().optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await warehouseService.listWarehouses(req.companyId!, pagination);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function create(req: AuthRequest, res: Response) {
  const data = createWarehouseSchema.parse(req.body);
  const wh = await warehouseService.createWarehouse(req.companyId!, data);
  success(res, wh, "仓库创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const wh = await warehouseService.getWarehouseById(req.companyId!, req.params.id);
  success(res, wh);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createWarehouseSchema.partial().parse(req.body);
  const wh = await warehouseService.updateWarehouse(req.companyId!, req.params.id, data);
  success(res, wh, "仓库更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await warehouseService.deleteWarehouse(req.companyId!, req.params.id);
  success(res, null, "仓库已删除");
}
