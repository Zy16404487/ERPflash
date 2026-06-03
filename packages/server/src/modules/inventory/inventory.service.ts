import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";

interface LotConsumption {
  costLotId: string;
  lotNo: string;
  consumedQty: number;
  unitCost: number;
  cost: number;
}

interface FifoResult {
  totalCost: number;
  weightedUnitCost: number;
  lots: LotConsumption[];
}

export async function consumeFifo(
  companyId: string,
  materialId: string,
  warehouseId: string,
  quantity: number,
  transactionDate: Date
): Promise<FifoResult> {
  return db.transaction(async (trx) => {
    // Lock active cost lots for this material/warehouse
    const lots = await trx("inventory_cost_lots")
      .where({
        company_id: companyId,
        material_id: materialId,
        warehouse_id: warehouseId,
        is_active: true,
      })
      .where("remaining_qty", ">", 0)
      .orderBy("receipt_date", "asc")
      .forUpdate();

    const consumedLots: LotConsumption[] = [];
    let remaining = quantity;
    let totalCost = 0;

    for (const lot of lots) {
      if (remaining <= 0) break;

      const remainingQty = Number(lot.initial_qty) - Number(lot.consumed_qty);
      const consume = Math.min(remainingQty, remaining);

      const newConsumed = Number(lot.consumed_qty) + consume;
      const isActive = Number(lot.initial_qty) - newConsumed > 0.0001;

      await trx("inventory_cost_lots")
        .where({ id: lot.id })
        .update({
          consumed_qty: newConsumed,
          is_active: isActive,
          updated_at: db.fn.now(),
        });

      const lotCost = consume * Number(lot.unit_cost);
      consumedLots.push({
        costLotId: lot.id,
        lotNo: lot.lot_no,
        consumedQty: consume,
        unitCost: Number(lot.unit_cost),
        cost: lotCost,
      });

      totalCost += lotCost;
      remaining -= consume;
    }

    if (remaining > 0.0001) {
      throw new AppError(400, `库存不足，缺少 ${remaining.toFixed(2)} 个单位`);
    }

    const weightedUnitCost = quantity > 0 ? totalCost / quantity : 0;

    return { totalCost, weightedUnitCost, lots: consumedLots };
  });
}

export async function createCostLot(
  companyId: string,
  materialId: string,
  warehouseId: string,
  lotNo: string,
  quantity: number,
  unitCost: number,
  receiptType: string,
  receiptId: string,
  receiptDate: Date
) {
  const [lot] = await db("inventory_cost_lots")
    .insert({
      company_id: companyId,
      material_id: materialId,
      warehouse_id: warehouseId,
      lot_no: lotNo,
      initial_qty: quantity,
      consumed_qty: 0,
      unit_cost: unitCost,
      receipt_type: receiptType,
      receipt_id: receiptId,
      receipt_date: receiptDate,
      is_active: quantity > 0,
    })
    .returning("*");
  return lot;
}

export async function createInventoryTransaction(
  companyId: string,
  transactionType: string,
  referenceType: string,
  referenceId: string,
  materialId: string,
  warehouseId: string,
  lotNo: string,
  quantity: number,
  unitCost: number,
  transactionDate: Date
) {
  await db("inventory_transactions").insert({
    company_id: companyId,
    transaction_type: transactionType,
    reference_type: referenceType,
    reference_id: referenceId,
    material_id: materialId,
    warehouse_id: warehouseId,
    lot_no: lotNo,
    quantity,
    unit_cost: unitCost,
    transaction_date: transactionDate,
  });
}

export async function updateBalance(
  companyId: string,
  materialId: string,
  warehouseId: string,
  lotNo: string,
  quantityDelta: number,
  costDelta: number
) {
  const existing = await db("inventory_balances")
    .where({ company_id: companyId, material_id: materialId, warehouse_id: warehouseId, lot_no: lotNo })
    .first();

  if (existing) {
    const newQty = Number(existing.quantity) + quantityDelta;
    const newCost = Number(existing.total_cost) + costDelta;
    await db("inventory_balances")
      .where({ id: existing.id })
      .update({
        quantity: newQty,
        total_cost: newCost,
        last_transaction_date: db.fn.now(),
      });
  } else if (quantityDelta > 0) {
    await db("inventory_balances").insert({
      company_id: companyId,
      material_id: materialId,
      warehouse_id: warehouseId,
      lot_no: lotNo,
      quantity: quantityDelta,
      total_cost: costDelta,
      last_transaction_date: db.fn.now(),
    });
  }
}

export async function getBalances(
  companyId: string,
  filters: { materialId?: string; warehouseId?: string; keyword?: string },
  pagination: { page: number; pageSize: number }
) {
  let query = db("inventory_balances")
    .join("materials", "materials.id", "inventory_balances.material_id")
    .join("warehouses", "warehouses.id", "inventory_balances.warehouse_id")
    .where("inventory_balances.company_id", companyId)
    .where("inventory_balances.quantity", "!=", 0);

  if (filters.materialId) query = query.where("inventory_balances.material_id", filters.materialId);
  if (filters.warehouseId) query = query.where("inventory_balances.warehouse_id", filters.warehouseId);
  if (filters.keyword) {
    query = query.where(function (this: any) {
      this.where("materials.code", "LIKE", `%${filters.keyword}%`)
        .orWhere("materials.name", "LIKE", `%${filters.keyword}%`);
    });
  }

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select(
      "inventory_balances.*",
      "materials.code as material_code",
      "materials.name as material_name",
      "materials.unit",
      "warehouses.name as warehouse_name"
    )
    .orderBy("materials.code", "asc")
    .limit(pagination.pageSize)
    .offset((pagination.page - 1) * pagination.pageSize);

  return { data: rows, meta: { page: pagination.page, pageSize: pagination.pageSize, total } };
}

export async function getAlerts(companyId: string) {
  const alerts = await db("inventory_balances")
    .join("materials", "materials.id", "inventory_balances.material_id")
    .join("warehouses", "warehouses.id", "inventory_balances.warehouse_id")
    .where("inventory_balances.company_id", companyId)
    .whereRaw("inventory_balances.quantity <= materials.safety_stock")
    .select(
      "materials.code",
      "materials.name",
      "materials.safety_stock",
      "warehouses.name as warehouse_name"
    )
    .groupBy("materials.id", "materials.code", "materials.name", "materials.safety_stock", "warehouses.name");

  return alerts;
}
