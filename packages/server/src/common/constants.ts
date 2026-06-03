export const PROCUREMENT_TYPES = ["purchase", "produce", "outsource"] as const;
export type ProcurementType = (typeof PROCUREMENT_TYPES)[number];

export const PARTNER_TYPES = ["customer", "supplier", "both"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

export const WAREHOUSE_TYPES = ["raw_material", "wip", "finished_goods", "outsource"] as const;
export type WarehouseType = (typeof WAREHOUSE_TYPES)[number];

export const PO_STATUS = [
  "draft",
  "pending_approval",
  "approved",
  "partially_received",
  "received",
  "cancelled",
] as const;

export const PRODUCTION_STATUS = [
  "draft",
  "pending_approval",
  "approved",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export const APPROVAL_STATUS = ["pending", "approved", "rejected"] as const;

export const APPROVAL_ACTIONS = ["approve", "reject", "return"] as const;

export const APPROVAL_RESOURCES = [
  "purchase_order",
  "sales_order",
  "payment",
  "outsource_order",
  "production_order",
] as const;

export const ACCOUNT_TYPES = ["asset", "liability", "equity", "income", "expense"] as const;
export const ACCOUNT_DIRECTIONS = ["debit", "credit"] as const;

export const COST_METHODS = ["FIFO"] as const;

export const INVOICE_TYPES = ["input", "output"] as const;

export const EXPORT_DOC_TYPES = [
  "commercial_invoice",
  "packing_list",
  "customs_declaration",
  "certificate_of_origin",
] as const;

export const VOUCHER_TYPES = ["receipt", "payment", "transfer"] as const;
