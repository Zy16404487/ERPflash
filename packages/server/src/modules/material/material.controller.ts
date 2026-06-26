import { Response } from "express";
import { z } from "zod";
import * as materialService from "./material.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createMaterialSchema = z.object({
  categoryId: z.string().uuid().optional(),
  code: z.string().min(1).max(30),
  name: z.string().min(1).max(200),
  specification: z.string().max(200).optional(),
  model: z.string().max(100).optional(),
  unit: z.string().min(1).max(20),
  barcode: z.string().max(100).optional(),
  procurementType: z.enum(["purchase", "produce", "outsource"]).default("purchase"),
  minStock: z.number().default(0),
  maxStock: z.number().default(0),
  safetyStock: z.number().default(0),
  defaultWarehouseId: z.string().uuid().optional(),
  taxRate: z.number().min(0).max(100).default(13),
  substrateThickness: z.number().optional(),
  substrateWidth: z.number().optional(),
  variety: z.string().max(50).optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const filter = {
    categoryId: req.query.categoryId as string,
    procurementType: req.query.procurementType as string,
  };
  const result = await materialService.listMaterials(req.companyId!, pagination, filter);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function create(req: AuthRequest, res: Response) {
  const data = createMaterialSchema.parse(req.body);
  const material = await materialService.createMaterial(req.companyId!, data);
  success(res, material, "物料创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const material = await materialService.getMaterialById(req.companyId!, req.params.id);
  success(res, material);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createMaterialSchema.partial().parse(req.body);
  const material = await materialService.updateMaterial(req.companyId!, req.params.id, data);
  success(res, material, "物料更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await materialService.deleteMaterial(req.companyId!, req.params.id);
  success(res, null, "物料已删除");
}

// Stock management
const setStockSchema = z.object({
  warehouseId: z.string().uuid(),
  quantity: z.number().min(0),
  unitCost: z.number().min(0).optional(),
  lotNo: z.string().max(50).optional(),
});

export async function getStock(req: AuthRequest, res: Response) {
  const stock = await materialService.getMaterialStock(req.companyId!, req.params.id);
  success(res, stock);
}

export async function setStock(req: AuthRequest, res: Response) {
  const data = setStockSchema.parse(req.body);
  const stock = await materialService.setMaterialStock(
    req.companyId!, req.params.id, req.userId!, data
  );
  success(res, stock, "库存更新成功");
}
