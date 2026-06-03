import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";

export async function createDefaultFlows(companyId: string) {
  const resources = [
    { type: "purchase_order", name: "采购订单审批" },
    { type: "sales_order", name: "销售订单审批" },
    { type: "payment", name: "付款审批" },
    { type: "outsource_order", name: "委外加工单审批" },
    { type: "production_order", name: "生产工单审批" },
  ];

  for (const res of resources) {
    const existing = await db("approval_flows")
      .where({ company_id: companyId, resource_type: res.type })
      .first();
    if (existing) continue;

    const [flow] = await db("approval_flows")
      .insert({ company_id: companyId, name: res.name, resource_type: res.type })
      .returning("*");

    // Default 3 nodes with amount conditions
    const nodes = [
      { node_order: 1, node_name: "部门经理", approver_type: "role", condition_operator: "<", condition_value: 5000 },
      { node_order: 2, node_name: "财务总监", approver_type: "role", condition_operator: ">=", condition_value: 5000, condition_value_to: 50000 },
      { node_order: 3, node_name: "总经理", approver_type: "role", condition_operator: ">=", condition_value: 50000 },
    ];

    await db("approval_flow_nodes").insert(
      nodes.map((n) => ({ ...n, flow_id: flow.id, condition_field: "total_amount" }))
    );
  }
}

export async function submitForApproval(companyId: string, resourceType: string, resourceId: string, userId: string) {
  const flow = await db("approval_flows")
    .where({ company_id: companyId, resource_type: resourceType, is_active: true })
    .first();
  if (!flow) throw new AppError(404, "未找到审批流程");

  // Get the document to evaluate conditions
  const doc = await getDocumentForApproval(companyId, resourceType, resourceId);
  if (!doc) throw new AppError(404, "单据不存在");

  const docAmount = Number(doc.total_amount || 0);

  // Find active nodes based on conditions
  const allNodes = await db("approval_flow_nodes")
    .where({ flow_id: flow.id })
    .orderBy("node_order", "asc");

  const activeNodes: any[] = [];
  for (const node of allNodes) {
    const value = Number(node.condition_value);
    const valueTo = node.condition_value_to ? Number(node.condition_value_to) : null;

    let nodeActive = true;
    switch (node.condition_operator) {
      case "<":
        nodeActive = docAmount < value;
        break;
      case "<=":
        nodeActive = docAmount <= value;
        break;
      case ">":
        nodeActive = docAmount > value;
        break;
      case ">=":
        if (valueTo) {
          nodeActive = docAmount >= value && docAmount < valueTo;
        } else {
          nodeActive = docAmount >= value;
        }
        break;
      case "between":
        nodeActive = valueTo ? docAmount >= value && docAmount <= valueTo : docAmount >= value;
        break;
      default:
        nodeActive = true;
    }

    if (nodeActive) activeNodes.push(node);
  }

  if (activeNodes.length === 0) {
    // No approval needed - auto approve
    await handleApprovalResult(companyId, resourceType, resourceId, "approved");
    return { status: "auto_approved", message: "无需审批，自动通过" };
  }

  // Create approval record
  const [record] = await db("approval_records")
    .insert({
      company_id: companyId,
      resource_type: resourceType,
      resource_id: resourceId,
      flow_id: flow.id,
      current_node_id: activeNodes[0].id,
      status: "pending",
      submitted_by: userId,
    })
    .returning("*");

  // Create pending history for all active nodes
  await db("approval_history").insert(
    activeNodes.map((n) => ({
      approval_record_id: record.id,
      node_id: n.id,
      approver_id: userId, // placeholder, will be updated
      action: "pending",
    }))
  );

  // Update document status
  await updateDocumentApprovalStatus(companyId, resourceType, resourceId, "pending_approval");

  return { status: "submitted", record, activeNodes: activeNodes.length };
}

export async function approve(companyId: string, recordId: string, userId: string, comment?: string) {
  return processApprovalAction(companyId, recordId, userId, "approve", comment);
}

export async function reject(companyId: string, recordId: string, userId: string, comment?: string) {
  return processApprovalAction(companyId, recordId, userId, "reject", comment);
}

export async function returnStep(companyId: string, recordId: string, userId: string, comment?: string) {
  return processApprovalAction(companyId, recordId, userId, "return", comment);
}

async function processApprovalAction(companyId: string, recordId: string, userId: string, action: string, comment?: string) {
  const record = await db("approval_records").where({ company_id: companyId, id: recordId }).first();
  if (!record) throw new AppError(404, "审批记录不存在");
  if (record.status !== "pending") throw new AppError(400, "该审批已处理");

  // Record this action
  await db("approval_history")
    .where({ approval_record_id: recordId, node_id: record.current_node_id })
    .update({ approver_id: userId, action, comment, action_date: db.fn.now() });

  if (action === "reject") {
    // Rejected - close the approval
    await db("approval_records").where({ id: recordId }).update({ status: "rejected", completed_at: db.fn.now() });
    await handleApprovalResult(companyId, record.resource_type, record.resource_id, "rejected");
    return { status: "rejected" };
  }

  if (action === "return") {
    // Find previous node in the flow
    const allNodes = await db("approval_flow_nodes")
      .where({ flow_id: record.flow_id })
      .orderBy("node_order", "asc");
    const currentIdx = allNodes.findIndex((n: any) => n.id === record.current_node_id);
    if (currentIdx > 0) {
      await db("approval_records").where({ id: recordId }).update({ current_node_id: allNodes[currentIdx - 1].id });
    }
    return { status: "returned" };
  }

  // Approve: move to next node or complete
  const allNodes = await db("approval_flow_nodes")
    .where({ flow_id: record.flow_id })
    .orderBy("node_order", "asc");
  const currentIdx = allNodes.findIndex((n: any) => n.id === record.current_node_id);

  if (currentIdx < allNodes.length - 1) {
    // Move to next node
    await db("approval_records").where({ id: recordId }).update({ current_node_id: allNodes[currentIdx + 1].id });
    return { status: "pending", nextNode: allNodes[currentIdx + 1].node_name };
  }

  // All nodes approved
  await db("approval_records").where({ id: recordId }).update({ status: "approved", completed_at: db.fn.now() });
  await handleApprovalResult(companyId, record.resource_type, record.resource_id, "approved");
  return { status: "approved" };
}

export async function getPendingApprovals(companyId: string, userId: string) {
  return db("approval_records")
    .join("approval_flows", "approval_flows.id", "approval_records.flow_id")
    .join("approval_flow_nodes", "approval_flow_nodes.id", "approval_records.current_node_id")
    .join("users", "users.id", "approval_records.submitted_by")
    .where("approval_records.company_id", companyId)
    .where("approval_records.status", "pending")
    .select(
      "approval_records.*",
      "approval_flows.name as flow_name",
      "approval_flow_nodes.node_name",
      "users.real_name as submitted_by_name"
    )
    .orderBy("approval_records.submitted_at", "desc");
}

async function getDocumentForApproval(companyId: string, resourceType: string, resourceId: string) {
  let doc: any;
  switch (resourceType) {
    case "purchase_order":
      doc = await db("purchase_orders").where({ company_id: companyId, id: resourceId }).first();
      break;
    case "sales_order":
      doc = await db("sales_orders").where({ company_id: companyId, id: resourceId }).first();
      break;
    case "production_order":
      doc = await db("production_orders").where({ company_id: companyId, id: resourceId }).first();
      break;
    case "outsource_order":
      doc = await db("outsource_orders").where({ company_id: companyId, id: resourceId }).first();
      break;
    // payment uses a different table
    default:
      doc = { total_amount: 0 };
  }
  return doc;
}

async function updateDocumentApprovalStatus(companyId: string, resourceType: string, resourceId: string, status: string) {
  switch (resourceType) {
    case "purchase_order":
      await db("purchase_orders").where({ company_id: companyId, id: resourceId }).update({ approval_status: status });
      break;
    case "sales_order":
      await db("sales_orders").where({ company_id: companyId, id: resourceId }).update({ approval_status: status });
      break;
    case "production_order":
      await db("production_orders").where({ company_id: companyId, id: resourceId }).update({ approval_status: status });
      break;
    case "outsource_order":
      await db("outsource_orders").where({ company_id: companyId, id: resourceId }).update({ approval_status: status });
      break;
  }
}

async function handleApprovalResult(companyId: string, resourceType: string, resourceId: string, result: string) {
  const newStatus = result === "approved" ? "approved" : "rejected";
  const newApprovalStatus = result === "approved" ? "approved" : "rejected";

  switch (resourceType) {
    case "purchase_order":
      await db("purchase_orders")
        .where({ company_id: companyId, id: resourceId })
        .update({ status: newStatus, approval_status: newApprovalStatus });
      break;
    case "sales_order":
      await db("sales_orders")
        .where({ company_id: companyId, id: resourceId })
        .update({ status: newStatus, approval_status: newApprovalStatus });
      break;
    case "production_order":
      await db("production_orders")
        .where({ company_id: companyId, id: resourceId })
        .update({ status: newStatus, approval_status: newApprovalStatus });
      break;
    case "outsource_order":
      await db("outsource_orders")
        .where({ company_id: companyId, id: resourceId })
        .update({ status: newStatus, approval_status: newApprovalStatus });
      break;
  }
}
