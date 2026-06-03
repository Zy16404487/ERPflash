import type { Knex } from "knex";
import { uuid } from "../src/migrationUtils";

export async function up(knex: Knex): Promise<void> {
  // Purchase orders
  await knex.schema.createTable("purchase_orders", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("order_no", 30).notNullable();
    t.text("supplier_id").notNullable().references("id").inTable("business_partners");
    t.date("order_date").notNullable();
    t.date("expected_date");
    t.text("warehouse_id").references("id").inTable("warehouses");
    t.string("currency", 3).defaultTo("CNY");
    t.decimal("exchange_rate", 12, 6).defaultTo(1);
    t.decimal("subtotal", 18, 2).defaultTo(0);
    t.decimal("tax_amount", 18, 2).defaultTo(0);
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.string("approval_status", 20).defaultTo("pending");
    t.text("created_by").references("id").inTable("users");
    t.text("approved_by").references("id").inTable("users");
    t.text("remarks");
    t.timestamps(true, true);
    t.unique(["company_id", "order_no"]);
  });

  await knex.schema.createTable("purchase_order_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("po_id").notNullable().references("id").inTable("purchase_orders").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("tax_rate", 5, 2).defaultTo(13);
    t.decimal("amount", 18, 2);
    t.decimal("received_qty", 18, 4).defaultTo(0);
    t.decimal("returned_qty", 18, 4).defaultTo(0);
    t.text("remarks");
  });

  // Purchase receipts
  await knex.schema.createTable("purchase_receipts", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("receipt_no", 30).notNullable();
    t.text("po_id").notNullable().references("id").inTable("purchase_orders");
    t.text("supplier_id").notNullable().references("id").inTable("business_partners");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("receipt_date").notNullable();
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.text("remarks");
    t.text("created_by").references("id").inTable("users");
    t.timestamps(true, true);
    t.unique(["company_id", "receipt_no"]);
  });

  await knex.schema.createTable("purchase_receipt_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("receipt_id").notNullable().references("id").inTable("purchase_receipts").onDelete("CASCADE");
    t.text("po_item_id").notNullable().references("id").inTable("purchase_order_items");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("lot_no", 50).notNullable();
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
  });

  // Purchase returns
  await knex.schema.createTable("purchase_returns", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("return_no", 30).notNullable();
    t.text("po_id").notNullable().references("id").inTable("purchase_orders");
    t.text("receipt_id").references("id").inTable("purchase_receipts");
    t.text("supplier_id").notNullable().references("id").inTable("business_partners");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("return_date").notNullable();
    t.string("reason", 500);
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.timestamps(true, true);
    t.unique(["company_id", "return_no"]);
  });

  await knex.schema.createTable("purchase_return_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("return_id").notNullable().references("id").inTable("purchase_returns").onDelete("CASCADE");
    t.text("receipt_item_id").notNullable().references("id").inTable("purchase_receipt_items");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("lot_no", 50).notNullable();
  });

  // Sales orders
  await knex.schema.createTable("sales_orders", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("order_no", 30).notNullable();
    t.text("customer_id").notNullable().references("id").inTable("business_partners");
    t.date("order_date").notNullable();
    t.date("delivery_date");
    t.text("warehouse_id").references("id").inTable("warehouses");
    t.string("currency", 3).defaultTo("CNY");
    t.decimal("exchange_rate", 12, 6).defaultTo(1);
    t.decimal("subtotal", 18, 2).defaultTo(0);
    t.decimal("tax_amount", 18, 2).defaultTo(0);
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.decimal("cost_total", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.string("approval_status", 20).defaultTo("pending");
    t.text("sales_person_id").references("id").inTable("employees");
    t.text("created_by").references("id").inTable("users");
    t.text("remarks");
    t.timestamps(true, true);
    t.unique(["company_id", "order_no"]);
  });

  await knex.schema.createTable("sales_order_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("so_id").notNullable().references("id").inTable("sales_orders").onDelete("CASCADE");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("tax_rate", 5, 2).defaultTo(13);
    t.decimal("amount", 18, 2);
    t.decimal("cost_price", 18, 4);
    t.decimal("delivered_qty", 18, 4).defaultTo(0);
    t.decimal("returned_qty", 18, 4).defaultTo(0);
    t.text("remarks");
  });

  // Sales deliveries
  await knex.schema.createTable("sales_deliveries", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("delivery_no", 30).notNullable();
    t.text("so_id").notNullable().references("id").inTable("sales_orders");
    t.text("customer_id").notNullable().references("id").inTable("business_partners");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("delivery_date").notNullable();
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.text("remarks");
    t.timestamps(true, true);
    t.unique(["company_id", "delivery_no"]);
  });

  await knex.schema.createTable("sales_delivery_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("delivery_id").notNullable().references("id").inTable("sales_deliveries").onDelete("CASCADE");
    t.text("so_item_id").notNullable().references("id").inTable("sales_order_items");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("lot_no", 50).notNullable();
  });

  // Sales returns
  await knex.schema.createTable("sales_returns", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("company_id").notNullable().references("id").inTable("companies").onDelete("CASCADE");
    t.string("return_no", 30).notNullable();
    t.text("so_id").notNullable().references("id").inTable("sales_orders");
    t.text("delivery_id").references("id").inTable("sales_deliveries");
    t.text("customer_id").notNullable().references("id").inTable("business_partners");
    t.text("warehouse_id").notNullable().references("id").inTable("warehouses");
    t.date("return_date").notNullable();
    t.string("reason", 500);
    t.decimal("total_amount", 18, 2).defaultTo(0);
    t.string("status", 20).defaultTo("draft");
    t.timestamps(true, true);
    t.unique(["company_id", "return_no"]);
  });

  await knex.schema.createTable("sales_return_items", (t) => {
    t.text("id").primary().defaultTo(uuid(knex));
    t.text("return_id").notNullable().references("id").inTable("sales_returns").onDelete("CASCADE");
    t.text("delivery_item_id").notNullable().references("id").inTable("sales_delivery_items");
    t.text("material_id").notNullable().references("id").inTable("materials");
    t.decimal("quantity", 18, 4).notNullable();
    t.decimal("unit_price", 18, 4).notNullable();
    t.decimal("amount", 18, 2);
    t.string("lot_no", 50).notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("sales_return_items");
  await knex.schema.dropTableIfExists("sales_returns");
  await knex.schema.dropTableIfExists("sales_delivery_items");
  await knex.schema.dropTableIfExists("sales_deliveries");
  await knex.schema.dropTableIfExists("sales_order_items");
  await knex.schema.dropTableIfExists("sales_orders");
  await knex.schema.dropTableIfExists("purchase_return_items");
  await knex.schema.dropTableIfExists("purchase_returns");
  await knex.schema.dropTableIfExists("purchase_receipt_items");
  await knex.schema.dropTableIfExists("purchase_receipts");
  await knex.schema.dropTableIfExists("purchase_order_items");
  await knex.schema.dropTableIfExists("purchase_orders");
}
