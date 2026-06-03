import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listCompanies(pagination: PaginationParams) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc" } = pagination;

  const query = db("companies");
  const countResult = await query.clone().count();
  const countRow = countResult[0] as Record<string, unknown>;
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createCompany(data: Record<string, unknown>) {
  const [company] = await db("companies").insert(data).returning("*");
  return company;
}

export async function getCompanyById(id: string) {
  const company = await db("companies").where({ id }).first();
  if (!company) throw new AppError(404, "公司不存在");
  return company;
}

export async function updateCompany(id: string, data: Record<string, unknown>) {
  const [company] = await db("companies").where({ id }).update(data).returning("*");
  if (!company) throw new AppError(404, "公司不存在");
  return company;
}

export async function deleteCompany(id: string) {
  const updated = await db("companies").where({ id }).update({ is_active: false });
  if (!updated) throw new AppError(404, "公司不存在");
}
