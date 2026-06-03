import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listPartners(companyId: string, pagination: PaginationParams, partnerType?: string) {
  const { page, pageSize, sortBy = "code", sortOrder = "asc", keyword } = pagination;

  let query = db("business_partners").where("company_id", companyId);
  if (partnerType) query = query.where("partner_type", partnerType);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("code", "LIKE", `%${keyword}%`).orWhere("name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createPartner(companyId: string, data: Record<string, unknown>) {
  const existing = await db("business_partners")
    .where({ company_id: companyId, code: data.code as string })
    .first();
  if (existing) throw new AppError(400, "业务伙伴编码已存在");

  const [partner] = await db("business_partners")
    .insert({
      company_id: companyId,
      partner_type: data.partnerType,
      code: data.code,
      name: data.name,
      short_name: data.shortName,
      tax_id: data.taxId,
      contact_person: data.contactPerson,
      phone: data.phone,
      email: data.email,
      address: data.address,
      country: data.country,
      bank_name: data.bankName,
      bank_account: data.bankAccount,
      currency: data.currency,
      payment_terms: data.paymentTerms,
      credit_limit: data.creditLimit,
    })
    .returning("*");
  return partner;
}

export async function getPartnerById(companyId: string, id: string) {
  const partner = await db("business_partners").where({ company_id: companyId, id }).first();
  if (!partner) throw new AppError(404, "业务伙伴不存在");
  return partner;
}

export async function updatePartner(companyId: string, id: string, data: Record<string, unknown>) {
  const partner = await db("business_partners").where({ company_id: companyId, id }).first();
  if (!partner) throw new AppError(404, "业务伙伴不存在");

  const updateData: Record<string, unknown> = {};
  if (data.partnerType) updateData.partner_type = data.partnerType;
  if (data.code) updateData.code = data.code;
  if (data.name) updateData.name = data.name;
  if (data.shortName !== undefined) updateData.short_name = data.shortName;
  if (data.taxId !== undefined) updateData.tax_id = data.taxId;
  if (data.contactPerson !== undefined) updateData.contact_person = data.contactPerson;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.country !== undefined) updateData.country = data.country;
  if (data.bankName !== undefined) updateData.bank_name = data.bankName;
  if (data.bankAccount !== undefined) updateData.bank_account = data.bankAccount;
  if (data.currency) updateData.currency = data.currency;
  if (data.paymentTerms !== undefined) updateData.payment_terms = data.paymentTerms;
  if (data.creditLimit !== undefined) updateData.credit_limit = data.creditLimit;

  const [updated] = await db("business_partners").where({ id }).update(updateData).returning("*");
  return updated;
}

export async function deletePartner(companyId: string, id: string) {
  const updated = await db("business_partners")
    .where({ company_id: companyId, id })
    .update({ is_active: false });
  if (!updated) throw new AppError(404, "业务伙伴不存在");
}
