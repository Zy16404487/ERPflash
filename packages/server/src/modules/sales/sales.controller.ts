import { Response } from "express";
import { z } from "zod";
import * as salesService from "./sales.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const itemSchema = z.object({
  materialId: z.string().uuid(),
  quantity: z.number().positive(),
  unitPrice: z.number().positive(),
  taxRate: z.number().min(0).max(100).default(13),
  remarks: z.string().optional(),
});

const createOrderSchema = z.object({
  customerId: z.string().uuid(),
  orderDate: z.string(),
  deliveryDate: z.string().optional(),
  warehouseId: z.string().uuid().optional(),
  currency: z.string().length(3).default("CNY"),
  exchangeRate: z.number().default(1),
  salesPersonId: z.string().uuid().optional(),
  remarks: z.string().optional(),
  items: z.array(itemSchema).min(1),
});

const deliveryItemSchema = z.object({
  soItemId: z.string().uuid(),
  materialId: z.string().uuid(),
  quantity: z.number().positive(),
  unitPrice: z.number().positive(),
  lotNo: z.string().min(1).max(50),
});

export async function listOrders(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await salesService.listOrders(req.companyId!, pagination, req.query.status as string);
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
}

export async function createOrder(req: AuthRequest, res: Response) {
  const data = createOrderSchema.parse(req.body);
  const order = await salesService.createOrder(req.companyId!, req.userId!, data);
  success(res, order, "销售订单创建成功");
}

export async function getOrder(req: AuthRequest, res: Response) {
  const order = await salesService.getOrder(req.companyId!, req.params.id);
  success(res, order);
}

export async function updateOrder(req: AuthRequest, res: Response) {
  const data = createOrderSchema.partial().parse(req.body);
  const order = await salesService.updateOrder(req.companyId!, req.params.id, data);
  success(res, order, "销售订单更新成功");
}

export async function submitOrder(req: AuthRequest, res: Response) {
  success(res, await salesService.submitOrder(req.companyId!, req.params.id, req.userId!), "已提交审批");
}

export async function cancelOrder(req: AuthRequest, res: Response) {
  success(res, await salesService.cancelOrder(req.companyId!, req.params.id), "订单已取消");
}

export async function createDelivery(req: AuthRequest, res: Response) {
  const data = z.object({
    warehouseId: z.string().uuid(),
    deliveryDate: z.string(),
    items: z.array(deliveryItemSchema).min(1),
  }).parse(req.body);
  const delivery = await salesService.createDelivery(req.companyId!, req.params.id, req.userId!, data);
  success(res, delivery, "发货单创建成功");
}

export async function confirmDelivery(req: AuthRequest, res: Response) {
  success(res, await salesService.confirmDelivery(req.companyId!, req.params.id), "发货确认成功，库存已更新");
}
