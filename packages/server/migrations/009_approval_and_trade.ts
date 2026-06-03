import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // Approval flows
  await knex.schema.createTable("approval_flows", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("name", 100).notNullable();
    t.string("resource_type", 30).notNullable();
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
  });

  await knex.schema.createTable("approval_flow_nodes", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("flow_id").notNullable().references("id").inTable("approval_flows").onDelete("CASCADE");
    t.integer("node_order").notNullable();
    t.string("node_name", 100).notNullable();
    t.string("approver_type", 20).notNullable();
    t.text("approver_id").nullable();
    t.string("condition_field", 50).defaultTo("total_amount");
    t.string("condition_operator", 5).nullable();
    t.decimal("condition_value", 18, 2).nullable();
    t.decimal("condition_value_to", 18, 2).nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable("approval_records", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("resource_type", 30).notNullable();
    t.text("resource_id").notNullable();
    t.text("flow_id").references("id").inTable("approval_flows");
    t.text("current_node_id").references("id").inTable("approval_flow_nodes");
    t.string("status", 20).defaultTo("pending");
    t.text("submitted_by").notNullable().references("id").inTable("users");
    t.timestamp("submitted_at", { useTz: true }).defaultTo(knex.fn.now());
    t.timestamp("completed_at", { useTz: true });
  });

  await knex.schema.createTable("approval_history", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("approval_record_id").notNullable().references("id").inTable("approval_records").onDelete("CASCADE");
    t.text("node_id").notNullable().references("id").inTable("approval_flow_nodes");
    t.text("approver_id").notNullable().references("id").inTable("users");
    t.string("action", 10).notNullable();
    t.text("comment");
    t.timestamp("action_date", { useTz: true }).defaultTo(knex.fn.now());
  });

  // Export documents (foreign trade)
  await knex.schema.createTable("export_documents", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.text("so_id").references("id").inTable("sales_orders");
    t.string("doc_type", 30).notNullable();
    t.string("doc_no", 50).notNullable();
    t.date("doc_date").notNullable();
    t.string("language", 10).defaultTo("bilingual");
    t.string("currency", 3).notNullable();
    t.decimal("exchange_rate", 12, 6).notNullable();
    t.decimal("total_amount_cny", 18, 2);
    t.decimal("total_amount_usd", 18, 2);
    t.decimal("total_amount_eur", 18, 2);
    t.decimal("pboc_rate", 12, 6);
    t.text("shipping_marks");
    t.string("container_no", 50);
    t.string("seal_no", 50);
    t.string("port_of_loading", 100);
    t.string("port_of_discharge", 100);
    t.string("vessel", 100);
    t.string("voyage_no", 50);
    t.timestamps(true, true);
    t.unique(["company_id", "doc_type", "doc_no"]);
  });

  await knex.schema.createTable("export_doc_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("export_doc_id").notNullable().references("id").inTable("export_documents").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.string("description_cn", 500).notNullable();
    t.string("description_en", 500).notNullable();
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("hs_code", 20).notNullable();
    t.decimal("net_weight", 18, 4);
    t.decimal("gross_weight", 18, 4);
    t.string("package_type", 50);
    t.integer("package_qty");
    t.decimal("length_cm", 10, 2);
    t.decimal("width_cm", 10, 2);
    t.decimal("height_cm", 10, 2);
  });

  // Kingdee sync logs
  await knex.schema.createTable("kingdee_sync_logs", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("sync_type", 30).notNullable();
    t.text("source_id").notNullable();
    t.string("target_id", 100);
    t.string("sync_action", 10).notNullable();
    t.json("request_payload");
    t.json("response_payload");
    t.string("status", 20).defaultTo("pending");
    t.text("error_message");
    t.integer("retry_count").defaultTo(0);
    t.timestamp("synced_at", { useTz: true });
    t.timestamps(true, true);
  });

  // Data migration tables
  await knex.schema.createTable("migration_batches", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("batch_no", 30).notNullable();
    t.string("module", 30).notNullable();
    t.integer("total_records").defaultTo(0);
    t.integer("processed_records").defaultTo(0);
    t.integer("failed_records").defaultTo(0);
    t.string("status", 20).defaultTo("pending");
    t.timestamp("started_at", { useTz: true });
    t.timestamp("completed_at", { useTz: true });
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
  });

  await knex.schema.createTable("migration_records", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("batch_id").notNullable().references("id").inTable("migration_batches").onDelete("CASCADE");
    t.string("module", 30).notNullable();
    t.string("source_id", 100).notNullable();
    t.text("target_id").notNullable();
    t.string("status", 20).defaultTo("migrated");
    t.timestamps(true, true);
  });

  await knex.schema.createTable("migration_error_logs", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("batch_id").notNullable().references("id").inTable("migration_batches").onDelete("CASCADE");
    t.string("source_record_id", 100);
    t.text("error_message").notNullable();
    t.string("severity", 10).defaultTo("error");
    t.boolean("is_resolved").defaultTo(false);
    t.timestamp("resolved_at", { useTz: true });
    t.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("migration_error_logs");
  await knex.schema.dropTableIfExists("migration_records");
  await knex.schema.dropTableIfExists("migration_batches");
  await knex.schema.dropTableIfExists("kingdee_sync_logs");
  await knex.schema.dropTableIfExists("export_doc_items");
  await knex.schema.dropTableIfExists("export_documents");
  await knex.schema.dropTableIfExists("approval_history");
  await knex.schema.dropTableIfExists("approval_records");
  await knex.schema.dropTableIfExists("approval_flow_nodes");
  await knex.schema.dropTableIfExists("approval_flows");
}
