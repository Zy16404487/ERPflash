import db from "../../config/database";
import { config } from "../../config";
import axios, { AxiosInstance } from "axios";

let accessToken: string | null = null;
let tokenExpiry = 0;

async function getClient(): Promise<AxiosInstance> {
  if (!accessToken || Date.now() > tokenExpiry) {
    const { data } = await axios.post(`${config.kingdee.apiBase}/oauth/token`, {
      app_key: config.kingdee.appKey,
      app_secret: config.kingdee.appSecret,
      grant_type: "client_credentials",
    });
    accessToken = data.access_token;
    tokenExpiry = Date.now() + (data.expires_in || 3600) * 1000;
  }
  return axios.create({
    baseURL: config.kingdee.apiBase,
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 30000,
  });
}

async function logSync(companyId: string, syncType: string, sourceId: string, syncAction: string, targetId?: string | null, requestPayload?: any, responsePayload?: any, status = "success", errorMessage?: string) {
  await db("kingdee_sync_logs").insert({
    company_id: companyId, sync_type: syncType, source_id: sourceId,
    sync_action: syncAction, target_id: targetId,
    request_payload: requestPayload ? JSON.stringify(requestPayload) : null,
    response_payload: responsePayload ? JSON.stringify(responsePayload) : null,
    status, error_message: errorMessage,
    synced_at: db.fn.now(),
  });
}

async function retryWithBackoff(fn: () => Promise<any>, maxRetries = 3) {
  for (let i = 0; i <= maxRetries; i++) {
    try { return await fn(); } catch (err: any) {
      if (i === maxRetries) throw err;
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
    }
  }
}

export async function syncAccounts(companyId: string) {
  const client = await getClient();
  const result = await retryWithBackoff(() => client.get("/accounts"));
  const accounts = result.data.data || result.data;
  let count = 0;
  for (const acct of accounts) {
    const existing = await db("chart_of_accounts").where({ company_id: companyId, code: acct.code }).first();
    if (existing) {
      await db("chart_of_accounts").where({ id: existing.id }).update({
        name: acct.name, parent_id: null, account_type: acct.account_type || "asset",
        direction: acct.direction || "debit", is_detail: acct.is_detail !== false,
      });
      await logSync(companyId, "account", existing.id, "update", acct.id, acct, null);
    } else {
      const [inserted] = await db("chart_of_accounts").insert({
        company_id: companyId, code: acct.code, name: acct.name,
        account_type: acct.account_type || "asset", direction: acct.direction || "debit",
        is_detail: acct.is_detail !== false,
      }).returning("id");
      await logSync(companyId, "account", inserted.id, "create", acct.id, acct, null);
      count++;
    }
  }
  return { synced: count, total: accounts.length };
}

export async function syncVouchers(companyId: string, startDate: string, endDate: string) {
  const client = await getClient();
  const result = await retryWithBackoff(() => client.get("/vouchers", { params: { start_date: startDate, end_date: endDate } }));
  const vouchers = result.data.data || result.data;
  let count = 0;
  for (const v of vouchers) {
    const exists = await db("vouchers").where({ company_id: companyId, voucher_no: v.voucher_no }).first();
    if (exists) continue;
    const [inserted] = await db("vouchers").insert({
      company_id: companyId, voucher_no: v.voucher_no, voucher_date: v.voucher_date,
      voucher_type: v.voucher_type || "transfer", status: "draft",
      total_debit: v.total_debit || 0, total_credit: v.total_credit || 0,
      remarks: v.description,
    }).returning("id");
    if (v.items && Array.isArray(v.items)) {
      for (const item of v.items) {
        await db("voucher_items").insert({
          voucher_id: inserted.id, account_id: null,
          description: item.description, debit_amount: item.debit_amount || 0,
          credit_amount: item.credit_amount || 0, currency: item.currency || "CNY", exchange_rate: item.exchange_rate || 1,
        });
      }
    }
    await logSync(companyId, "voucher", inserted.id, "create", v.voucher_no, v, null);
    count++;
  }
  return { synced: count, total: vouchers.length };
}

export async function syncPartners(companyId: string) {
  const client = await getClient();
  const result = await retryWithBackoff(() => client.get("/partners"));
  const partners = result.data.data || result.data;
  let count = 0;
  for (const p of partners) {
    const exists = await db("business_partners").where({ company_id: companyId, code: p.code }).first();
    if (exists) {
      await db("business_partners").where({ id: exists.id }).update({
        name: p.name, partner_type: p.partner_type || "both",
        tax_id: p.tax_id, contact_person: p.contact_person, phone: p.phone,
        email: p.email, address: p.address, currency: p.currency || "CNY",
      });
      await logSync(companyId, "partner", exists.id, "update", p.code, p, null);
    } else {
      const [inserted] = await db("business_partners").insert({
        company_id: companyId, code: p.code, name: p.name,
        partner_type: p.partner_type || "both", tax_id: p.tax_id,
        contact_person: p.contact_person, phone: p.phone, email: p.email, address: p.address,
        currency: p.currency || "CNY", payment_terms: p.payment_terms,
        credit_limit: p.credit_limit || 0,
      }).returning("id");
      await logSync(companyId, "partner", inserted.id, "create", p.code, p, null);
      count++;
    }
  }
  return { synced: count, total: partners.length };
}

export async function syncArAp(companyId: string, startDate: string, endDate: string) {
  const client = await getClient();
  const [arResult, apResult] = await Promise.all([
    retryWithBackoff(() => client.get("/receivables", { params: { start_date: startDate, end_date: endDate } })),
    retryWithBackoff(() => client.get("/payables", { params: { start_date: startDate, end_date: endDate } })),
  ]);
  let count = 0;
  for (const item of [...(arResult.data.data || []), ...(apResult.data.data || [])]) {
    const exists = await db("ar_ap_records").where({ company_id: companyId, external_ref: item.id?.toString() }).first();
    if (exists) continue;
    await db("ar_ap_records").insert({
      company_id: companyId, record_type: item.record_type || "AR",
      business_partner_id: null, amount: item.amount,
      currency: item.currency || "CNY", doc_date: item.doc_date,
      due_date: item.due_date, status: "open", external_ref: item.id?.toString(),
    });
    await logSync(companyId, "ar_ap", item.id, "create", null, item, null);
    count++;
  }
  return { synced: count };
}

export async function getSyncLogs(companyId: string, limit = 50) {
  return db("kingdee_sync_logs").where("company_id", companyId).orderBy("created_at", "desc").limit(limit);
}
