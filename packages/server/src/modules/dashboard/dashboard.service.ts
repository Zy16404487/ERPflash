import db from "../../config/database";

function extractCount(rows: any[]): number {
  if (!rows || rows.length === 0) return 0;
  const row = rows[0];
  // SQLite + knex returns {'count(*)': N}, PostgreSQL returns {count: N}
  return Number(row.count ?? row['count(*)'] ?? 0);
}

function extractSum(rows: any[]): number {
  if (!rows || rows.length === 0) return 0;
  const row = rows[0];
  return Number(row.sum ?? row['sum(total_amount)'] ?? row['sum(amount)'] ?? 0);
}

export async function getStats(companyId: string) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const monthStart = `${year}${month}01`;

  const [
    materialRows, purchaseRows, salesRows, approvalRows,
    bomRows, partnerRows, warehouseRows, employeeRows,
    productionRows, outsourceRows, inventoryValueRows,
    purchaseAmountRows, salesAmountRows,
    // order status distribution
    purchaseDraft, purchasePending, purchaseApproved, purchaseCompleted,
    salesDraft, salesPending, salesApproved, salesCompleted,
    productionDraft2, productionPending, productionApproved2, productionInProgress, productionCompleted,
    // recent activities (last 10)
  ] = await Promise.all([
    db("materials").where({ company_id: companyId, is_active: true }).count(),
    db("purchase_orders").where({ company_id: companyId }).where("order_date", ">=", monthStart).count(),
    db("sales_orders").where({ company_id: companyId }).where("order_date", ">=", monthStart).count(),
    db("approval_records").where({ company_id: companyId, status: "pending" }).count(),
    db("boms").where({ company_id: companyId, is_active: true }).count(),
    db("business_partners").where({ company_id: companyId, is_active: true }).count(),
    db("warehouses").where({ company_id: companyId, is_active: true }).count(),
    db("employees").where({ company_id: companyId, is_active: true }).count(),
    db("production_orders").where({ company_id: companyId }).where("created_at", ">=", monthStart).count(),
    db("outsource_orders").where({ company_id: companyId }).where("created_at", ">=", monthStart).count(),
    db("inventory_balances").where({ company_id: companyId }).where("quantity", ">", 0).sum("quantity as sum"),
    db("purchase_orders").where({ company_id: companyId }).where("order_date", ">=", monthStart).sum("total_amount as sum"),
    db("sales_orders").where({ company_id: companyId }).where("order_date", ">=", monthStart).sum("total_amount as sum"),
    // purchase status distribution
    db("purchase_orders").where({ company_id: companyId, status: "draft" }).count(),
    db("purchase_orders").where({ company_id: companyId, status: "pending_approval" }).count(),
    db("purchase_orders").where({ company_id: companyId, status: "approved" }).count(),
    db("purchase_orders").where({ company_id: companyId, status: "completed" }).count(),
    // sales status distribution
    db("sales_orders").where({ company_id: companyId, status: "draft" }).count(),
    db("sales_orders").where({ company_id: companyId, status: "pending_approval" }).count(),
    db("sales_orders").where({ company_id: companyId, status: "approved" }).count(),
    db("sales_orders").where({ company_id: companyId, status: "completed" }).count(),
    // production status distribution
    db("production_orders").where({ company_id: companyId, status: "draft" }).count(),
    db("production_orders").where({ company_id: companyId, status: "pending_approval" }).count(),
    db("production_orders").where({ company_id: companyId, status: "approved" }).count(),
    db("production_orders").where({ company_id: companyId, status: "in_progress" }).count(),
    db("production_orders").where({ company_id: companyId, status: "completed" }).count(),
  ]);

  // Recent activities
  const recentApprovals = await db("approval_records")
    .where({ company_id: companyId })
    .orderBy("submitted_at", "desc")
    .limit(10)
    .select("id", "resource_type", "resource_id", "status", "submitted_at");

  const recentActivities = recentApprovals.map((r: any) => {
    const typeMap: Record<string, string> = {
      purchase_order: "采购订单",
      sales_order: "销售订单",
      production_order: "生产工单",
      outsource_order: "委外订单",
    };
    const statusMap: Record<string, string> = {
      pending: "待审批",
      approved: "已通过",
      rejected: "已驳回",
    };
    return {
      id: r.id,
      type: typeMap[r.resource_type] || r.resource_type,
      status: statusMap[r.status] || r.status,
      time: r.submitted_at,
    };
  });

  return {
    // base counts
    materialCount: extractCount(materialRows),
    purchaseOrderCount: extractCount(purchaseRows),
    salesOrderCount: extractCount(salesRows),
    pendingApprovalCount: extractCount(approvalRows),
    bomCount: extractCount(bomRows),
    partnerCount: extractCount(partnerRows),
    warehouseCount: extractCount(warehouseRows),
    employeeCount: extractCount(employeeRows),
    productionOrderCount: extractCount(productionRows),
    outsourceOrderCount: extractCount(outsourceRows),
    // financial
    totalInventoryQty: Math.round(extractSum(inventoryValueRows) * 100) / 100,
    monthPurchaseAmount: Math.round(extractSum(purchaseAmountRows) * 100) / 100,
    monthSalesAmount: Math.round(extractSum(salesAmountRows) * 100) / 100,
    // order status distribution
    orderStatusDistribution: {
      purchase: {
        draft: extractCount(purchaseDraft),
        pending: extractCount(purchasePending),
        approved: extractCount(purchaseApproved),
        completed: extractCount(purchaseCompleted),
      },
      sales: {
        draft: extractCount(salesDraft),
        pending: extractCount(salesPending),
        approved: extractCount(salesApproved),
        completed: extractCount(salesCompleted),
      },
      production: {
        draft: extractCount(productionDraft2),
        pending: extractCount(productionPending),
        approved: extractCount(productionApproved2),
        inProgress: extractCount(productionInProgress),
        completed: extractCount(productionCompleted),
      },
    },
    // recent activities
    recentActivities,
  };
}
