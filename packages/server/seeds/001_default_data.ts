import { Knex } from "knex";
import bcrypt from "bcryptjs";

async function insertOne(knex: Knex, table: string, data: Record<string, unknown>) {
  // SQLite: insert then fetch back by looking up the last row
  // Use the rowid-based approach: insert, then get the row with max(rowid)
  await knex(table).insert(data);
  const rows = await knex(table).select("*").orderBy("rowid", "desc").limit(1);
  return rows[0];
}

export async function seed(knex: Knex): Promise<void> {
  // Truncate all in order
  const tables = [
    "migration_error_logs", "migration_records", "migration_batches",
    "kingdee_sync_logs", "export_doc_items", "export_documents",
    "approval_history", "approval_records", "approval_flow_nodes",
    "approval_flows", "user_roles", "role_permissions", "data_permissions",
    "users", "roles", "permissions", "document_sequences", "companies",
  ];
  for (const t of tables) {
    await knex(t).del();
  }

  const pw = await bcrypt.hash("admin123", 10);

  // Company
  const company = await insertOne(knex, "companies", {
    code: "MAIN", name: "默认公司", short_name: "默认", currency: "CNY",
    base_currency: "CNY", accounting_standard: "cn_gaap",
  });

  // Users
  const passwords = [pw, pw, pw, pw, pw, pw];
  const userData = [
    { company_id: company.id, username: "admin", password_hash: passwords[0], real_name: "系统管理员", email: "admin@erpflash.com", is_active: true },
    { company_id: company.id, username: "finance", password_hash: passwords[1], real_name: "财务主管", email: "finance@erpflash.com", is_active: true },
    { company_id: company.id, username: "purchaser", password_hash: passwords[2], real_name: "采购员", email: "purchaser@erpflash.com", is_active: true },
    { company_id: company.id, username: "sales", password_hash: passwords[3], real_name: "销售员", email: "sales@erpflash.com", is_active: true },
    { company_id: company.id, username: "production", password_hash: passwords[4], real_name: "生产管理员", email: "production@erpflash.com", is_active: true },
    { company_id: company.id, username: "manager", password_hash: passwords[5], real_name: "总经理", email: "manager@erpflash.com", is_active: true },
  ];
  await knex("users").insert(userData);
  const users = await knex("users").where("company_id", company.id).orderBy("rowid");
  const admin = users[0], finance = users[1], purchaser = users[2], sales = users[3], production = users[4], manager = users[5];

  // Permissions
  const perms = [
    "dashboard.view",
    "materials.view", "materials.create", "materials.edit", "materials.delete",
    "boms.view", "boms.create", "boms.edit", "boms.delete",
    "partners.view", "partners.create", "partners.edit", "partners.delete",
    "warehouses.view", "warehouses.create", "warehouses.edit", "warehouses.delete",
    "employees.view", "employees.create", "employees.edit", "employees.delete",
    "purchase.view", "purchase.create", "purchase.edit", "purchase.submit", "purchase.receipt",
    "sales.view", "sales.create", "sales.edit", "sales.submit", "sales.delivery",
    "inventory.view", "inventory.transfer", "inventory.count",
    "production.view", "production.create", "production.start", "production.receipt",
    "outsource.view", "outsource.create", "outsource.issue", "outsource.receipt",
    "finance.view", "finance.voucher_create", "finance.voucher_post", "finance.reports",
    "approval.view", "approval.approve", "approval.reject",
    "users.view", "users.create", "users.edit", "users.delete", "users.assign_roles",
    "roles.view", "roles.create", "roles.edit", "roles.delete",
    "migration.view", "migration.import", "migration.apply",
    "kingdee.view", "kingdee.sync",
    "export.view", "export.create",
    "mrp.view", "mrp.calculate",
  ];
  const permRows = perms.map(p => ({ code: p, name: p, category: p.split(".")[0], resource: p.split(".")[0] }));
  await knex("permissions").insert(permRows);
  const allPermIds = await knex("permissions").select("id");

  // Roles
  const roleData = [
    { company_id: company.id, name: "超级管理员", description: "系统全部功能权限" },
    { company_id: company.id, name: "财务主管", description: "财务模块、报表、审批" },
    { company_id: company.id, name: "采购员", description: "采购订单、收货" },
    { company_id: company.id, name: "销售员", description: "销售订单、发货" },
    { company_id: company.id, name: "生产管理员", description: "BOM、生产工单、委外" },
    { company_id: company.id, name: "总经理", description: "查看全部、审批全部" },
  ];
  await knex("roles").insert(roleData);
  const roles = await knex("roles").where("company_id", company.id).orderBy("rowid");
  const adminRole = roles[0], financeRole = roles[1], purchaserRole = roles[2], salesRole = roles[3], prodRole = roles[4], mgrRole = roles[5];

  // Admin role: all permissions
  await knex("role_permissions").insert(allPermIds.map(p => ({ role_id: adminRole.id, permission_id: p.id })));

  // Finance role
  const financePerms = ["dashboard.view", "finance.view", "finance.voucher_create", "finance.voucher_post", "finance.reports", "approval.view", "approval.approve", "approval.reject", "export.view"];
  await assignPerms(knex, financeRole.id, financePerms);

  // Purchaser role
  const purchaserPerms = ["dashboard.view", "materials.view", "partners.view", "purchase.view", "purchase.create", "purchase.edit", "purchase.submit", "purchase.receipt", "inventory.view", "approval.view"];
  await assignPerms(knex, purchaserRole.id, purchaserPerms);

  // Sales role
  const salesPerms = ["dashboard.view", "materials.view", "partners.view", "sales.view", "sales.create", "sales.edit", "sales.submit", "sales.delivery", "inventory.view", "approval.view", "export.view", "export.create"];
  await assignPerms(knex, salesRole.id, salesPerms);

  // Production role
  const prodPerms = ["dashboard.view", "materials.view", "boms.view", "boms.create", "boms.edit", "employees.view", "production.view", "production.create", "production.start", "production.receipt", "outsource.view", "outsource.create", "outsource.issue", "outsource.receipt", "inventory.view", "approval.view"];
  await assignPerms(knex, prodRole.id, prodPerms);

  // Manager role: all view + approval
  const managerViewPerms = perms.filter(p => p.endsWith(".view") || p.startsWith("approval"));
  await assignPerms(knex, mgrRole.id, managerViewPerms);

  // User-role assignments
  await knex("user_roles").insert([
    { user_id: admin.id, role_id: adminRole.id },
    { user_id: finance.id, role_id: financeRole.id },
    { user_id: purchaser.id, role_id: purchaserRole.id },
    { user_id: sales.id, role_id: salesRole.id },
    { user_id: production.id, role_id: prodRole.id },
    { user_id: manager.id, role_id: mgrRole.id },
  ]);

  // Approval flows
  const resourceTypes = ["purchase_order", "sales_order", "payment", "outsource_order", "production_order"];
  for (const rt of resourceTypes) {
    const flow = await insertOne(knex, "approval_flows", {
      company_id: company.id, name: `${resourceLabel[rt]}审批流程`, resource_type: rt,
    });

    await knex("approval_flow_nodes").insert([
      { flow_id: flow.id, node_order: 1, node_name: "部门主管", approver_type: "role", approver_id: financeRole.id,
        condition_field: "total_amount", condition_operator: "<", condition_value: 50000 },
      { flow_id: flow.id, node_order: 2, node_name: "财务总监", approver_type: "role", approver_id: financeRole.id,
        condition_field: "total_amount", condition_operator: ">=", condition_value: 50000, condition_value_to: 500000 },
      { flow_id: flow.id, node_order: 3, node_name: "总经理", approver_type: "user", approver_id: manager.id,
        condition_field: "total_amount", condition_operator: ">=", condition_value: 500000 },
    ]);
  }

  // Document sequences
  await knex("document_sequences").insert([
    { company_id: company.id, prefix: "PO", date: "20260101", current_seq: 0 },
    { company_id: company.id, prefix: "SO", date: "20260101", current_seq: 0 },
    { company_id: company.id, prefix: "PRD", date: "20260101", current_seq: 0 },
    { company_id: company.id, prefix: "VCH", date: "20260101", current_seq: 0 },
    { company_id: company.id, prefix: "OUT", date: "20260101", current_seq: 0 },
  ]);

  // Standard chart of accounts
  const accounts = getChartOfAccounts(company.id);
  await knex("chart_of_accounts").insert(accounts);
}

async function assignPerms(knex: Knex, roleId: string, permNames: string[]) {
  const perms = await knex("permissions").whereIn("name", permNames);
  await knex("role_permissions").insert(perms.map((p: any) => ({ role_id: roleId, permission_id: p.id })));
}

const resourceLabel: Record<string, string> = {
  purchase_order: "采购订单", sales_order: "销售订单", payment: "付款单",
  outsource_order: "委外加工单", production_order: "生产工单",
};

function getChartOfAccounts(companyId: string) {
  return [
    { company_id: companyId, code: "1001", name: "库存现金", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1002", name: "银行存款", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1122", name: "应收账款", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1123", name: "预付账款", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1221", name: "其他应收款", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1403", name: "原材料", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1405", name: "库存商品", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1408", name: "委托加工物资", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1601", name: "固定资产", account_type: "asset", direction: "debit", is_detail: true },
    { company_id: companyId, code: "1602", name: "累计折旧", account_type: "asset", direction: "credit", is_detail: true },
    { company_id: companyId, code: "2202", name: "应付账款", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "2203", name: "预收账款", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "2221", name: "应交税费", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "222101", name: "应交增值税-进项税额", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "222102", name: "应交增值税-销项税额", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "2241", name: "应付职工薪酬", account_type: "liability", direction: "credit", is_detail: true },
    { company_id: companyId, code: "4001", name: "实收资本", account_type: "equity", direction: "credit", is_detail: true },
    { company_id: companyId, code: "4103", name: "本年利润", account_type: "equity", direction: "credit", is_detail: true },
    { company_id: companyId, code: "4104", name: "利润分配", account_type: "equity", direction: "credit", is_detail: true },
    { company_id: companyId, code: "6001", name: "主营业务收入", account_type: "income", direction: "credit", is_detail: true },
    { company_id: companyId, code: "6051", name: "其他业务收入", account_type: "income", direction: "credit", is_detail: true },
    { company_id: companyId, code: "6061", name: "汇兑损益", account_type: "income", direction: "credit", is_detail: true },
    { company_id: companyId, code: "6401", name: "主营业务成本", account_type: "expense", direction: "debit", is_detail: true },
    { company_id: companyId, code: "6403", name: "营业税金及附加", account_type: "expense", direction: "debit", is_detail: true },
    { company_id: companyId, code: "6601", name: "销售费用", account_type: "expense", direction: "debit", is_detail: true },
    { company_id: companyId, code: "6602", name: "管理费用", account_type: "expense", direction: "debit", is_detail: true },
    { company_id: companyId, code: "6603", name: "财务费用", account_type: "expense", direction: "debit", is_detail: true },
    { company_id: companyId, code: "6711", name: "资产减值损失", account_type: "expense", direction: "debit", is_detail: true },
  ];
}
