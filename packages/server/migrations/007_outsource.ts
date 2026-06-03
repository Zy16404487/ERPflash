import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("outsource_orders", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("order_no", 30).notNullable();
    t.text("supplier_id").notNullable().references("id").inTable("business_partners");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("bom_id").notNullable().references("id").inTable("boms");
    t.decimal("quantity", 18, 4).notNullable();
    t.date("planned_start").notNullable();
    t.date("planned_end").notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("total_amount", 18, 2);
    t.string("status", 20).defaultTo("draft");
    t.string("approval_status", 20).defaultTo("pending");
    t.text("remarks");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "order_no"]);
  });

  await knex.schema.createTable("outsource_issues", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("issue_no", 30).notNullable();
    t.text("outsource_order_id").notNullable().references("id").inTable("outsource_orders");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("issue_date").notNullable();
    t.date("expected_return_date");
    t.string("status", 20).defaultTo("draft");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "issue_no"]);
  });

  await knex.schema.createTable("outsource_issue_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("issue_id").notNullable().references("id").inTable("outsource_issues").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.text("bom_item_id").references("id").inTable("bom_items");
    t.decimal("quantity", 18, 4).notNullable();
    t.string("lot_no", 50).notNullable();
  });

  await knex.schema.createTable("outsource_returns", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("return_no", 30).notNullable();
    t.text("outsource_order_id").notNullable().references("id").inTable("outsource_orders");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("return_date").notNullable();
    t.string("status", 20).defaultTo("draft");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "return_no"]);
  });

  await knex.schema.createTable("outsource_return_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("return_id").notNullable().references("id").inTable("outsource_returns").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.string("lot_no", 50).notNullable();
  });

  await knex.schema.createTable("outsource_qc_records", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("outsource_return_id").notNullable().references("id").inTable("outsource_returns");
    t.text("inspector_id").notNullable().references("id").inTable("employees");
    t.date("qc_date").notNullable();
    t.decimal("total_qty", 18, 4).notNullable();
    t.decimal("accepted_qty", 18, 4).notNullable();
    t.string("conclusion", 20).notNullable().defaultTo("accepted");
    t.text("remarks");
    t.timestamps(true, true);
  });

  await knex.schema.createTable("outsource_supplier_inventory", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("supplier_id").notNullable().references("id").inTable("business_partners");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.string("lot_no", 50).notNullable();
    t.decimal("quantity", 18, 4).notNullable().defaultTo(0);
    t.decimal("unit_cost", 18, 6);
    t.timestamps(true, true);
    t.unique(["company_id", "supplier_id", "material_id", "lot_no"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("outsource_supplier_inventory");
  await knex.schema.dropTableIfExists("outsource_qc_records");
  await knex.schema.dropTableIfExists("outsource_return_items");
  await knex.schema.dropTableIfExists("outsource_returns");
  await knex.schema.dropTableIfExists("outsource_issue_items");
  await knex.schema.dropTableIfExists("outsource_issues");
  await knex.schema.dropTableIfExists("outsource_orders");
}
