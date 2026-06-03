import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { generateDocumentNo } from "../../utils/numbering";
import { consumeFifo, createCostLot, createInventoryTransaction, updateBalance } from "../inventory/inventory.service";
import * as approvalService from "../approval/approval.service";

export async function listOrders(companyId: string, pagination: any) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc" } = pagination;
  let query = db("outsource_orders")
    .join("business_partners", "business_partners.id", "outsource_orders.supplier_id")
    .join("materials", "materials.id", "outsource_orders.material_id")
    .where("outsource_orders.company_id", companyId);

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select(
      "outsource_orders.*",
      "business_partners.name as supplier_name",
      "materials.code as material_code", "materials.name as material_name"
    )
    .orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createOrder(companyId: string, userId: string, data: any) {
  const orderNo = await generateDocumentNo(companyId, "OS");

  const [order] = await db("outsource_orders")
    .insert({
      company_id: companyId, order_no: orderNo,
      supplier_id: data.supplierId, material_id: data.materialId,
      bom_id: data.bomId, quantity: data.quantity,
      planned_start: data.plannedStart, planned_end: data.plannedEnd,
      unit_price: data.unitPrice,
      total_amount: (data.quantity * data.unitPrice).toFixed(2),
      status: "draft", remarks: data.remarks, created_by: userId,
    })
    .returning("*");
  return order;
}

export async function getOrder(companyId: string, id: string) {
  const order = await db("outsource_orders")
    .join("business_partners", "business_partners.id", "outsource_orders.supplier_id")
    .join("materials", "materials.id", "outsource_orders.material_id")
    .leftJoin("boms", "boms.id", "outsource_orders.bom_id")
    .where("outsource_orders.company_id", companyId)
    .where("outsource_orders.id", id)
    .select(
      "outsource_orders.*",
      "business_partners.name as supplier_name",
      "materials.code", "materials.name", "materials.unit",
      "boms.version as bom_version"
    )
    .first();
  if (!order) throw new AppError(404, "委外订单不存在");

  const issues = await db("outsource_issues")
    .join("outsource_issue_items", "outsource_issue_items.issue_id", "outsource_issues.id")
    .join("materials", "materials.id", "outsource_issue_items.material_id")
    .where("outsource_issues.outsource_order_id", id)
    .select("outsource_issues.*", "outsource_issue_items.*", "materials.code", "materials.name");

  const returns = await db("outsource_returns")
    .join("outsource_return_items", "outsource_return_items.return_id", "outsource_returns.id")
    .where("outsource_returns.outsource_order_id", id)
    .select("outsource_returns.*", "outsource_return_items.*");

  return { ...order, issues, returns };
}

export async function submitOrder(companyId: string, id: string, userId: string) {
  const order = await db("outsource_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "委外订单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能提审草稿状态订单");

  await db("outsource_orders").where({ id }).update({ status: "pending_approval" });
  return approvalService.submitForApproval(companyId, "outsource_order", id, userId);
}

export async function approveOrder(companyId: string, id: string) {
  return db("outsource_orders").where({ company_id: companyId, id }).update({ status: "approved", approval_status: "approved" }).returning("*").then(r => r[0]);
}

export async function issueMaterials(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("outsource_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "委外订单不存在");
  if (!["approved", "in_progress"].includes(order.status)) throw new AppError(400, "订单状态不允许发料");

  const issueNo = await generateDocumentNo(companyId, "OSI");

  const [issue] = await db("outsource_issues")
    .insert({
      company_id: companyId, issue_no: issueNo, outsource_order_id: orderId,
      warehouse_id: data.warehouseId, issue_date: data.issueDate,
      expected_return_date: data.expectedReturnDate, created_by: userId,
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    issue_id: issue.id, material_id: item.materialId,
    bom_item_id: item.bomItemId, quantity: item.quantity, lot_no: item.lotNo,
  }));
  await db("outsource_issue_items").insert(items);

  // Update status
  await db("outsource_orders").where({ id: orderId }).update({ status: "in_progress" });

  return issue;
}

export async function confirmIssue(companyId: string, issueId: string) {
  const issue = await db("outsource_issues").where({ company_id: companyId, id: issueId }).first();
  if (!issue) throw new AppError(404, "发料单不存在");
  if (issue.status !== "draft") throw new AppError(400, "该发料单已确认");

  const items = await db("outsource_issue_items").where({ issue_id: issueId });

  await db.transaction(async (trx) => {
    for (const item of items) {
      const fifoResult = await consumeFifo(
        companyId, item.material_id, issue.warehouse_id,
        Number(item.quantity), new Date(issue.issue_date)
      );

      // Outbound from our warehouse
      await createInventoryTransaction(
        companyId, "outsource_issue", "outsource_issue", issueId,
        item.material_id, issue.warehouse_id, item.lot_no,
        -Number(item.quantity), fifoResult.weightedUnitCost,
        new Date(issue.issue_date)
      );

      await updateBalance(
        companyId, item.material_id, issue.warehouse_id, item.lot_no,
        -Number(item.quantity), -fifoResult.totalCost
      );

      // Update supplier inventory ledger
      const existing = await trx("outsource_supplier_inventory")
        .where({
          company_id: companyId,
          supplier_id: (await trx("outsource_orders").where({ id: issue.outsource_order_id }).first()).supplier_id,
          material_id: item.material_id, lot_no: item.lot_no,
        })
        .first();

      if (existing) {
        await trx("outsource_supplier_inventory")
          .where({ id: existing.id })
          .update({
            quantity: Number(existing.quantity) + Number(item.quantity),
            updated_at: db.fn.now(),
          });
      } else {
        const order = await trx("outsource_orders").where({ id: issue.outsource_order_id }).first();
        await trx("outsource_supplier_inventory").insert({
          company_id: companyId, supplier_id: order.supplier_id,
          material_id: item.material_id, lot_no: item.lot_no,
          quantity: item.quantity, unit_cost: fifoResult.weightedUnitCost,
        });
      }
    }

    await trx("outsource_issues").where({ id: issueId }).update({ status: "confirmed" });
  });

  return issue;
}

export async function receiveGoods(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("outsource_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "委外订单不存在");

  const returnNo = await generateDocumentNo(companyId, "OSR");

  const [ret] = await db("outsource_returns")
    .insert({
      company_id: companyId, return_no: returnNo, outsource_order_id: orderId,
      warehouse_id: data.warehouseId, return_date: data.returnDate, created_by: userId,
    })
    .returning("*");

  // The returned items are finished goods produced by the supplier
  const items = [{
    return_id: ret.id, material_id: order.material_id,
    quantity: data.quantity, lot_no: `OS-${returnNo}`,
  }];
  await db("outsource_return_items").insert(items);

  return ret;
}

export async function confirmReturn(companyId: string, returnId: string) {
  const ret = await db("outsource_returns").where({ company_id: companyId, id: returnId }).first();
  if (!ret) throw new AppError(404, "收货单不存在");
  if (ret.status !== "draft") throw new AppError(400, "该收货单已确认");

  const items = await db("outsource_return_items").where({ return_id: returnId });
  const order = await db("outsource_orders").where({ id: ret.outsource_order_id }).first();

  await db.transaction(async (trx) => {
    for (const item of items) {
      // Cost = materials sent + processing fee
      const processingFee = Number(order.unit_price);
      const materialCost = await calculateIssuedMaterialCost(companyId, ret.outsource_order_id);
      const totalUnitCost = (materialCost + processingFee * Number(item.quantity)) / Number(item.quantity);

      await createCostLot(
        companyId, item.material_id, ret.warehouse_id, item.lot_no,
        Number(item.quantity), totalUnitCost,
        "outsource", returnId, new Date(ret.return_date)
      );

      await createInventoryTransaction(
        companyId, "outsource_return", "outsource_return", returnId,
        item.material_id, ret.warehouse_id, item.lot_no,
        Number(item.quantity), totalUnitCost,
        new Date(ret.return_date)
      );

      await updateBalance(
        companyId, item.material_id, ret.warehouse_id, item.lot_no,
        Number(item.quantity), Number(item.quantity) * totalUnitCost
      );

      // Reduce supplier inventory
      const issueItems = await trx("outsource_issue_items")
        .join("outsource_issues", "outsource_issues.id", "outsource_issue_items.issue_id")
        .where("outsource_issues.outsource_order_id", ret.outsource_order_id)
        .where("outsource_issues.status", "confirmed")
        .select("outsource_issue_items.material_id", "outsource_issue_items.lot_no", "outsource_issue_items.quantity");

      for (const ii of issueItems) {
        const consumedRatio = Number(item.quantity) / Number(order.quantity);
        const consumedQty = Number(ii.quantity) * consumedRatio;
        await trx("outsource_supplier_inventory")
          .where({
            company_id: companyId, supplier_id: order.supplier_id,
            material_id: ii.material_id, lot_no: ii.lot_no,
          })
          .decrement("quantity", consumedQty);

        // Remove zero-balance records
        await trx("outsource_supplier_inventory")
          .where({ company_id: companyId, supplier_id: order.supplier_id, material_id: ii.material_id, lot_no: ii.lot_no })
          .where("quantity", "<=", 0.0001)
          .delete();
      }
    }

    await trx("outsource_returns").where({ id: returnId }).update({ status: "confirmed" });

    // Update order status
    const totalReceived = await trx("outsource_returns")
      .where({ outsource_order_id: ret.outsource_order_id, status: "confirmed" })
      .join("outsource_return_items", "outsource_return_items.return_id", "outsource_returns.id")
      .sum("outsource_return_items.quantity as total");

    const recvQty = Number(totalReceived[0]?.total || 0);
    if (recvQty >= Number(order.quantity)) {
      await trx("outsource_orders").where({ id: ret.outsource_order_id }).update({ status: "completed" });
    }
  });

  return ret;
}

async function calculateIssuedMaterialCost(companyId: string, orderId: string): Promise<number> {
  const items = await db("outsource_issue_items")
    .join("outsource_issues", "outsource_issues.id", "outsource_issue_items.issue_id")
    .where("outsource_issues.outsource_order_id", orderId)
    .where("outsource_issues.status", "confirmed")
    .select("outsource_issue_items.quantity", "outsource_issue_items.lot_no", "outsource_issue_items.material_id");

  let total = 0;
  for (const item of items) {
    const lots = await db("inventory_cost_lots")
      .where({ company_id: companyId, material_id: item.material_id, lot_no: item.lot_no })
      .orderBy("receipt_date", "desc")
      .first();
    if (lots) {
      total += Number(item.quantity) * Number(lots.unit_cost);
    }
  }
  return total;
}

export async function createQC(companyId: string, returnId: string, data: any) {
  const ret = await db("outsource_returns").where({ company_id: companyId, id: returnId }).first();
  if (!ret) throw new AppError(404, "收货单不存在");

  const [qc] = await db("outsource_qc_records")
    .insert({
      company_id: companyId,
      outsource_return_id: returnId,
      inspector_id: data.inspectorId,
      qc_date: data.qcDate,
      total_qty: data.totalQty,
      accepted_qty: data.acceptedQty,
      conclusion: data.conclusion,
      remarks: data.remarks,
    })
    .returning("*");

  // Update return item with accepted quantity if rejected
  if (data.conclusion === "partial" || data.conclusion === "rejected") {
    const rejectedQty = Number(data.totalQty) - Number(data.acceptedQty);
    if (rejectedQty > 0) {
      // The rejected portion does not enter inventory - handled by QC record tracking
    }
  }

  return qc;
}

export async function getSupplierInventory(companyId: string, supplierId: string) {
  return db("outsource_supplier_inventory")
    .join("materials", "materials.id", "outsource_supplier_inventory.material_id")
    .where("outsource_supplier_inventory.company_id", companyId)
    .where("outsource_supplier_inventory.supplier_id", supplierId)
    .where("outsource_supplier_inventory.quantity", ">", 0)
    .select(
      "outsource_supplier_inventory.*",
      "materials.code", "materials.name", "materials.unit"
    );
}
