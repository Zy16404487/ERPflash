import { Response } from "express";
import { z } from "zod";
import * as outsourceService from "./outsource.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createOrderSchema = z.object({
  supplierId: z.string().uuid(), materialId: z.string().uuid(), bomId: z.string().uuid(),
  quantity: z.number().positive(), unitPrice: z.number().positive(),
  plannedStart: z.string(), plannedEnd: z.string(), remarks: z.string().optional(),
});

export async function listOrders(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await outsourceService.listOrders(req.companyId!, pagination);
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
}

export async function createOrder(req: AuthRequest, res: Response) {
  success(res, await outsourceService.createOrder(req.companyId!, req.userId!, createOrderSchema.parse(req.body)), "委外订单创建成功");
}

export async function getOrder(req: AuthRequest, res: Response) {
  success(res, await outsourceService.getOrder(req.companyId!, req.params.id));
}

export async function submitOrder(req: AuthRequest, res: Response) {
  success(res, await outsourceService.submitOrder(req.companyId!, req.params.id, req.userId!), "已提交审批");
}

export async function issueMaterials(req: AuthRequest, res: Response) {
  const data = z.object({
    warehouseId: z.string().uuid(), issueDate: z.string(), expectedReturnDate: z.string().optional(),
    items: z.array(z.object({ materialId: z.string().uuid(), bomItemId: z.string().uuid().optional(), quantity: z.number().positive(), lotNo: z.string() })).min(1),
  }).parse(req.body);
  success(res, await outsourceService.issueMaterials(req.companyId!, req.params.id, req.userId!, data), "发料单创建成功");
}

export async function confirmIssue(req: AuthRequest, res: Response) {
  success(res, await outsourceService.confirmIssue(req.companyId!, req.params.id), "发料确认，委外商库存已更新");
}

export async function receiveGoods(req: AuthRequest, res: Response) {
  const data = z.object({ warehouseId: z.string().uuid(), returnDate: z.string(), quantity: z.number().positive() }).parse(req.body);
  success(res, await outsourceService.receiveGoods(req.companyId!, req.params.id, req.userId!, data), "收货单创建成功");
}

export async function confirmReturn(req: AuthRequest, res: Response) {
  success(res, await outsourceService.confirmReturn(req.companyId!, req.params.id), "收货确认，库存已更新");
}

export async function createQC(req: AuthRequest, res: Response) {
  const data = z.object({
    inspectorId: z.string().uuid(), qcDate: z.string(),
    totalQty: z.number().positive(), acceptedQty: z.number().min(0),
    conclusion: z.enum(["accepted", "partial", "rejected"]), remarks: z.string().optional(),
  }).parse(req.body);
  success(res, await outsourceService.createQC(req.companyId!, req.params.id, data), "质检记录已保存");
}

export async function getSupplierInventory(req: AuthRequest, res: Response) {
  success(res, await outsourceService.getSupplierInventory(req.companyId!, req.params.supplierId));
}
