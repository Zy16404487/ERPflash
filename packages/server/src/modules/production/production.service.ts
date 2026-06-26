import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { generateDocumentNo } from "../../utils/numbering";
import { consumeFifo, createCostLot, createInventoryTransaction, updateBalance } from "../inventory/inventory.service";
import * as approvalService from "../approval/approval.service";

export async function listOrders(companyId: string, pagination: any) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc" } = pagination;
  let query = db("production_orders")
    .join("materials", "materials.id", "production_orders.material_id")
    .where("production_orders.company_id", companyId);

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select(
      "production_orders.*",
      "materials.code as material_code", "materials.name as material_name",
      "materials.substrate_thickness", "materials.substrate_width", "materials.variety"
    )
    .orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createOrder(companyId: string, userId: string, data: any) {
  const orderNo = await generateDocumentNo(companyId, "MO");

  const [order] = await db("production_orders")
    .insert({
      company_id: companyId, order_no: orderNo,
      so_id: data.soId, so_item_id: data.soItemId,
      material_id: data.materialId, bom_id: data.bomId, route_id: data.routeId,
      quantity: data.quantity,
      planned_start: data.plannedStart, planned_end: data.plannedEnd,
      processing_spec: data.processingSpec,
      status: "draft", remarks: data.remarks, created_by: userId,
    })
    .returning("*");

  // Copy route steps to production steps
  if (data.routeId) {
    const steps = await db("process_route_steps").where({ route_id: data.routeId }).orderBy("step_no", "asc");
    const orderSteps = steps.map((s: any) => ({
      production_order_id: order.id,
      route_step_id: s.id,
      planned_qty: data.quantity,
      status: "pending",
    }));
    if (orderSteps.length > 0) {
      await db("production_order_steps").insert(orderSteps);
    }
  }

  return order;
}

export async function getOrder(companyId: string, id: string) {
  const order = await db("production_orders")
    .join("materials", "materials.id", "production_orders.material_id")
    .leftJoin("boms", "boms.id", "production_orders.bom_id")
    .where("production_orders.company_id", companyId)
    .where("production_orders.id", id)
    .select(
      "production_orders.*",
      "materials.code", "materials.name", "materials.unit",
      "materials.substrate_thickness", "materials.substrate_width", "materials.variety",
      "boms.version as bom_version"
    )
    .first();
  if (!order) throw new AppError(404, "生产工单不存在");

  const steps = await db("production_order_steps")
    .join("process_route_steps", "process_route_steps.id", "production_order_steps.route_step_id")
    .leftJoin("employees", "employees.id", "production_order_steps.assigned_to")
    .where("production_order_steps.production_order_id", id)
    .select("production_order_steps.*", "process_route_steps.process_name", "process_route_steps.piece_rate", "employees.name as worker_name")
    .orderBy("process_route_steps.step_no", "asc");

  return { ...order, steps };
}

export async function submitOrder(companyId: string, id: string, userId: string) {
  const order = await db("production_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "生产工单不存在");
  if (order.status !== "draft") throw new AppError(400, "只能提审草稿状态工单");

  await db("production_orders").where({ id }).update({ status: "pending_approval" });
  return approvalService.submitForApproval(companyId, "production_order", id, userId);
}

export async function startOrder(companyId: string, id: string) {
  const order = await db("production_orders").where({ company_id: companyId, id }).first();
  if (!order) throw new AppError(404, "生产工单不存在");
  if (order.status !== "approved") throw new AppError(400, "只能启动已审批工单");
  return db("production_orders").where({ id }).update({ status: "in_progress", actual_start: db.fn.now() }).returning("*").then(r => r[0]);
}

export async function issueMaterials(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("production_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "生产工单不存在");

  const issueNo = await generateDocumentNo(companyId, "PI");

  const [issue] = await db("production_issues")
    .insert({
      company_id: companyId, issue_no: issueNo, production_order_id: orderId,
      warehouse_id: data.warehouseId, issue_date: data.issueDate, created_by: userId,
    })
    .returning("*");

  const items = data.items.map((item: any) => ({
    issue_id: issue.id, material_id: item.materialId,
    bom_item_id: item.bomItemId, quantity: item.quantity, lot_no: item.lotNo,
  }));
  await db("production_issue_items").insert(items);

  return issue;
}

export async function confirmIssue(companyId: string, issueId: string) {
  const issue = await db("production_issues").where({ company_id: companyId, id: issueId }).first();
  if (!issue) throw new AppError(404, "领料单不存在");
  if (issue.status !== "draft") throw new AppError(400, "该领料单已确认");

  const items = await db("production_issue_items").where({ issue_id: issueId });

  await db.transaction(async (trx) => {
    for (const item of items) {
      const fifoResult = await consumeFifo(
        companyId, item.material_id, issue.warehouse_id,
        Number(item.quantity), new Date(issue.issue_date)
      );

      await createInventoryTransaction(
        companyId, "production_issue", "production_issue", issueId,
        item.material_id, issue.warehouse_id, item.lot_no,
        -Number(item.quantity), fifoResult.weightedUnitCost,
        new Date(issue.issue_date)
      );

      await updateBalance(
        companyId, item.material_id, issue.warehouse_id, item.lot_no,
        -Number(item.quantity), -fifoResult.totalCost
      );
    }

    await trx("production_issues").where({ id: issueId }).update({ status: "confirmed" });
  });

  return issue;
}

export async function updateStepProgress(companyId: string, orderId: string, stepId: string, data: any) {
  const step = await db("production_order_steps")
    .join("production_orders", "production_orders.id", "production_order_steps.production_order_id")
    .where("production_orders.company_id", companyId)
    .where("production_order_steps.id", stepId)
    .select("production_order_steps.*", "production_orders.status as order_status")
    .first();

  if (!step) throw new AppError(404, "工序不存在");

  const updates: Record<string, unknown> = {};
  if (data.completedQty !== undefined) updates.completed_qty = data.completedQty;
  if (data.defectiveQty !== undefined) updates.defective_qty = data.defectiveQty;
  if (data.status) updates.status = data.status;
  if (data.assignedTo) updates.assigned_to = data.assignedTo;
  if (data.status === "in_progress") updates.start_time = db.fn.now();
  if (data.status === "completed") {
    updates.end_time = db.fn.now();
    // Calculate piece wage
    const routeStep = await db("process_route_steps").where({ id: step.route_step_id }).first();
    if (routeStep?.piece_rate && data.completedQty) {
      updates.piece_wage_amount = Number(data.completedQty) * Number(routeStep.piece_rate);
    }
  }

  await db("production_order_steps").where({ id: stepId }).update(updates);

  // If completed, record piece wage
  if (data.status === "completed" && data.assignedTo) {
    const routeStep = await db("process_route_steps").where({ id: step.route_step_id }).first();
    if (routeStep?.piece_rate && data.completedQty) {
      const amount = Number(data.completedQty) * Number(routeStep.piece_rate);
      const period = new Date().toISOString().slice(0, 7);
      await db("piece_wage_records").insert({
        company_id: companyId,
        employee_id: data.assignedTo,
        production_order_step_id: stepId,
        quantity_completed: data.completedQty,
        piece_rate: routeStep.piece_rate,
        amount: amount.toFixed(2),
        wage_period: period,
      });
    }
  }

  return db("production_order_steps").where({ id: stepId }).first();
}

export async function receiveFinishedGoods(companyId: string, orderId: string, userId: string, data: any) {
  const order = await db("production_orders").where({ company_id: companyId, id: orderId }).first();
  if (!order) throw new AppError(404, "生产工单不存在");

  const receiptNo = await generateDocumentNo(companyId, "PRC");

  const [receipt] = await db("production_receipts")
    .insert({
      company_id: companyId, receipt_no: receiptNo, production_order_id: orderId,
      warehouse_id: data.warehouseId, receipt_date: data.receiptDate,
      quantity: data.quantity,
      roll_no: data.rollNo,
      std_weight: data.stdWeight,
      actual_weight: data.actualWeight,
      meter_length: data.meterLength,
      rack_no: data.rackNo,
      tail_material: data.tailMaterial,
      created_by: userId,
    })
    .returning("*");

  // Backflush: auto-consume from line-side warehouse (倒冲领料)
  if (data.backflush) {
    const bomItems = await db("bom_items")
      .where({ bom_id: order.bom_id, is_alternative: false })
      .select("material_id", "quantity");

    // First check if materials are available at default warehouse or line-side
    const lineWarehouse = await db("warehouses")
      .where({ company_id: companyId, warehouse_type: "wip" })
      .first();

    if (lineWarehouse && bomItems.length > 0) {
      for (const bi of bomItems) {
        const needed = Number(bi.quantity) / Number(order.quantity) * Number(data.quantity);
        const fifoResult = await consumeFifo(
          companyId, bi.material_id, lineWarehouse.id,
          needed, new Date(data.receiptDate)
        );
        await createInventoryTransaction(
          companyId, "production_receipt_backflush", "production_receipt", receipt.id,
          bi.material_id, lineWarehouse.id, `BF-${receipt.receipt_no}`,
          -needed, fifoResult.weightedUnitCost,
          new Date(data.receiptDate)
        );
        await updateBalance(
          companyId, bi.material_id, lineWarehouse.id, `BF-${receipt.receipt_no}`,
          -needed, -fifoResult.totalCost
        );
      }
    }
  }

  // Calculate unit cost from BOM + processing costs
  const unitCost = data.unitCost || await calculateBomCost(companyId, order.bom_id, order.quantity, data.quantity);

  // Create cost lot for finished goods
  await createCostLot(
    companyId, order.material_id, data.warehouseId, `FG-${receipt.receipt_no}`,
    Number(data.quantity), unitCost,
    "production", receipt.id, new Date(data.receiptDate)
  );

  await createInventoryTransaction(
    companyId, "production_receipt", "production_receipt", receipt.id,
    order.material_id, data.warehouseId, `FG-${receipt.receipt_no}`,
    Number(data.quantity), unitCost,
    new Date(data.receiptDate)
  );

  await updateBalance(
    companyId, order.material_id, data.warehouseId, `FG-${receipt.receipt_no}`,
    Number(data.quantity), Number(data.quantity) * unitCost
  );

  // Update order status
  await db("production_receipts").where({ id: receipt.id }).update({ status: "confirmed" });
  const totalReceived = await db("production_receipts")
    .where({ production_order_id: orderId, status: "confirmed" })
    .sum("quantity as total");
  const receivedQty = Number(totalReceived[0]?.total || 0);
  if (receivedQty >= Number(order.quantity)) {
    await db("production_orders").where({ id: orderId }).update({ status: "completed", actual_end: db.fn.now() });
  }

  return receipt;
}

async function calculateBomCost(companyId: string, bomId: string, baseQty: number, producedQty: number): Promise<number> {
  const items = await db("bom_items")
    .where({ bom_id: bomId, is_alternative: false })
    .select("material_id", "quantity");

  let totalCost = 0;
  for (const item of items) {
    const costLots = await db("inventory_cost_lots")
      .where({ company_id: companyId, material_id: item.material_id, is_active: true })
      .whereRaw("initial_qty - consumed_qty > 0")
      .orderBy("receipt_date", "asc");
    if (costLots.length > 0) {
      const rate = Number(item.quantity) / baseQty * producedQty;
      totalCost += rate * Number(costLots[0].unit_cost);
    }
  }
  return producedQty > 0 ? totalCost / producedQty : 0;
}

export async function listReceipts(companyId: string, orderId: string) {
  return db("production_receipts")
    .leftJoin("warehouses", "warehouses.id", "production_receipts.warehouse_id")
    .where("production_receipts.company_id", companyId)
    .where("production_receipts.production_order_id", orderId)
    .select(
      "production_receipts.*",
      "warehouses.name as warehouse_name"
    )
    .orderBy("production_receipts.created_at", "desc");
}

export async function listPieceWages(companyId: string, period?: string, employeeId?: string) {
  let query = db("piece_wage_records")
    .join("employees", "employees.id", "piece_wage_records.employee_id")
    .where("piece_wage_records.company_id", companyId);

  if (period) query = query.where("wage_period", period);
  if (employeeId) query = query.where("employee_id", employeeId);

  return query
    .select("piece_wage_records.*", "employees.name as employee_name", "employees.code as employee_code")
    .orderBy("wage_period", "desc");
}
