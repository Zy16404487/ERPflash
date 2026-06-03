import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";
import { generateDocumentNo } from "../../utils/numbering";
import { createCostLot, createInventoryTransaction, updateBalance } from "../inventory/inventory.service";
import * as approvalService from "../approval/approval.service";

export async function listOrders(companyId: string, pagination: PaginationParams, status?: string) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc", keyword } = pagination;

  let query = db("purchase_orders")
    .join("business_partners", "business_partners.id", "purchase_orders.supplier_id")
    .where("purchase_orders.company_id", companyId);

  if (status) query = query.where("purchase_orders.status", status);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("purchase_orders.order_no", "LIKE", `%${keyword}%`)
        .orWhere("business_partners.name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select(
      "purchase_orders.*",
      "business_partners.code as supplier_code",
      "business_partners.name as supplier_name"
    )
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createOrder(companyId: string, userId: string, data: any) {
  const orderNo = await generateDocumentNo(companyId, "PO");

  let subtotal = 0;
  let taxAmount = 0;
  for (const item of data.items) {
    const amt = item.quantity * item.unitPrice;
    subtotal += amt;
    taxAmount += amt * item.taxRate / 100;
  }

  const [order] = await db("purchase_orders")
    .insert({
      company_id: companyId,
      order_no: orderNo,
      supplier_id: data.supplierId,
      order_date: data.orderDate,
      expected_date: data.expectedDate,
      warehouse_id: data.warehouseId,
      currency: data.currency,
      exchange_rate: data.exchangeRate,
      subtotal: subtotal.toFixed(2),
      tax_amount: taxAmount.toFixed(2),
      total_amount: (subtotal + taxAmount).toFixed(2),
      status: "draft",
      remarks: data.remarks,
      created_by: userId,
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    po_id: order.id,
    material_id: item.materialId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    tax_rate: item.taxRate,
    amount: (item.quantity * item.unitPrice).toFixed(2),
    remarks: item.remarks,
  }));
  await db("purchase_order_items").insert(items);

  return order;
}

export async function getOrder(companyId: string, id: string) {
  const order = await db("purchase_orders")
    .join("business_partners", "business_partners.id", "purchase_orders.supplier_id")
    .where("purchase_orders.company_id", companyId)
    .where("purchase_orders.id", id)
    .select("purchase_orders.*", "business_partners.code as supplier_code", "business_partners.name as supplier_name")
    .first();
  if (!order) throw new AppError(404, "采购订单不存在");

  const items = await db("purchase_order_items")
    .join("materials", "materials.id", "purchase_order_items.material_id")
    .where("purchase_order_items.po_id", id)
    .select("purchase_order_items.*", "materials.code", "materials.name", "materials.unit", "materials.specification");

  return { ...order, items };
}

export async function updateOrder(companyId: string, id: string, data: any) {
  const order = await db("purchase_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "采购订单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能修改草稿状态的订单");

  const updateData: Record<string, unknown> = {};
  if (data.supplierId) updateData.supplier_id = data.supplierId;
  if (data.orderDate) updateData.order_date = data.orderDate;
  if (data.expectedDate !== undefined) updateData.expected_date = data.expectedDate;
  if (data.warehouseId !== undefined) updateData.warehouse_id = data.warehouseId;
  if (data.currency) updateData.currency = data.currency;
  if (data.exchangeRate) updateData.exchange_rate = data.exchangeRate;
  if (data.remarks !== undefined) updateData.remarks = data.remarks;

  if (data.items) {
    await db("purchase_order_items").where({ po_id: id }).delete();
    let subtotal = 0, taxAmount = 0;
    const items = data.items.map((item: any) => {
      const amt = item.quantity * item.unitPrice;
      subtotal += amt;
      taxAmount += amt * item.taxRate / 100;
      return {
        po_id: id,
        material_id: item.materialId,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_rate: item.taxRate,
        amount: amt.toFixed(2),
        remarks: item.remarks,
      };
    });
    await db("purchase_order_items").insert(items);
    updateData.subtotal = subtotal.toFixed(2);
    updateData.tax_amount = taxAmount.toFixed(2);
    updateData.total_amount = (subtotal + taxAmount).toFixed(2);
  }

  const [updated] = await db("purchase_orders").where({ id }).update(updateData).returning("*");
  return updated;
}

export async function submitOrder(companyId: string, id: string, userId: string) {
  const order = await db("purchase_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "采购订单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能提审草稿状态订单");

  // Set status first (approval service may override if auto-approved)
  await db("purchase_orders").where({ id }).update({ status: "pending_approval" });

  // Submit to approval workflow
  const result = await approvalService.submitForApproval(companyId, "purchase_order", id, userId);
  return result;
}

export async function cancelOrder(companyId: string, id: string) {
  const order = await db("purchase_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "采购订单不存在");
  if (["received", "cancelled"].includes(order.status)) {
    throw new AppError(400, "该状态订单无法取消");
  }

  const [updated] = await db("purchase_orders").where({ id }).update({ status: "cancelled" }).returning("*");
  return updated;
}

export async function createReceipt(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("purchase_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "采购订单不存在");
  if (!["approved", "partially_received"].includes(order.status)) {
    throw new AppError(400, "订单未审批或已收货完毕");
  }

  const receiptNo = await generateDocumentNo(companyId, "REC");
  const totalAmount = data.items.reduce((sum: number, i: any) => sum + i.quantity * i.unitPrice, 0);

  const [receipt] = await db("purchase_receipts")
    .insert({
      company_id: companyId,
      receipt_no: receiptNo,
      po_id: orderId,
      supplier_id: order.supplier_id,
      warehouse_id: data.warehouseId,
      receipt_date: data.receiptDate,
      total_amount: totalAmount.toFixed(2),
      created_by: userId,
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    receipt_id: receipt.id,
    po_item_id: item.poItemId,
    material_id: item.materialId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    amount: (item.quantity * item.unitPrice).toFixed(2),
    lot_no: item.lotNo,
    warehouse_id: data.warehouseId,
  }));
  await db("purchase_receipt_items").insert(items);

  return receipt;
}

export async function confirmReceipt(companyId: string, receiptId: string) {
  const receipt = await db("purchase_receipts")
    .where({ company_id: companyId, id: receiptId })
    .first();
  if (!receipt) throw new AppError(404, "收货单不存在");
  if (receipt.status !== "draft") throw new AppError(400, "该收货单已确认");

  const items = await db("purchase_receipt_items").where({ receipt_id: receiptId });

  await db.transaction(async (trx) => {
    for (const item of items) {
      // Create FIFO cost lot
      await createCostLot(
        companyId, item.material_id, item.warehouse_id, item.lot_no,
        Number(item.quantity), Number(item.unit_price),
        "purchase", receiptId, new Date(receipt.receipt_date)
      );

      // Create inventory transaction
      await createInventoryTransaction(
        companyId, "purchase_receipt", "purchase_receipt", receiptId,
        item.material_id, item.warehouse_id, item.lot_no,
        Number(item.quantity), Number(item.unit_price),
        new Date(receipt.receipt_date)
      );

      // Update balance
      await updateBalance(
        companyId, item.material_id, item.warehouse_id, item.lot_no,
        Number(item.quantity), Number(item.quantity) * Number(item.unit_price)
      );

      // Update PO item received_qty
      await trx("purchase_order_items")
        .where({ id: item.po_item_id })
        .increment("received_qty", Number(item.quantity));
    }

    // Update receipt status
    await trx("purchase_receipts").where({ id: receiptId }).update({ status: "confirmed" });

    // Update PO status
    const po = await trx("purchase_orders").where({ id: receipt.po_id }).first();
    const poItems = await trx("purchase_order_items").where({ po_id: receipt.po_id });
    const allReceived = poItems.every(
      (i: any) => Number(i.received_qty) >= Number(i.quantity)
    );
    const partialReceived = poItems.some(
      (i: any) => Number(i.received_qty) > 0
    );

    if (allReceived) {
      await trx("purchase_orders").where({ id: receipt.po_id }).update({ status: "received" });
    } else if (partialReceived) {
      await trx("purchase_orders").where({ id: receipt.po_id }).update({ status: "partially_received" });
    }
  });

  return receipt;
}

export async function createReturn(companyId: string, receiptId: string, data: any) {
  const receipt = await db("purchase_receipts")
    .where({ company_id: companyId, id: receiptId })
    .first();
  if (!receipt) throw new AppError(404, "收货单不存在");
  if (receipt.status !== "confirmed") throw new AppError(400, "只能对已确认的收货单退货");

  const returnNo = await generateDocumentNo(companyId, "PRT");
  const totalAmount = data.items.reduce((sum: number, i: any) => sum + i.quantity * i.unitPrice, 0);

  const [ret] = await db("purchase_returns")
    .insert({
      company_id: companyId,
      return_no: returnNo,
      po_id: receipt.po_id,
      receipt_id: receiptId,
      supplier_id: receipt.supplier_id,
      warehouse_id: data.warehouseId,
      return_date: data.returnDate,
      reason: data.reason,
      total_amount: totalAmount.toFixed(2),
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    return_id: ret.id,
    receipt_item_id: item.receiptItemId,
    material_id: item.materialId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    amount: (item.quantity * item.unitPrice).toFixed(2),
    lot_no: item.lotNo,
  }));
  await db("purchase_return_items").insert(items);

  return ret;
}

export async function confirmReturn(companyId: string, returnId: string) {
  const ret = await db("purchase_returns").where({ company_id: companyId, id: returnId }).first();
  if (!ret) throw new AppError(404, "退货单不存在");
  if (ret.status !== "draft") throw new AppError(400, "该退货单已确认");

  const items = await db("purchase_return_items").where({ return_id: returnId });

  await db.transaction(async (trx) => {
    for (const item of items) {
      // Negative inventory transaction (remove from stock)
      await createInventoryTransaction(
        companyId, "purchase_return", "purchase_return", returnId,
        item.material_id, ret.warehouse_id, item.lot_no,
        -Number(item.quantity), Number(item.unit_price),
        new Date(ret.return_date)
      );

      // Update balance (negative)
      await updateBalance(
        companyId, item.material_id, ret.warehouse_id, item.lot_no,
        -Number(item.quantity), -Number(item.quantity) * Number(item.unit_price)
      );

      // Update PO item returned_qty
      const receiptItem = await trx("purchase_receipt_items").where({ id: item.receipt_item_id }).first();
      if (receiptItem) {
        await trx("purchase_order_items")
          .where({ id: receiptItem.po_item_id })
          .increment("returned_qty", Number(item.quantity));
      }

      // Deduct from cost lot (FIFO: create negative lot or reduce)
      await trx("inventory_cost_lots")
        .where({ material_id: item.material_id, warehouse_id: ret.warehouse_id, lot_no: item.lot_no, is_active: true })
        .where("remaining_qty", ">", 0)
        .update({ is_active: false });
    }

    await trx("purchase_returns").where({ id: returnId }).update({ status: "confirmed" });
  });

  return ret;
}
