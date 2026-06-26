import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listMaterials(
  companyId: string,
  pagination: PaginationParams,
  filter: { categoryId?: string; procurementType?: string }
) {
  const { page, pageSize, sortBy = "code", sortOrder = "asc", keyword } = pagination;

  let query = db("materials").where("materials.company_id", companyId);
  if (filter.categoryId) query = query.where("category_id", filter.categoryId);
  if (filter.procurementType) query = query.where("procurement_type", filter.procurementType);
  if (keyword) {
    query = query.where(function (this: any) {
      this.where("code", "LIKE", `%${keyword}%`)
        .orWhere("name", "LIKE", `%${keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0] as Record<string, unknown>;
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .leftJoin("material_categories", "material_categories.id", "materials.category_id")
    .select(
      "materials.*",
      "material_categories.name as category_name"
    )
    .orderBy(sortBy, sortOrder)
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createMaterial(companyId: string, data: Record<string, unknown>) {
  const existing = await db("materials")
    .where({ company_id: companyId, code: data.code as string })
    .first();
  if (existing) throw new AppError(400, "物料编码已存在");

  const [material] = await db("materials")
    .insert({
      company_id: companyId,
      category_id: data.categoryId,
      code: data.code,
      name: data.name,
      specification: data.specification,
      model: data.model,
      unit: data.unit,
      barcode: data.barcode,
      procurement_type: data.procurementType,
      min_stock: data.minStock,
      max_stock: data.maxStock,
      safety_stock: data.safetyStock,
      default_warehouse_id: data.defaultWarehouseId,
      tax_rate: data.taxRate,
      substrate_thickness: data.substrateThickness,
      substrate_width: data.substrateWidth,
      variety: data.variety,
    })
    .returning("*");
  return material;
}

export async function getMaterialById(companyId: string, id: string) {
  const material = await db("materials")
    .leftJoin("material_categories", "material_categories.id", "materials.category_id")
    .where("materials.company_id", companyId)
    .where("materials.id", id)
    .select("materials.*", "material_categories.name as category_name")
    .first();
  if (!material) throw new AppError(404, "物料不存在");
  return material;
}

export async function updateMaterial(companyId: string, id: string, data: Record<string, unknown>) {
  const material = await db("materials")
    .where({ company_id: companyId, id })
    .first();
  if (!material) throw new AppError(404, "物料不存在");

  const updateData: Record<string, unknown> = {};
  if (data.categoryId !== undefined) updateData.category_id = data.categoryId;
  if (data.code) updateData.code = data.code;
  if (data.name) updateData.name = data.name;
  if (data.specification !== undefined) updateData.specification = data.specification;
  if (data.model !== undefined) updateData.model = data.model;
  if (data.unit) updateData.unit = data.unit;
  if (data.barcode !== undefined) updateData.barcode = data.barcode;
  if (data.procurementType) updateData.procurement_type = data.procurementType;
  if (data.minStock !== undefined) updateData.min_stock = data.minStock;
  if (data.maxStock !== undefined) updateData.max_stock = data.maxStock;
  if (data.safetyStock !== undefined) updateData.safety_stock = data.safetyStock;
  if (data.defaultWarehouseId !== undefined) updateData.default_warehouse_id = data.defaultWarehouseId;
  if (data.taxRate !== undefined) updateData.tax_rate = data.taxRate;
  if (data.substrateThickness !== undefined) updateData.substrate_thickness = data.substrateThickness;
  if (data.substrateWidth !== undefined) updateData.substrate_width = data.substrateWidth;
  if (data.variety !== undefined) updateData.variety = data.variety;

  const [updated] = await db("materials").where({ id }).update(updateData).returning("*");
  return updated;
}

export async function deleteMaterial(companyId: string, id: string) {
  const updated = await db("materials")
    .where({ company_id: companyId, id })
    .update({ is_active: false });
  if (!updated) throw new AppError(404, "物料不存在");
}

// ===== Stock Management =====

export async function getMaterialStock(companyId: string, materialId: string) {
  const material = await db("materials")
    .where({ company_id: companyId, id: materialId })
    .first();
  if (!material) throw new AppError(404, "物料不存在");

  const balances = await db("inventory_balances")
    .join("warehouses", "warehouses.id", "inventory_balances.warehouse_id")
    .where("inventory_balances.company_id", companyId)
    .where("inventory_balances.material_id", materialId)
    .select(
      "inventory_balances.id",
      "inventory_balances.warehouse_id",
      "inventory_balances.lot_no",
      "inventory_balances.quantity",
      "inventory_balances.total_cost",
      "warehouses.name as warehouse_name",
      "warehouses.code as warehouse_code"
    );

  const totalQty = balances.reduce((sum: number, b: any) => sum + Number(b.quantity), 0);

  const warehouses = await db("warehouses")
    .where({ company_id: companyId, is_active: true })
    .select("id", "code", "name");

  return {
    materialId,
    totalQuantity: Number(totalQty.toFixed(3)),
    balances,
    availableWarehouses: warehouses,
  };
}

export async function setMaterialStock(
  companyId: string,
  materialId: string,
  userId: string,
  data: { warehouseId: string; quantity: number; unitCost?: number; lotNo?: string }
) {
  const material = await db("materials")
    .where({ company_id: companyId, id: materialId })
    .first();
  if (!material) throw new AppError(404, "物料不存在");

  const warehouse = await db("warehouses")
    .where({ company_id: companyId, id: data.warehouseId, is_active: true })
    .first();
  if (!warehouse) throw new AppError(400, "仓库不存在");

  if (data.quantity < 0) throw new AppError(400, "库存数量不能为负");

  const unitCost = data.unitCost ?? 0;
  const lotNo = data.lotNo || "INITIAL";

  const existing = await db("inventory_balances")
    .where({ company_id: companyId, material_id: materialId, warehouse_id: data.warehouseId, lot_no: lotNo })
    .first();

  const oldQty = existing ? Number(existing.quantity) : 0;
  const delta = data.quantity - oldQty;

  await db.transaction(async (trx) => {
    if (existing) {
      await trx("inventory_balances")
        .where({ id: existing.id })
        .update({
          quantity: data.quantity,
          total_cost: data.quantity * unitCost,
          last_transaction_date: db.fn.now(),
        });
    } else {
      await trx("inventory_balances").insert({
        company_id: companyId,
        material_id: materialId,
        warehouse_id: data.warehouseId,
        lot_no: lotNo,
        quantity: data.quantity,
        total_cost: data.quantity * unitCost,
        last_transaction_date: db.fn.now(),
      });
    }

    // Record transaction
    if (Math.abs(delta) > 0.001) {
      await trx("inventory_transactions").insert({
        company_id: companyId,
        transaction_type: delta > 0 ? "initial_in" : "adjustment_out",
        reference_type: "manual_adjust",
        reference_id: materialId,
        material_id: materialId,
        warehouse_id: data.warehouseId,
        lot_no: lotNo,
        quantity: Math.abs(delta),
        unit_cost: unitCost,
        transaction_date: db.fn.now(),
      });
    }
  });

  return getMaterialStock(companyId, materialId);
}
