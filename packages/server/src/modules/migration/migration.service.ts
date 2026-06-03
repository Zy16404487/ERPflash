import db from "../../config/database";
import { v4 as uuid } from "uuid";

const validModules = ["materials", "business_partners", "chart_of_accounts", "inventory_opening", "ar_ap_opening"];

export async function createBatch(companyId: string, userId: string, module: string) {
  if (!validModules.includes(module)) throw new Error(`无效模块: ${module}`);
  const batchNo = `MIG-${Date.now()}`;
  const [batch] = await db("migration_batches").insert({
    company_id: companyId, batch_no: batchNo, module, status: "pending", created_by: userId,
  }).returning("*");
  return batch;
}

export async function importRecords(companyId: string, batchId: string, records: any[]) {
  const batch = await db("migration_batches").where({ id: batchId, company_id: companyId }).first();
  if (!batch) throw new Error("批次不存在");
  if (batch.status !== "pending" && batch.status !== "processing") {
    throw new Error(`批次状态为 ${batch.status}，不能导入`);
  }

  await db("migration_batches").where({ id: batchId }).update({ status: "processing", started_at: db.fn.now() });

  let imported = 0;
  let failed = 0;

  for (const record of records) {
    try {
      const validation = validateRecord(batch.module, record);
      if (!validation.valid) {
        await db("migration_error_logs").insert({
          batch_id: batchId, source_record_id: record.id || record.code,
          error_message: validation.error, severity: "error",
        });
        failed++;
        continue;
      }

      const mapped = mapRecord(batch.module, companyId, record);
      const [target] = await db(getStagingTable(batch.module)).insert(mapped).returning("id");

      await db("migration_records").insert({
        batch_id: batchId, module: batch.module,
        source_id: String(record.id || record.code), target_id: target.id,
        status: "staged",
      });
      imported++;
    } catch (err: any) {
      await db("migration_error_logs").insert({
        batch_id: batchId, source_record_id: record.id || record.code,
        error_message: err.message, severity: "error",
      });
      failed++;
    }
  }

  await db("migration_batches").where({ id: batchId }).update({
    total_records: records.length,
    processed_records: imported,
    failed_records: failed,
    status: failed > 0 ? "partial" : "staged",
  });

  return { imported, failed, total: records.length };
}

export async function applyBatch(companyId: string, batchId: string) {
  const batch = await db("migration_batches").where({ id: batchId, company_id: companyId }).first();
  if (!batch) throw new Error("批次不存在");

  const records = await db("migration_records").where({ batch_id: batchId, status: "staged" });
  let applied = 0;
  let failed = 0;

  for (const rec of records) {
    try {
      const staging = await db(getStagingTable(batch.module)).where({ id: rec.target_id }).first();
      if (!staging) continue;

      const data = { ...staging };
      delete data.id; delete data.created_at; delete data.updated_at;
      delete data.migration_batch_id;

      const [newRecord] = await db(getTargetTable(batch.module)).insert(data).returning("id");

      await db("migration_records").where({ id: rec.id }).update({
        target_id: newRecord.id, status: "migrated",
      });
      applied++;
    } catch (err: any) {
      await db("migration_error_logs").insert({
        batch_id: batchId, source_record_id: rec.source_id,
        error_message: err.message, severity: "error",
      });
      failed++;
    }
  }

  await db("migration_batches").where({ id: batchId }).update({
    status: "completed", completed_at: db.fn.now(),
    processed_records: applied, failed_records: failed,
  });

  return { applied, failed };
}

export async function listBatches(companyId: string) {
  return db("migration_batches").where("company_id", companyId).orderBy("created_at", "desc");
}

export async function getBatchErrors(companyId: string, batchId: string) {
  return db("migration_error_logs").where("batch_id", batchId).orderBy("created_at", "desc");
}

function validateRecord(module: string, record: any): { valid: boolean; error?: string } {
  if (module === "materials") {
    if (!record.code) return { valid: false, error: "物料编码不能为空" };
    if (!record.name) return { valid: false, error: "物料名称不能为空" };
  }
  if (module === "business_partners") {
    if (!record.code) return { valid: false, error: "伙伴编码不能为空" };
    if (!record.name) return { valid: false, error: "伙伴名称不能为空" };
  }
  if (module === "chart_of_accounts") {
    if (!record.code) return { valid: false, error: "科目编码不能为空" };
    if (!record.name) return { valid: false, error: "科目名称不能为空" };
  }
  if (module === "inventory_opening") {
    if (!record.material_code) return { valid: false, error: "物料编码不能为空" };
    if (record.quantity === undefined) return { valid: false, error: "期初数量不能为空" };
  }
  if (module === "ar_ap_opening") {
    if (record.amount === undefined) return { valid: false, error: "金额不能为空" };
  }
  return { valid: true };
}

function mapRecord(module: string, companyId: string, record: any): any {
  const base = { ...record, company_id: companyId, migration_batch_id: record._batchId };
  delete base.id;
  return base;
}

function getStagingTable(module: string): string {
  const map: Record<string, string> = {
    materials: "materials_staging",
    business_partners: "business_partners_staging",
    chart_of_accounts: "chart_of_accounts_staging",
    inventory_opening: "inventory_opening_staging",
    ar_ap_opening: "ar_ap_opening_staging",
  };
  return map[module];
}

function getTargetTable(module: string): string {
  const map: Record<string, string> = {
    materials: "materials",
    business_partners: "business_partners",
    chart_of_accounts: "chart_of_accounts",
    inventory_opening: "inventory_opening",
    ar_ap_opening: "ar_ap_opening",
  };
  return map[module];
}
