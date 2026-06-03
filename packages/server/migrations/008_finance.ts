import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable("chart_of_accounts", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("code", 30).notNullable();
    t.string("name", 200).notNullable();
    t.text("parent_id").references("id").inTable("chart_of_accounts");
    t.string("account_type", 20).notNullable();
    t.string("direction", 10).notNullable();
    t.boolean("is_detail").defaultTo(true);
    t.boolean("is_active").defaultTo(true);
    t.timestamps(true, true);
    t.unique(["company_id", "code"]);
  });

  await knex.schema.createTable("vouchers", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("voucher_no", 30).notNullable();
    t.date("voucher_date").notNullable();
    t.string("voucher_type", 20).notNullable();
    t.string("fiscal_period", 7).notNullable();
    t.decimal("total_debit", 18, 2).defaultTo(0);
    t.decimal("total_credit", 18, 2).defaultTo(0);
    t.string("source_type", 50);
    t.text("source_id");
    t.string("status", 20).defaultTo("draft");
    t.text("approved_by").references("id").inTable("users");
    t.text("posted_by").references("id").inTable("users");
    t.timestamp("posted_at", { useTz: true });
    t.text("remarks");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "voucher_no"]);
  });

  await knex.schema.createTable("voucher_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("voucher_id").notNullable().references("id").inTable("vouchers").onDelete("CASCADE");
    t.text("account_id").notNullable().references("id").inTable("chart_of_accounts");
    t.string("description", 500);
    t.decimal("debit_amount", 18, 2).defaultTo(0);
    t.decimal("credit_amount", 18, 2).defaultTo(0);
    t.string("currency", 3).defaultTo("CNY");
    t.decimal("exchange_rate", 12, 6).defaultTo(1);
    t.decimal("debit_amount_base", 18, 2).defaultTo(0);
    t.decimal("credit_amount_base", 18, 2).defaultTo(0);
    t.text("business_partner_id").references("id").inTable("business_partners");
    t.text("material_id").references("id").inTable("materials");
    t.timestamps(true, true);
  });

  await knex.schema.createTable("ar_ap_records", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("record_type", 2).notNullable();
    t.text("business_partner_id").notNullable().references("id").inTable("business_partners");
    t.text("voucher_item_id").references("id").inTable("voucher_items");
    t.string("source_type", 50).notNullable();
    t.text("source_id").notNullable();
    t.decimal("original_amount", 18, 2).notNullable();
    t.decimal("paid_amount", 18, 2).defaultTo(0);
    t.date("due_date").notNullable();
    t.string("status", 20).defaultTo("open");
    t.timestamps(true, true);
    t.index(["company_id", "business_partner_id", "status"]);
    t.index(["company_id", "due_date"]);
  });

  await knex.schema.createTable("tax_invoices", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("invoice_type", 10).notNullable();
    t.string("invoice_no", 50).notNullable();
    t.date("invoice_date").notNullable();
    t.text("business_partner_id").notNullable().references("id").inTable("business_partners");
    t.string("source_type", 50).notNullable();
    t.text("source_id").notNullable();
    t.decimal("amount", 18, 2).notNullable();
    t.decimal("tax_amount", 18, 2).notNullable();
    t.decimal("total_amount", 18, 2).notNullable();
    t.decimal("tax_rate", 5, 2).notNullable();
    t.string("verification_status", 20).defaultTo("pending");
    t.text("remarks");
    t.timestamps(true, true);
    t.unique(["company_id", "invoice_no"]);
  });

  await knex.schema.createTable("exchange_rates", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("currency_from", 3).notNullable();
    t.string("currency_to", 3).notNullable();
    t.decimal("rate", 12, 6).notNullable();
    t.date("effective_date").notNullable();
    t.timestamps(true, true);
    t.unique(["company_id", "currency_from", "currency_to", "effective_date"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("exchange_rates");
  await knex.schema.dropTableIfExists("tax_invoices");
  await knex.schema.dropTableIfExists("ar_ap_records");
  await knex.schema.dropTableIfExists("voucher_items");
  await knex.schema.dropTableIfExists("vouchers");
  await knex.schema.dropTableIfExists("chart_of_accounts");
}
