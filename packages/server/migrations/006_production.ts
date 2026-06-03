import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // Production orders
  await knex.schema.createTable("production_orders", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("order_no", 30).notNullable();
    t.text("so_id").references("id").inTable("sales_orders");
    t.text("so_item_id").references("id").inTable("sales_order_items");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("bom_id").notNullable().references("id").inTable("boms");
    t.text("route_id").references("id").inTable("process_routes");
    t.decimal("quantity", 18, 4).notNullable();
    t.date("planned_start").notNullable();
    t.date("planned_end").notNullable();
    t.date("actual_start");
    t.date("actual_end");
    t.string("status", 20).defaultTo("draft");
    t.string("approval_status", 20).defaultTo("pending");
    t.text("remarks");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "order_no"]);
  });

  // Production order steps (instance of route steps)
  await knex.schema.createTable("production_order_steps", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("production_order_id").notNullable().references("id").inTable("production_orders").onDelete("CASCADE");
    t.text("route_step_id").notNullable().references("id").inTable("process_route_steps");
    t.decimal("planned_qty", 18, 4).notNullable();
    t.decimal("completed_qty", 18, 4).defaultTo(0);
    t.decimal("defective_qty", 18, 4).defaultTo(0);
    t.string("status", 20).defaultTo("pending");
    t.text("assigned_to").references("id").inTable("employees");
    t.decimal("actual_hours", 8, 2);
    t.decimal("piece_wage_amount", 18, 2).defaultTo(0);
    t.timestamp("start_time", { useTz: true });
    t.timestamp("end_time", { useTz: true });
  });

  // Production issues (raw materials to production)
  await knex.schema.createTable("production_issues", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("issue_no", 30).notNullable();
    t.text("production_order_id").notNullable().references("id").inTable("production_orders");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("issue_date").notNullable();
    t.string("status", 20).defaultTo("draft");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "issue_no"]);
  });

  await knex.schema.createTable("production_issue_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("issue_id").notNullable().references("id").inTable("production_issues").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("bom_item_id").references("id").inTable("bom_items");
    t.decimal("quantity", 18, 4).notNullable();
    t.string("lot_no", 50).notNullable();
  });

  // Production receipts (finished goods)
  await knex.schema.createTable("production_receipts", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("receipt_no", 30).notNullable();
    t.text("production_order_id").notNullable().references("id").inTable("production_orders");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("receipt_date").notNullable();
    t.decimal("quantity", 18, 4).notNullable();
    t.string("status", 20).defaultTo("draft");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "receipt_no"]);
  });

  // Piece-rate wage records
  await knex.schema.createTable("piece_wage_records", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("employee_id").notNullable().references("id").inTable("employees");
    t.text("production_order_step_id").notNullable().references("id").inTable("production_order_steps");
    t.decimal("quantity_completed", 18, 4).notNullable();
    t.decimal("piece_rate", 10, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("wage_period", 7).notNullable();
    t.boolean("is_paid").defaultTo(false);
    t.date("paid_date");
    t.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("piece_wage_records");
  await knex.schema.dropTableIfExists("production_receipts");
  await knex.schema.dropTableIfExists("production_issue_items");
  await knex.schema.dropTableIfExists("production_issues");
  await knex.schema.dropTableIfExists("production_order_steps");
  await knex.schema.dropTableIfExists("production_orders");
}
