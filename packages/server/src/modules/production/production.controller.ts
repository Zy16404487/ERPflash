import { Response } from "express";
import { z } from "zod";
import * as prodService from "./production.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createOrderSchema = z.object({
  materialId: z.string().uuid(),
  bomId: z.string().uuid(),
  routeId: z.string().uuid().optional(),
  quantity: z.number().positive(),
  plannedStart: z.string(),
  plannedEnd: z.string(),
  soId: z.string().uuid().optional(),
  soItemId: z.string().uuid().optional(),
  processingSpec: z.string().max(200).optional(),
  remarks: z.string().optional(),
});

export async function listOrders(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await prodService.listOrders(req.companyId!, pagination);
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
}

export async function createOrder(req: AuthRequest, res: Response) {
  const data = createOrderSchema.parse(req.body);
  success(res, await prodService.createOrder(req.companyId!, req.userId!, data), "生产工单创建成功");
}

export async function getOrder(req: AuthRequest, res: Response) {
  success(res, await prodService.getOrder(req.companyId!, req.params.id));
}

export async function submitOrder(req: AuthRequest, res: Response) {
  success(res, await prodService.submitOrder(req.companyId!, req.params.id, req.userId!), "已提交审批");
}

export async function startOrder(req: AuthRequest, res: Response) {
  success(res, await prodService.startOrder(req.companyId!, req.params.id), "工单已启动");
}

export async function issueMaterials(req: AuthRequest, res: Response) {
  const data = z.object({
    warehouseId: z.string().uuid(),
    issueDate: z.string(),
    items: z.array(z.object({
      materialId: z.string().uuid(), bomItemId: z.string().uuid().optional(),
      quantity: z.number().positive(), lotNo: z.string().min(1),
    })).min(1),
  }).parse(req.body);
  success(res, await prodService.issueMaterials(req.companyId!, req.params.id, req.userId!, data), "领料单创建成功");
}

export async function confirmIssue(req: AuthRequest, res: Response) {
  success(res, await prodService.confirmIssue(req.companyId!, req.params.id), "领料确认成功");
}

export async function updateStep(req: AuthRequest, res: Response) {
  const data = z.object({
    completedQty: z.number().optional(),
    defectiveQty: z.number().optional(),
    status: z.string().optional(),
    assignedTo: z.string().uuid().optional(),
  }).parse(req.body);
  success(res, await prodService.updateStepProgress(req.companyId!, req.params.orderId, req.params.stepId, data));
}

export async function receiveGoods(req: AuthRequest, res: Response) {
  const data = z.object({
    warehouseId: z.string().uuid(),
    receiptDate: z.string(),
    quantity: z.number().positive(),
    unitCost: z.number().optional(),
    backflush: z.boolean().default(false),
    rollNo: z.string().max(50).optional(),
    stdWeight: z.number().optional(),
    actualWeight: z.number().optional(),
    meterLength: z.number().optional(),
    rackNo: z.string().max(50).optional(),
    tailMaterial: z.number().optional(),
  }).parse(req.body);
  success(res, await prodService.receiveFinishedGoods(req.companyId!, req.params.id, req.userId!, data), "产成品入库成功");
}

export async function listReceipts(req: AuthRequest, res: Response) {
  success(res, await prodService.listReceipts(req.companyId!, req.params.id));
}

export async function getWages(req: AuthRequest, res: Response) {
  const period = req.query.period as string;
  const employeeId = req.query.employeeId as string;
  const wages = await prodService.listPieceWages(req.companyId!, period, employeeId);
  success(res, wages);
}
