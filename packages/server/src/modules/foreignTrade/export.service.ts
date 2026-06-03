import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { generateDocumentNo } from "../../utils/numbering";

export async function listDocuments(companyId: string, pagination: any) {
  const { page, pageSize, sortBy = "created_at", sortOrder = "desc" } = pagination;
  let query = db("export_documents").where("company_id", companyId);

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .orderBy(sortBy, sortOrder).limit(pageSize).offset((page - 1) * pageSize);
  return { data: rows, meta: { page, pageSize, total } };
}

export async function createDocument(companyId: string, data: any) {
  const docNo = await generateDocumentNo(companyId, data.docType === "commercial_invoice" ? "CI" :
    data.docType === "packing_list" ? "PL" : data.docType === "customs_declaration" ? "CD" : "CO");

  const [doc] = await db("export_documents")
    .insert({
      company_id: companyId, so_id: data.soId,
      doc_type: data.docType, doc_no: docNo, doc_date: data.docDate,
      language: data.language || "bilingual",
      currency: data.currency, exchange_rate: data.exchangeRate,
      total_amount_cny: data.totalAmountCny, total_amount_usd: data.totalAmountUsd,
      total_amount_eur: data.totalAmountEur, pboc_rate: data.pbocRate,
      shipping_marks: data.shippingMarks, container_no: data.containerNo,
      seal_no: data.sealNo, port_of_loading: data.portOfLoading,
      port_of_discharge: data.portOfDischarge, vessel: data.vessel,
      voyage_no: data.voyageNo,
    })
    .returning("*");

  if (data.items) {
    const items = data.items.map((item: any) => ({
      export_doc_id: doc.id, material_id: item.materialId,
      description_cn: item.descriptionCn, description_en: item.descriptionEn,
      quantity: item.quantity, unit_price: item.unitPrice,
      amount: (item.quantity * item.unitPrice).toFixed(2),
      hs_code: item.hsCode, net_weight: item.netWeight,
      gross_weight: item.grossWeight, package_type: item.packageType,
      package_qty: item.packageQty,
      length_cm: item.lengthCm, width_cm: item.widthCm, height_cm: item.heightCm,
    }));
    await db("export_doc_items").insert(items);
  }

  return doc;
}

export async function getDocument(companyId: string, id: string) {
  const doc = await db("export_documents")
    .join("sales_orders", "sales_orders.id", "export_documents.so_id")
    .join("business_partners", "business_partners.id", "sales_orders.customer_id")
    .where("export_documents.company_id", companyId)
    .where("export_documents.id", id)
    .select(
      "export_documents.*",
      "sales_orders.order_no as so_no",
      "business_partners.name as customer_name",
      "business_partners.address as customer_address"
    )
    .first();
  if (!doc) throw new AppError(404, "出口单据不存在");

  const items = await db("export_doc_items")
    .join("materials", "materials.id", "export_doc_items.material_id")
    .where("export_doc_items.export_doc_id", id)
    .select("export_doc_items.*", "materials.code", "materials.unit");

  return { ...doc, items };
}

export async function getPrintData(companyId: string, id: string) {
  const doc = await getDocument(companyId, id);
  const company = await db("companies").where({ id: companyId }).first();

  return {
    company: { name: company.name, address: company.address, phone: company.phone, taxId: company.tax_id },
    document: doc,
    isBilingual: doc.language === "bilingual" || doc.language === "en",
  };
}
