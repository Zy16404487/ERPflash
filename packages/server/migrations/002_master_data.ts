import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // Employees
  await knex.schema.createTable("employees", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("user_id").references("id").inTable("users");
    t.string("code", 20).notNullable();
    t.string("name", 50).notNullable();
    t.string("department", 100);
    t.string("position", 100);
    t.string("phone", 20);
    t.string("email", 100);
    t.date("hire_date");
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "code"]);
  });

  // Material categories (tree)
  await knex.schema.createTable("material_categories", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("parent_id").references("id").inTable("material_categories");
    t.string("code", 20).notNullable();
    t.string("name", 100).notNullable();
    t.unique(["company_id", "code"]);
  });

  // Materials
  await knex.schema.createTable("materials", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("category_id").references("id").inTable("material_categories");
    t.string("code", 30).notNullable();
    t.string("name", 200).notNullable();
    t.string("specification", 200);
    t.string("model", 100);
    t.string("unit", 20).notNullable();
    t.string("barcode", 100);
    t.string("procurement_type", 20).notNullable().defaultTo("purchase");
    t.string("cost_method", 10).defaultTo("FIFO");
    t.decimal("min_stock", 18, 4).defaultTo(0);
    t.decimal("max_stock", 18, 4).defaultTo(0);
    t.decimal("safety_stock", 18, 4).defaultTo(0);
    t.text("default_warehouse_id").references("id").inTable("warehouses");
    t.decimal("tax_rate", 5, 2).defaultTo(13);
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "code"]);
  });

  // Warehouses
  await knex.schema.createTable("warehouses", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("code", 20).notNullable();
    t.string("name", 100).notNullable();
    t.string("warehouse_type", 20).notNullable().defaultTo("raw_material");
    t.string("location", 200);
    t.text("manager_id").references("id").inTable("employees");
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "code"]);
  });

  // Business partners (customers & suppliers)
  await knex.schema.createTable("business_partners", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("partner_type", 10).notNullable();
    t.string("code", 30).notNullable();
    t.string("name", 200).notNullable();
    t.string("short_name", 50);
    t.string("tax_id", 50);
    t.string("contact_person", 50);
    t.string("phone", 30);
    t.string("email", 100);
    t.text("address");
    t.string("country", 50);
    t.string("bank_name", 200);
    t.string("bank_account", 50);
    t.string("currency", 3).defaultTo("CNY");
    t.string("payment_terms", 100);
    t.decimal("credit_limit", 18, 2);
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "code"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("business_partners");
  await knex.schema.dropTableIfExists("materials");
  await knex.schema.dropTableIfExists("warehouses");
  await knex.schema.dropTableIfExists("material_categories");
  await knex.schema.dropTableIfExists("employees");
}
