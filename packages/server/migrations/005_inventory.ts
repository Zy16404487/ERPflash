import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // Inventory transactions (single source of truth for all stock movement)
  await knex.schema.createTable("inventory_transactions", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("transaction_type", 30).notNullable();
    t.string("reference_type", 50).notNullable();
    t.text("reference_id").notNullable();
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.string("lot_no", 50).notNullable();
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_cost", 18, 6).notNullable();
    t.timestamp("transaction_date", { useTz: true }).notNullable();
    t.timestamps(true, true);
    t.index(["company_id", "material_id", "warehouse_id"]);
    t.index(["company_id", "reference_type", "reference_id"]);
  });

  // Inventory balances (current stock snapshot)
  await knex.schema.createTable("inventory_balances", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.string("lot_no", 50).notNullable();
    t.decimal("quantity", 18, 4).notNullable().defaultTo(0);
    t.decimal("total_cost", 18, 2).defaultTo(0);
    t.timestamp("last_transaction_date", { useTz: true });
    t.unique(["company_id", "material_id", "warehouse_id", "lot_no"]);
  });

  // FIFO cost lots
  await knex.schema.createTable("inventory_cost_lots", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.string("lot_no", 50).notNullable();
    t.decimal("initial_qty", 18, 4).notNullable();
    t.decimal("consumed_qty", 18, 4).defaultTo(0);
    t.decimal("unit_cost", 18, 6).notNullable();
    t.string("receipt_type", 30).notNullable();
    t.text("receipt_id").notNullable();
    t.timestamp("receipt_date", { useTz: true }).notNullable();
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.index(["company_id", "material_id", "warehouse_id", "is_active", "receipt_date"]);
  });

  // Stock transfers
  await knex.schema.createTable("stock_transfers", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("transfer_no", 30).notNullable();
    t.text("from_warehouse_id").notNullable().references("id").inTable("warehouses");
    t.text("to_warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("transfer_date").notNullable();
    t.string("status", 20).defaultTo("draft");
    t.text("remarks");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "transfer_no"]);
  });

  await knex.schema.createTable("stock_transfer_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("transfer_id").notNullable().references("id").inTable("stock_transfers").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.string("lot_no", 50).notNullable();
  });

  // Stock counts
  await knex.schema.createTable("stock_counts", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("count_no", 30).notNullable();
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("count_date").notNullable();
    t.string("status", 20).defaultTo("draft");
    t.text("created_by").references("id").inTable("users");
    t.text("audited_by").references("id").inTable("users");
    t.text("remarks");
    t.timestamps(true, true);
    t.unique(["company_id", "count_no"]);
  });

  await knex.schema.createTable("stock_count_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("count_id").notNullable().references("id").inTable("stock_counts").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.string("lot_no", 50).notNullable();
    t.decimal("book_quantity", 18, 4).notNullable();
    t.decimal("actual_quantity", 18, 4).notNullable();
    t.decimal("unit_cost", 18, 6);
    t.string("reason", 500);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("stock_count_items");
  await knex.schema.dropTableIfExists("stock_counts");
  await knex.schema.dropTableIfExists("stock_transfer_items");
  await knex.schema.dropTableIfExists("stock_transfers");
  await knex.schema.dropTableIfExists("inventory_cost_lots");
  await knex.schema.dropTableIfExists("inventory_balances");
  await knex.schema.dropTableIfExists("inventory_transactions");
}
