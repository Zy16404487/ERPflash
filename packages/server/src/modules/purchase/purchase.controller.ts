import { Response } from "express";
import { z } from "zod";
import * as purchaseService from "./purchase.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createOrderSchema = z.object({
  supplierId: z.string().uuid(),
  orderDate: z.string(),
  expectedDate: z.string().optional(),
  warehouseId: z.string().uuid().optional(),
  currency: z.string().length(3).default("CNY"),
  exchangeRate: z.number().default(1),
  remarks: z.string().optional(),
  items: z.array(z.object({
    materialId: z.string().uuid(),
    quantity: z.number().positive(),
    unitPrice: z.number().positive(),
    taxRate: z.number().min(0).max(100).default(13),
    remarks: z.string().optional(),
  })).min(1),
});

const createReceiptSchema = z.object({
  warehouseId: z.string().uuid(),
  receiptDate: z.string(),
  items: z.array(z.object({
    poItemId: z.string().uuid(),
    materialId: z.string().uuid(),
    quantity: z.number().positive(),
    unitPrice: z.number().positive(),
    lotNo: z.string().min(1).max(50),
  })).min(1),
});

const createReturnSchema = z.object({
  warehouseId: z.string().uuid(),
  returnDate: z.string(),
  reason: z.string().optional(),
  items: z.array(z.object({
    receiptItemId: z.string().uuid(),
    materialId: z.string().uuid(),
    quantity: z.number().positive(),
    unitPrice: z.number().positive(),
    lotNo: z.string().min(1).max(50),
  })).min(1),
});

export async function listOrders(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await purchaseService.listOrders(req.companyId!, pagination, req.query.status as string);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function createOrder(req: AuthRequest, res: Response) {
  const data = createOrderSchema.parse(req.body);
  const order = await purchaseService.createOrder(req.companyId!, req.userId!, data);
  success(res, order, "采购订单创建成功");
}

export async function getOrder(req: AuthRequest, res: Response) {
  const order = await purchaseService.getOrder(req.companyId!, req.params.id);
  success(res, order);
}

export async function updateOrder(req: AuthRequest, res: Response) {
  const data = createOrderSchema.partial().parse(req.body);
  const order = await purchaseService.updateOrder(req.companyId!, req.params.id, data);
  success(res, order, "采购订单更新成功");
}

export async function submitOrder(req: AuthRequest, res: Response) {
  const order = await purchaseService.submitOrder(req.companyId!, req.params.id, req.userId!);
  success(res, order, "已提交审批");
}

export async function cancelOrder(req: AuthRequest, res: Response) {
  const order = await purchaseService.cancelOrder(req.companyId!, req.params.id);
  success(res, order, "订单已取消");
}

export async function createReceipt(req: AuthRequest, res: Response) {
  const data = createReceiptSchema.parse(req.body);
  const receipt = await purchaseService.createReceipt(req.companyId!, req.params.id, req.userId!, data);
  success(res, receipt, "收货单创建成功");
}

export async function confirmReceipt(req: AuthRequest, res: Response) {
  const receipt = await purchaseService.confirmReceipt(req.companyId!, req.params.id);
  success(res, receipt, "收货确认成功，库存已更新");
}

export async function createReturn(req: AuthRequest, res: Response) {
  const data = createReturnSchema.parse(req.body);
  const ret = await purchaseService.createReturn(req.companyId!, req.params.id, data);
  success(res, ret, "退货单创建成功");
}

export async function confirmReturn(req: AuthRequest, res: Response) {
  const ret = await purchaseService.confirmReturn(req.companyId!, req.params.id);
  success(res, ret, "退货确认成功");
}
