import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // ===== Materials (SKU定义) =====
  await knex.schema.alterTable("materials", (t) => {
    t.decimal("substrate_thickness", 10, 3);  // 基板厚度(mm)
    t.decimal("substrate_width", 10, 3);       // 基板宽度(mm)
    t.string("variety", 50);                    // 品种
  });

  // ===== Production Orders =====
  await knex.schema.alterTable("production_orders", (t) => {
    t.string("processing_spec", 200);           // 加工规格
  });

  // ===== Production Receipts (每卷入库明细) =====
  await knex.schema.alterTable("production_receipts", (t) => {
    t.string("roll_no", 50);                    // 卷号
    t.decimal("std_weight", 18, 4);             // 标重(kg)
    t.decimal("actual_weight", 18, 4);          // 称重(kg)
    t.decimal("meter_length", 18, 4);           // 米数(m)
    t.string("rack_no", 50);                    // 架子号
    t.decimal("tail_material", 18, 4);          // 尾料(kg)
  });
}

export async function down(knex: Knex): Promise<void> {
  // SQLite doesn't support DROP COLUMN natively
}
