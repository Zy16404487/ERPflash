import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // BOM headers
  await knex.schema.createTable("boms", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.string("version", 20).notNullable();
    t.decimal("base_quantity", 18, 4).defaultTo(1);
    t.boolean("is_active").defaultTo(true);
    t.date("effective_date");
    t.date("expiry_date");
    t.timestamps(true, true);
    t.unique(["company_id", "material_id", "version"]);
  });

  // BOM components
  await knex.schema.createTable("bom_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("bom_id").notNullable().references("id").inTable("boms").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.integer("sequence").defaultTo(0);
    t.decimal("quantity", 18, 4).notNullable();
    t.string("unit", 20).notNullable();
    t.decimal("scrap_rate", 5, 2).defaultTo(0);
    t.boolean("is_alternative").defaultTo(false);
    t.integer("alternative_group").nullable();
    t.text("remarks");
  });

  // Process routes
  await knex.schema.createTable("process_routes", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.string("version", 20).notNullable();
    t.string("description", 500);
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "material_id", "version"]);
  });

  // Process route steps (工序)
  await knex.schema.createTable("process_route_steps", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("route_id").notNullable().references("id").inTable("process_routes").onDelete("CASCADE");
    t.integer("step_no").notNullable();
    t.string("work_center", 100);
    t.string("process_name", 200).notNullable();
    t.text("description");
    t.decimal("standard_hours", 8, 2);
    t.decimal("piece_rate", 10, 4);
    t.string("preceding_steps", 200);
    t.boolean("is_outsource").defaultTo(false);
    t.unique(["route_id", "step_no"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("process_route_steps");
  await knex.schema.dropTableIfExists("process_routes");
  await knex.schema.dropTableIfExists("bom_items");
  await knex.schema.dropTableIfExists("boms");
}
