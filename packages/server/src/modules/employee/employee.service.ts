import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listEmployees(companyId: string, pagination: PaginationParams) {
  const { page, pageSize, sortBy = "code", sortOrder = "asc", keyword } = pagination;

  let query = db("employees").where("company_id", companyId);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("code", "LIKE", `%${keyword}%`).orWhere("name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0] as Record<string, unknown>;
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query.orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);
  return { data: rows, meta: { page, pageSize, total } };
}

export async function createEmployee(companyId: string, data: Record<string, unknown>) {
  const existing = await db("employees").where({ company_id: companyId, code: data.code as string }).first();
  if (existing) throw new AppError(400, "员工编码已存在");

  const [emp] = await db("employees")
    .insert({
      company_id: companyId,
      code: data.code,
      name: data.name,
      department: data.department,
      position: data.position,
      phone: data.phone,
      email: data.email,
      hire_date: data.hireDate,
      user_id: data.userId,
    })
    .returning("*");
  return emp;
}

export async function getEmployeeById(companyId: string, id: string) {
  const emp = await db("employees").where({ company_id: companyId, id }).first();
  if (!emp) throw new AppError(404, "员工不存在");
  return emp;
}

export async function updateEmployee(companyId: string, id: string, data: Record<string, unknown>) {
  const emp = await db("employees").where({ company_id: companyId, id }).first();
  if (!emp) throw new AppError(404, "员工不存在");

  const updateData: Record<string, unknown> = {};
  if (data.code) updateData.code = data.code;
  if (data.name) updateData.name = data.name;
  if (data.department !== undefined) updateData.department = data.department;
  if (data.position !== undefined) updateData.position = data.position;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.hireDate) updateData.hire_date = data.hireDate;
  if (data.userId !== undefined) updateData.user_id = data.userId;

  const [updated] = await db("employees").where({ id }).update(updateData).returning("*");
  return updated;
}

export async function deleteEmployee(companyId: string, id: string) {
  const updated = await db("employees").where({ company_id: companyId, id }).update({ is_active: false });
  if (!updated) throw new AppError(404, "员工不存在");
}
