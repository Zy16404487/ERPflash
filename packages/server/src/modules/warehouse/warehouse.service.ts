import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listWarehouses(companyId: string, pagination: PaginationParams) {
  const { page, pageSize, sortBy = "code", sortOrder = "asc", keyword } = pagination;

  let query = db("warehouses").where("company_id", companyId);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("code", "LIKE", `%${keyword}%`).orWhere("name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query.orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);
  return { data: rows, meta: { page, pageSize, total } };
}

export async function createWarehouse(companyId: string, data: Record<string, unknown>) {
  const existing = await db("warehouses").where({ company_id: companyId, code: data.code as string }).first();
  if (existing) throw new AppError(400, "仓库编码已存在");

  const [wh] = await db("warehouses")
    .insert({
      company_id: companyId,
      code: data.code,
      name: data.name,
      warehouse_type: data.warehouseType,
      location: data.location,
      manager_id: data.managerId,
    })
    .returning("*");
  return wh;
}

export async function getWarehouseById(companyId: string, id: string) {
  const wh = await db("warehouses").where({ company_id: companyId, id }).first();
  if (!wh) throw new AppError(404, "仓库不存在");
  return wh;
}

export async function updateWarehouse(companyId: string, id: string, data: Record<string, unknown>) {
  const wh = await db("warehouses").where({ company_id: companyId, id }).first();
  if (!wh) throw new AppError(404, "仓库不存在");

  const updateData: Record<string, unknown> = {};
  if (data.code) updateData.code = data.code;
  if (data.name) updateData.name = data.name;
  if (data.warehouseType) updateData.warehouse_type = data.warehouseType;
  if (data.location !== undefined) updateData.location = data.location;
  if (data.managerId !== undefined) updateData.manager_id = data.managerId;

  const [updated] = await db("warehouses").where({ id }).update(updateData).returning("*");
  return updated;
}

export async function deleteWarehouse(companyId: string, id: string) {
  const updated = await db("warehouses").where({ company_id: companyId, id }).update({ is_active: false });
  if (!updated) throw new AppError(404, "仓库不存在");
}
