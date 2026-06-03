import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { generateDocumentNo } from "../../utils/numbering";

// ===== Chart of Accounts =====
export async function listAccounts(companyId: string, accountType?: string) {
  let query = db("chart_of_accounts").where({ company_id: companyId, is_active: true });
  if (accountType) query = query.where("account_type", accountType);
  return query.orderBy("code", "asc");
}

export async function createAccount(companyId: string, data: any) {
  const existing = await db("chart_of_accounts").where({ company_id: companyId, code: data.code }).first();
  if (existing) throw new AppError(400, "科目编码已存在");

  const [account] = await db("chart_of_accounts").insert({
    company_id: companyId, code: data.code, name: data.name,
    parent_id: data.parentId, account_type: data.accountType,
    direction: data.direction, is_detail: data.isDetail !== false,
  }).returning("*");
  return account;
}

// ===== Vouchers =====
export async function listVouchers(companyId: string, pagination: any, filters: any) {
  const { page, pageSize, sortBy = "voucher_date", sortOrder = "desc" } = pagination;

  let query = db("vouchers").where("vouchers.company_id", companyId);
  if (filters.status) query = query.where("vouchers.status", filters.status);
  if (filters.fiscalPeriod) query = query.where("vouchers.fiscal_period", filters.fiscalPeriod);

  const countResult = await query.clone().count();
  const countRow = countResult[0] as Record<string, unknown>;
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createVoucher(companyId: string, userId: string, data: any) {
  const voucherNo = await generateDocumentNo(companyId, "VCH");

  let totalDebit = 0, totalCredit = 0;
  for (const item of data.items) {
    totalDebit += Number(item.debitAmount || 0);
    totalCredit += Number(item.creditAmount || 0);
  }

  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new AppError(400, `借贷不平衡：借方 ${totalDebit.toFixed(2)} 贷方 ${totalCredit.toFixed(2)}`);
  }

  const [voucher] = await db("vouchers").insert({
    company_id: companyId, voucher_no: voucherNo,
    voucher_date: data.voucherDate, voucher_type: data.voucherType || "transfer",
    fiscal_period: data.voucherDate.slice(0, 7),
    total_debit: totalDebit.toFixed(2), total_credit: totalCredit.toFixed(2),
    source_type: data.sourceType, source_id: data.sourceId,
    status: "draft", remarks: data.remarks, created_by: userId,
  }).returning("*");

  const items = data.items.map((item: any) => ({
    voucher_id: voucher.id, account_id: item.accountId,
    description: item.description,
    debit_amount: item.debitAmount || 0, credit_amount: item.creditAmount || 0,
    currency: item.currency || "CNY", exchange_rate: item.exchangeRate || 1,
    debit_amount_base: item.debitAmount || 0, credit_amount_base: item.creditAmount || 0,
    business_partner_id: item.businessPartnerId, material_id: item.materialId,
  }));
  await db("voucher_items").insert(items);

  return voucher;
}

export async function getVoucher(companyId: string, id: string) {
  const voucher = await db("vouchers").where({ company_id: companyId, id }).first();
  if (!voucher) throw new AppError(404, "凭证不存在");

  const items = await db("voucher_items")
    .join("chart_of_accounts", "chart_of_accounts.id", "voucher_items.account_id")
    .where("voucher_items.voucher_id", id)
    .select("voucher_items.*", "chart_of_accounts.code as account_code", "chart_of_accounts.name as account_name");

  return { ...voucher, items };
}

export async function postVoucher(companyId: string, id: string, userId: string) {
  const voucher = await db("vouchers").where({ company_id: companyId, id }).first();
  if (!voucher) throw new AppError(404, "凭证不存在");
  if (voucher.status === "posted") throw new AppError(400, "凭证已过账");

  await db("vouchers").where({ id }).update({
    status: "posted", posted_by: userId, posted_at: db.fn.now(),
  });

  // Create AR/AP records if applicable
  const items = await db("voucher_items").where({ voucher_id: id });
  for (const item of items) {
    if (item.business_partner_id && item.debit_amount > 0) {
      const account = await db("chart_of_accounts").where({ id: item.account_id }).first();
      const recordType = account?.account_type === "asset" ? "AR" : "AP";
      await db("ar_ap_records").insert({
        company_id: companyId, record_type: recordType,
        business_partner_id: item.business_partner_id,
        voucher_item_id: item.id,
        source_type: voucher.source_type || "voucher",
        source_id: voucher.id,
        original_amount: item.debit_amount,
        due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: "open",
      });
    }
  }

  return voucher;
}

// ===== Auto-Voucher Templates =====
export async function generateAutoVouchers(
  companyId: string,
  event: string,
  sourceType: string,
  sourceId: string,
  amounts: any,
  userId: string
) {
  const templates: Record<string, any[]> = {
    purchase_receipt: [
      { accountCode: "1403", direction: "debit", description: "原材料", amount: amounts.materialAmount },
      { accountCode: "22210101", direction: "debit", description: "应交增值税-进项税额", amount: amounts.taxAmount },
      { accountCode: "2202", direction: "credit", description: "应付账款", amount: amounts.totalAmount, partnerId: amounts.supplierId },
    ],
    sales_delivery: [
      { accountCode: "1122", direction: "debit", description: "应收账款", amount: amounts.totalAmount, partnerId: amounts.customerId },
      { accountCode: "6001", direction: "credit", description: "主营业务收入", amount: amounts.materialAmount },
      { accountCode: "22210102", direction: "credit", description: "应交增值税-销项税额", amount: amounts.taxAmount },
    ],
    production_receipt: [
      { accountCode: "1405", direction: "debit", description: "库存商品", amount: amounts.finishedGoodsCost },
      { accountCode: "5001", direction: "credit", description: "生产成本", amount: amounts.finishedGoodsCost },
    ],
  };

  const template = templates[event];
  if (!template) return null;

  const items = [];
  for (const tpl of template) {
    const account = await db("chart_of_accounts")
      .where({ company_id: companyId, code: tpl.accountCode })
      .first();
    if (!account) continue;

    items.push({
      accountId: account.id,
      description: tpl.description,
      debitAmount: tpl.direction === "debit" ? tpl.amount : 0,
      creditAmount: tpl.direction === "credit" ? tpl.amount : 0,
      businessPartnerId: tpl.partnerId,
    });
  }

  if (items.length === 0) return null;

  return createVoucher(companyId, userId, {
    voucherDate: new Date().toISOString().slice(0, 10),
    voucherType: "transfer",
    sourceType,
    sourceId,
    remarks: `自动生成-${event}`,
    items,
  });
}

// ===== AR/AP Aging =====
export async function getAgingReport(companyId: string, recordType: "AR" | "AP") {
  const records = await db("ar_ap_records")
    .join("business_partners", "business_partners.id", "ar_ap_records.business_partner_id")
    .where("ar_ap_records.company_id", companyId)
    .where("ar_ap_records.record_type", recordType)
    .where("ar_ap_records.status", "!=", "paid")
    .select(
      "ar_ap_records.*",
      "business_partners.code as partner_code",
      "business_partners.name as partner_name"
    );

  const now = new Date();
  const result = { within30: 0, within60: 0, within90: 0, over90: 0, total: 0, details: [] as any[] };

  for (const r of records) {
    const balance = Number(r.original_amount) - Number(r.paid_amount);
    const dueDate = new Date(r.due_date);
    const overdueDays = Math.floor((now.getTime() - dueDate.getTime()) / (86400000));

    let bucket: string;
    if (overdueDays <= 0) bucket = "within30";
    else if (overdueDays <= 30) bucket = "within30";
    else if (overdueDays <= 60) bucket = "within60";
    else if (overdueDays <= 90) bucket = "within90";
    else bucket = "over90";

    (result as any)[bucket] += balance;
    result.total += balance;
    result.details.push({ ...r, balance, overdueDays });
  }

  return result;
}

// ===== Financial Reports =====

export async function getBalanceSheet(companyId: string, period: string) {
  const accounts = await db("chart_of_accounts")
    .where({ company_id: companyId, is_active: true })
    .whereIn("account_type", ["asset", "liability", "equity"])
    .orderBy("code", "asc");

  const report: any = { assets: [], liabilities: [], equity: [], totalAssets: 0, totalLiabilities: 0, totalEquity: 0 };

  for (const account of accounts) {
    const items = await db("voucher_items")
      .join("vouchers", "vouchers.id", "voucher_items.voucher_id")
      .where("voucher_items.account_id", account.id)
      .where("vouchers.company_id", companyId)
      .where("vouchers.fiscal_period", "<=", period)
      .where("vouchers.status", "posted")
      .select(db.raw("SUM(debit_amount) as total_debit, SUM(credit_amount) as total_credit"))
      .first();

    const totalDebit = Number(items?.total_debit || 0);
    const totalCredit = Number(items?.total_credit || 0);

    // Balance = Debit - Credit for assets/expenses; Credit - Debit for liabilities/equity/income
    let balance: number;
    if (account.account_type === "asset") {
      balance = totalDebit - totalCredit;
    } else {
      // liability / equity: normal balance is credit
      balance = totalCredit - totalDebit;
    }

    if (Math.abs(balance) < 0.01) continue;

    const entry = { code: account.code, name: account.name, balance: Number(balance.toFixed(2)) };

    if (account.account_type === "asset") {
      report.assets.push(entry);
      report.totalAssets += balance;
    } else if (account.account_type === "liability") {
      report.liabilities.push(entry);
      report.totalLiabilities += balance;
    } else if (account.account_type === "equity") {
      report.equity.push(entry);
      report.totalEquity += balance;
    }
  }

  report.totalAssets = Number(report.totalAssets.toFixed(2));
  report.totalLiabilities = Number(report.totalLiabilities.toFixed(2));
  report.totalEquity = Number(report.totalEquity.toFixed(2));

  return report;
}

export async function getIncomeStatement(companyId: string, period: string) {
  const accounts = await db("chart_of_accounts")
    .where({ company_id: companyId, is_active: true })
    .whereIn("account_type", ["income", "expense"])
    .orderBy("code", "asc");

  const report: any = { income: [], expenses: [], totalIncome: 0, totalExpenses: 0, netProfit: 0 };

  for (const account of accounts) {
    const items = await db("voucher_items")
      .join("vouchers", "vouchers.id", "voucher_items.voucher_id")
      .where("voucher_items.account_id", account.id)
      .where("vouchers.company_id", companyId)
      .where("vouchers.fiscal_period", period)
      .where("vouchers.status", "posted")
      .select(db.raw("SUM(debit_amount) as total_debit, SUM(credit_amount) as total_credit"))
      .first();

    const totalDebit = Number(items?.total_debit || 0);
    const totalCredit = Number(items?.total_credit || 0);

    // Income: credit balance = credit - debit; Expense: debit balance = debit - credit
    let balance: number;
    if (account.account_type === "income") {
      balance = totalCredit - totalDebit;
    } else {
      balance = totalDebit - totalCredit;
    }

    if (Math.abs(balance) < 0.01) continue;

    const entry = { code: account.code, name: account.name, amount: Number(balance.toFixed(2)) };

    if (account.account_type === "income") {
      report.income.push(entry);
      report.totalIncome += balance;
    } else {
      report.expenses.push(entry);
      report.totalExpenses += balance;
    }
  }

  report.totalIncome = Number(report.totalIncome.toFixed(2));
  report.totalExpenses = Number(report.totalExpenses.toFixed(2));
  report.netProfit = Number((report.totalIncome - report.totalExpenses).toFixed(2));
  return report;
}

// ===== Cash Flow Statement =====
export async function getCashFlowStatement(companyId: string, period: string) {
  // Find all cash accounts (库存现金 1001, 银行存款 1002)
  const cashAccounts = await db("chart_of_accounts")
    .where({ company_id: companyId, is_active: true })
    .whereIn("code", ["1001", "1002"])
    .select("id", "code", "name");

  const cashAccountIds = cashAccounts.map((a: any) => a.id);
  if (cashAccountIds.length === 0) {
    return {
      operating: [] as any[], investing: [] as any[], financing: [] as any[],
      totalOperating: 0, totalInvesting: 0, totalFinancing: 0,
      netCashFlow: 0, beginningCash: 0, endingCash: 0,
    };
  }

  // Cash movement: Get all posted voucher items for cash accounts in the period
  const cashEntries = await db("voucher_items")
    .join("vouchers", "vouchers.id", "voucher_items.voucher_id")
    .whereIn("voucher_items.account_id", cashAccountIds)
    .where("vouchers.company_id", companyId)
    .where("vouchers.fiscal_period", period)
    .where("vouchers.status", "posted")
    .select(
      "voucher_items.voucher_id",
      "voucher_items.debit_amount",
      "voucher_items.credit_amount",
      "vouchers.voucher_date",
      "vouchers.remarks"
    );

  // For each cash entry, find the counterpart account entries in the same voucher
  const classification: any = {
    operating: [] as any[],
    investing: [] as any[],
    financing: [] as any[],
  };

  for (const cashEntry of cashEntries) {
    const netCashMove = Number(cashEntry.debit_amount) - Number(cashEntry.credit_amount);

    // Get counterpart items (non-cash entries in the same voucher)
    const counterItems = await db("voucher_items")
      .join("chart_of_accounts", "chart_of_accounts.id", "voucher_items.account_id")
      .where("voucher_items.voucher_id", cashEntry.voucher_id)
      .whereNotIn("voucher_items.account_id", cashAccountIds)
      .select("chart_of_accounts.code", "chart_of_accounts.name", "chart_of_accounts.account_type",
        "voucher_items.debit_amount", "voucher_items.credit_amount", "voucher_items.description");

    for (const ci of counterItems) {
      const counterAmount = Number(ci.credit_amount) - Number(ci.debit_amount);
      if (Math.abs(counterAmount) < 0.01) continue;

      const category = classifyCashFlow(ci.code, ci.name, ci.account_type);
      const item = {
        description: ci.description || ci.name,
        accountName: ci.name,
        accountCode: ci.code,
        amount: Number(Math.abs(netCashMove).toFixed(2)),
        direction: netCashMove > 0 ? "inflow" : "outflow",
      };

      if (!classification[category]) classification[category] = [];
      classification[category].push(item);
    }
  }

  // Aggregate by category
  const aggregate = (items: any[]) => {
    const inflow = items.filter((i: any) => i.direction === "inflow").reduce((s: number, i: any) => s + i.amount, 0);
    const outflow = items.filter((i: any) => i.direction === "outflow").reduce((s: number, i: any) => s + i.amount, 0);
    return { inflow: Number(inflow.toFixed(2)), outflow: Number(outflow.toFixed(2)), items };
  };

  const operating = aggregate(classification.operating || []);
  const investing = aggregate(classification.investing || []);
  const financing = aggregate(classification.financing || []);

  const totalOperating = Number((operating.inflow - operating.outflow).toFixed(2));
  const totalInvesting = Number((investing.inflow - investing.outflow).toFixed(2));
  const totalFinancing = Number((financing.inflow - financing.outflow).toFixed(2));
  const netCashFlow = Number((totalOperating + totalInvesting + totalFinancing).toFixed(2));

  // Calculate beginning cash balance (accumulated before this period)
  const prevBalance = await db("voucher_items")
    .join("vouchers", "vouchers.id", "voucher_items.voucher_id")
    .whereIn("voucher_items.account_id", cashAccountIds)
    .where("vouchers.company_id", companyId)
    .where("vouchers.fiscal_period", "<", period)
    .where("vouchers.status", "posted")
    .select(db.raw("SUM(debit_amount) - SUM(credit_amount) as balance"))
    .first();

  const beginningCash = Number(prevBalance?.balance || 0);
  const endingCash = Number((beginningCash + netCashFlow).toFixed(2));

  return {
    operating,
    investing,
    financing,
    totalOperating,
    totalInvesting,
    totalFinancing,
    netCashFlow,
    beginningCash: Number(beginningCash.toFixed(2)),
    endingCash,
  };
}

/** Classify a transaction into operating/investing/financing based on account code and type */
function classifyCashFlow(code: string, _name: string, accountType: string): "operating" | "investing" | "financing" {
  // Investing activities: fixed assets, intangible assets, long-term investments
  if (code.startsWith("16")) return "investing";   // 固定资产 etc.

  // Financing activities: equity, long-term borrowings, bonds
  if (code.startsWith("4")) return "financing";     // 实收资本, 利润分配
  if (code === "2501" || code === "2502") return "financing"; // 长期借款, 应付债券

  // Operating activities: everything else (revenue, expenses, current assets/liabilities, payroll, taxes)
  return "operating";
}
