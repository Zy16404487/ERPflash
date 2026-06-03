import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {

  // Companies
  await knex.schema.createTable("companies", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.string("code", 20).notNullable().unique();
    t.string("name", 200).notNullable();
    t.string("short_name", 50);
    t.string("tax_id", 50);
    t.string("accounting_standard", 50).notNullable().defaultTo("cn_gaap");
    t.string("currency", 3).defaultTo("CNY");
    t.string("base_currency", 3).defaultTo("CNY");
    t.text("address");
    t.string("phone", 20);
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
  });

  // Company settings (key-value with JSONB)
  await knex.schema.createTable("company_settings", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("key", 100).notNullable();
    t.json("value").notNullable();
    t.unique(["company_id", "key"]);
  });

  // Users
  await knex.schema.createTable("users", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("username", 50).notNullable();
    t.string("password_hash", 255).notNullable();
    t.string("real_name", 50).notNullable();
    t.string("email", 100);
    t.string("phone", 20);
    t.boolean("is_active").defaultTo(true);
    t.boolean("is_super_admin").defaultTo(false);
    t.timestamp("last_login_at");
    t.timestamps(true, true);
    t.unique(["company_id", "username"]);
  });

  // Roles
  await knex.schema.createTable("roles", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("name", 50).notNullable();
    t.string("description", 200);
    t.boolean("is_system").defaultTo(false);
    t.timestamps(true, true);
    t.unique(["company_id", "name"]);
  });

  // Permissions
  await knex.schema.createTable("permissions", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").references("id").inTable("companies").onDelete("CASCADE");
    t.string("code", 100).notNullable();
    t.string("name", 100).notNullable();
    t.string("category", 20).notNullable();
    t.string("resource", 50);
    t.unique(["company_id", "code"]);
  });

  // User-Role mapping
  await knex.schema.createTable("user_roles", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("user_id").notNullable().references("id").inTable("users").onDelete("CASCADE");
    t.text("role_id").notNullable().references("id").inTable("roles").onDelete("CASCADE");
    t.unique(["user_id", "role_id"]);
  });

  // Role-Permission mapping
  await knex.schema.createTable("role_permissions", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("role_id").notNullable().references("id").inTable("roles").onDelete("CASCADE");
    t.text("permission_id").notNullable().references("id").inTable("permissions").onDelete("CASCADE");
    t.unique(["role_id", "permission_id"]);
  });

  // Data-level permissions
  await knex.schema.createTable("data_permissions", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("role_id").notNullable().references("id").inTable("roles").onDelete("CASCADE");
    t.string("resource_type", 50).notNullable();
    t.text("resource_id").nullable();
    t.string("permission_level", 10).defaultTo("read");
  });

  // Document sequence generator
  await knex.schema.createTable("document_sequences", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("prefix", 10).notNullable();
    t.string("date", 8).notNullable();
    t.integer("current_seq").notNullable().defaultTo(0);
    t.unique(["company_id", "prefix", "date"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("document_sequences");
  await knex.schema.dropTableIfExists("data_permissions");
  await knex.schema.dropTableIfExists("role_permissions");
  await knex.schema.dropTableIfExists("user_roles");
  await knex.schema.dropTableIfExists("permissions");
  await knex.schema.dropTableIfExists("roles");
  await knex.schema.dropTableIfExists("users");
  await knex.schema.dropTableIfExists("company_settings");
  await knex.schema.dropTableIfExists("companies");
}
