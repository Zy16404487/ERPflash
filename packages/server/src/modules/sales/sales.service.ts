import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";
import { generateDocumentNo } from "../../utils/numbering";
import { consumeFifo, createCostLot, createInventoryTransaction, updateBalance } from "../inventory/inventory.service";
import * as approvalService from "../approval/approval.service";

export async function listOrders(companyId: string, pagination: PaginationParams, status?: string) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc", keyword } = pagination;

  let query = db("sales_orders")
    .join("business_partners", "business_partners.id", "sales_orders.customer_id")
    .where("sales_orders.company_id", companyId);

  if (status) query = query.where("sales_orders.status", status);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("sales_orders.order_no", "LIKE", `%${keyword}%`)
        .orWhere("business_partners.name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select(
      "sales_orders.*",
      "business_partners.code as customer_code",
      "business_partners.name as customer_name"
    )
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createOrder(companyId: string, userId: string, data: any) {
  const orderNo = await generateDocumentNo(companyId, "SO");

  let subtotal = 0;
  let taxAmount = 0;
  for (const item of data.items) {
    const amt = item.quantity * item.unitPrice;
    subtotal += amt;
    taxAmount += amt * item.taxRate / 100;
  }

  const [order] = await db("sales_orders")
    .insert({
      company_id: companyId,
      order_no: orderNo,
      customer_id: data.customerId,
      order_date: data.orderDate,
      delivery_date: data.deliveryDate,
      warehouse_id: data.warehouseId,
      currency: data.currency,
      exchange_rate: data.exchangeRate,
      subtotal: subtotal.toFixed(2),
      tax_amount: taxAmount.toFixed(2),
      total_amount: (subtotal + taxAmount).toFixed(2),
      status: "draft",
      sales_person_id: data.salesPersonId,
      remarks: data.remarks,
      created_by: userId,
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    so_id: order.id,
    material_id: item.materialId,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    tax_rate: item.taxRate,
    amount: (item.quantity * item.unitPrice).toFixed(2),
    remarks: item.remarks,
  }));
  await db("sales_order_items").insert(items);

  return order;
}

export async function getOrder(companyId: string, id: string) {
  const order = await db("sales_orders")
    .join("business_partners", "business_partners.id", "sales_orders.customer_id")
    .where("sales_orders.company_id", companyId)
    .where("sales_orders.id", id)
    .select("sales_orders.*", "business_partners.code as customer_code", "business_partners.name as customer_name")
    .first();
  if (!order) throw new AppError(404, "销售订单不存在");

  const items = await db("sales_order_items")
    .join("materials", "materials.id", "sales_order_items.material_id")
    .where("sales_order_items.so_id", id)
    .select("sales_order_items.*", "materials.code", "materials.name", "materials.unit", "materials.specification");

  return { ...order, items };
}

export async function updateOrder(companyId: string, id: string, data: any) {
  const order = await db("sales_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "销售订单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能修改草稿状态的订单");

  const updateData: Record<string, unknown> = {};
  if (data.customerId) updateData.customer_id = data.customerId;
  if (data.orderDate) updateData.order_date = data.orderDate;
  if (data.deliveryDate !== undefined) updateData.delivery_date = data.deliveryDate;
  if (data.warehouseId !== undefined) updateData.warehouse_id = data.warehouseId;
  if (data.currency) updateData.currency = data.currency;
  if (data.exchangeRate) updateData.exchange_rate = data.exchangeRate;
  if (data.salesPersonId !== undefined) updateData.sales_person_id = data.salesPersonId;
  if (data.remarks !== undefined) updateData.remarks = data.remarks;

  if (data.items) {
    await db("sales_order_items").where({ so_id: id }).delete();
    let subtotal = 0, taxAmount = 0;
    const items = data.items.map((item: any) => {
      const amt = item.quantity * item.unitPrice;
      subtotal += amt;
      taxAmount += amt * item.taxRate / 100;
      return {
        so_id: id, material_id: item.materialId, quantity: item.quantity,
        unit_price: item.unitPrice, tax_rate: item.taxRate, amount: amt.toFixed(2),
        remarks: item.remarks,
      };
    });
    await db("sales_order_items").insert(items);
    updateData.subtotal = subtotal.toFixed(2);
    updateData.tax_amount = taxAmount.toFixed(2);
    updateData.total_amount = (subtotal + taxAmount).toFixed(2);
  }

  return db("sales_orders").where({ id }).update(updateData).returning("*").then(r => r[0]);
}

export async function submitOrder(companyId: string, id: string, userId: string) {
  const order = await db("sales_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "销售订单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能提审草稿状态订单");

  await db("sales_orders").where({ id }).update({ status: "pending_approval" });
  return approvalService.submitForApproval(companyId, "sales_order", id, userId);
}

export async function cancelOrder(companyId: string, id: string) {
  const order = await db("sales_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "销售订单不存在");
  if (["delivered", "cancelled"].includes(order.status)) throw new AppError(400, "该状态订单无法取消");
  return db("sales_orders").where({ id }).update({ status: "cancelled" }).returning("*").then(r => r[0]);
}

export async function createDelivery(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("sales_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "销售订单不存在");
  if (!["approved", "partially_delivered"].includes(order.status)) throw new AppError(400, "订单未审批或已发货完毕");

  const deliveryNo = await generateDocumentNo(companyId, "DLV");
  const totalAmount = data.items.reduce((sum: number, i: any) => sum + i.quantity * i.unitPrice, 0);

  const [delivery] = await db("sales_deliveries")
    .insert({
      company_id: companyId, delivery_no: deliveryNo, so_id: orderId,
      customer_id: order.customer_id, warehouse_id: data.warehouseId,
      delivery_date: data.deliveryDate, total_amount: totalAmount.toFixed(2),
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    delivery_id: delivery.id, so_item_id: item.soItemId, material_id: item.materialId,
    quantity: item.quantity, unit_price: item.unitPrice,
    amount: (item.quantity * item.unitPrice).toFixed(2), lot_no: item.lotNo,
  }));
  await db("sales_delivery_items").insert(items);

  return delivery;
}

export async function confirmDelivery(companyId: string, deliveryId: string) {
  const delivery = await db("sales_deliveries").where({ company_id: companyId, id: deliveryId }).first();
  if (!delivery) throw new AppError(404, "发货单不存在");
  if (delivery.status !== "draft") throw new AppError(400, "该发货单已确认");

  const items = await db("sales_delivery_items").where({ delivery_id: deliveryId });

  await db.transaction(async (trx) => {
    for (const item of items) {
      // Consume FIFO lots
      const fifoResult = await consumeFifo(
        companyId, item.material_id, delivery.warehouse_id,
        Number(item.quantity), new Date(delivery.delivery_date)
      );

      // Create inventory transaction (negative for outbound)
      await createInventoryTransaction(
        companyId, "sales_delivery", "sales_delivery", deliveryId,
        item.material_id, delivery.warehouse_id, item.lot_no,
        -Number(item.quantity), fifoResult.weightedUnitCost,
        new Date(delivery.delivery_date)
      );

      // Update balance (negative)
      await updateBalance(
        companyId, item.material_id, delivery.warehouse_id, item.lot_no,
        -Number(item.quantity), -fifoResult.totalCost
      );

      // Update SO item delivered_qty and cost
      await trx("sales_order_items")
        .where({ id: item.so_item_id })
        .increment("delivered_qty", Number(item.quantity));

      if (fifoResult.weightedUnitCost > 0) {
        await trx("sales_order_items")
          .where({ id: item.so_item_id })
          .update({ cost_price: fifoResult.weightedUnitCost });
      }
    }

    await trx("sales_deliveries").where({ id: deliveryId }).update({ status: "confirmed" });

    // Update SO status
    const so = await trx("sales_orders").where({ id: delivery.so_id }).first();
    const soItems = await trx("sales_order_items").where({ so_id: delivery.so_id });
    const allDelivered = soItems.every((i: any) => Number(i.delivered_qty) >= Number(i.quantity));

    if (allDelivered) {
      await trx("sales_orders").where({ id: delivery.so_id }).update({ status: "delivered" });
      // Update SO cost_total
      const totalCost = soItems.reduce((sum: number, i: any) => sum + Number(i.delivered_qty) * Number(i.cost_price || 0), 0);
      await trx("sales_orders").where({ id: delivery.so_id }).update({ cost_total: totalCost.toFixed(2) });
    } else {
      await trx("sales_orders").where({ id: delivery.so_id }).update({ status: "partially_delivered" });
    }
  });

  return delivery;
}
