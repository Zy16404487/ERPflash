import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { generateDocumentNo } from "../../utils/numbering";

// ========== Types ==========

export interface BomRequirement {
  materialId: string; materialCode: string; materialName: string;
  unit: string; specification?: string; requiredQty: number;
  scrapRate: number; level: number; parentMaterialName?: string;
}

export interface ShortageItem {
  materialId: string; materialCode: string; materialName: string;
  unit: string; specification?: string; requiredQty: number;
  stockQty: number; shortageQty: number; suggestedPOQty: number;
  safetyStock: number; minStock: number; avgUnitPrice: number;
  supplierId?: string; supplierName?: string; supplierCode?: string;
  procurementType: string;
}

export interface SupplierGroup {
  supplierId: string; supplierName: string; supplierCode: string;
  items: ShortageItem[];
}

export interface MrpResult {
  requirements: BomRequirement[];
  shortages: ShortageItem[];
  supplierGroups: SupplierGroup[];
  summary: { totalMaterials: number; shortageCount: number; totalShortageValue: number };
}

// ========== Helpers ==========

async function expandBom(companyId: string, materialId: string, quantity: number,
  level = 0, visited: Set<string> = new Set()): Promise<BomRequirement[]> {
  if (visited.has(materialId) || level > 10) return [];
  visited.add(materialId);
  const bom = await db("boms").where({ company_id: companyId, material_id: materialId, is_active: true }).orderBy("created_at", "desc").first();
  const material = await db("materials").where({ id: materialId }).first();
  if (!material) return [];
  if (!bom) {
    return [{ materialId: material.id, materialCode: material.code, materialName: material.name, unit: material.unit, specification: material.specification, requiredQty: quantity, scrapRate: 0, level }];
  }
  const bomItems = await db("bom_items").where({ bom_id: bom.id, is_alternative: false }).orderBy("sequence", "asc");
  if (bomItems.length === 0) {
    return [{ materialId: material.id, materialCode: material.code, materialName: material.name, unit: material.unit, specification: material.specification, requiredQty: quantity, scrapRate: 0, level }];
  }
  const multiplier = quantity / Number(bom.base_quantity);
  const result: BomRequirement[] = [];
  for (const item of bomItems) {
    const scrapRate = Number(item.scrap_rate || 0);
    const finalQty = Number(item.quantity) * multiplier * (1 + scrapRate / 100);
    const childBom = await db("boms").where({ company_id: companyId, material_id: item.material_id, is_active: true }).first();
    if (childBom) {
      const children = await expandBom(companyId, item.material_id, finalQty, level + 1, visited);
      result.push(...children);
    } else {
      const mat = await db("materials").where({ id: item.material_id }).first();
      if (mat) {
        result.push({ materialId: mat.id, materialCode: mat.code, materialName: mat.name, unit: item.unit || mat.unit, specification: mat.specification, requiredQty: finalQty, scrapRate, level: level + 1, parentMaterialName: material.name });
      }
    }
  }
  return result;
}

async function getStock(companyId: string, materialId: string): Promise<number> {
  const r = await db("inventory_balances").where({ company_id: companyId, material_id: materialId }).sum("quantity as total");
  return Number(r[0]?.total || 0);
}

async function findSupplier(companyId: string, materialId: string) {
  const history = await db("purchase_order_items")
    .join("purchase_orders", "purchase_orders.id", "purchase_order_items.po_id")
    .join("business_partners", "business_partners.id", "purchase_orders.supplier_id")
    .where("purchase_order_items.material_id", materialId)
    .where("purchase_orders.company_id", companyId)
    .whereIn("purchase_orders.status", ["approved", "received", "partially_received"])
    .select("business_partners.id as sid", "business_partners.code as scode", "business_partners.name as sname", "purchase_order_items.unit_price")
    .orderBy("purchase_orders.created_at", "desc").limit(10);
  if (!history.length) return null;
  const map: Record<string, { id: string; code: string; name: string; prices: number[] }> = {};
  for (const h of history) { if (!map[h.sid]) map[h.sid] = { id: h.sid, code: h.scode, name: h.sname, prices: [] }; map[h.sid].prices.push(Number(h.unit_price)); }
  const best = Object.values(map).sort((a, b) => b.prices.length - a.prices.length)[0];
  const avg = best.prices.reduce((s: number, p: number) => s + p, 0) / best.prices.length;
  return { supplierId: best.id, supplierName: best.name, supplierCode: best.code, avgUnitPrice: Math.round(avg * 100) / 100 };
}

// ========== Core MRP ==========

export async function runMrpCalculation(companyId: string, soIds?: string[]): Promise<MrpResult> {
  let soQuery = db("sales_orders").where("company_id", companyId).whereIn("status", ["approved", "pending_approval", "pending"]);
  if (soIds?.length) soQuery = soQuery.whereIn("id", soIds);
  const salesOrders = await soQuery.select("id", "order_no");
  if (!salesOrders.length) throw new AppError(400, "没有找到待处理的销售订单");

  const allReqs: BomRequirement[] = [];
  const soItems = await db("sales_order_items")
    .join("materials", "materials.id", "sales_order_items.material_id")
    .whereIn("so_id", salesOrders.map((s: any) => s.id))
    .select("sales_order_items.*", "materials.code as mat_code", "materials.name as mat_name", "materials.unit");

  for (const item of soItems) {
    const qty = Number(item.quantity) - Number(item.delivered_qty || 0);
    if (qty <= 0) continue;
    allReqs.push(...(await expandBom(companyId, item.material_id, qty)));
  }

  const prodOrders = await db("production_orders").where("company_id", companyId).whereIn("status", ["approved", "in_progress"]).select("id", "material_id", "quantity");
  for (const po of prodOrders) {
    const iss = await db("production_issue_items").join("production_issues", "production_issues.id", "production_issue_items.issue_id").where("production_issues.production_order_id", po.id).where("production_issues.status", "confirmed").sum("production_issue_items.quantity as total");
    const remain = Number(po.quantity) - Number(iss[0]?.total || 0);
    if (remain <= 0) continue;
    allReqs.push(...(await expandBom(companyId, po.material_id, remain)));
  }

  const agg: Record<string, BomRequirement> = {};
  for (const r of allReqs) { if (!agg[r.materialId]) agg[r.materialId] = { ...r, requiredQty: 0 }; agg[r.materialId].requiredQty += r.requiredQty; }

  const shortages: ShortageItem[] = [];
  for (const [, a] of Object.entries(agg)) {
    const stock = await getStock(companyId, a.materialId);
    const mat = await db("materials").where({ id: a.materialId }).first();
    const safetyStock = Number(mat?.safety_stock || 0);
    const minStock = Number(mat?.min_stock || 0);
    const shortageQty = Math.max(0, a.requiredQty + safetyStock - stock);
    const supplier = await findSupplier(companyId, a.materialId);
    shortages.push({
      materialId: a.materialId, materialCode: a.materialCode, materialName: a.materialName,
      unit: a.unit, specification: a.specification,
      requiredQty: Math.round(a.requiredQty * 1e4) / 1e4,
      stockQty: Math.round(stock * 1e4) / 1e4,
      shortageQty: Math.round(shortageQty * 1e4) / 1e4,
      suggestedPOQty: Math.round(Math.max(shortageQty, minStock) * 1e4) / 1e4,
      safetyStock, minStock, avgUnitPrice: supplier?.avgUnitPrice || 0,
      supplierId: supplier?.supplierId, supplierName: supplier?.supplierName,
      supplierCode: supplier?.supplierCode,
      procurementType: mat?.procurement_type || "purchase",
    });
  }

  const supplierMap: Record<string, ShortageItem[]> = {};
  const noSup: ShortageItem[] = [];
  for (const s of shortages) { if (s.supplierId) { if (!supplierMap[s.supplierId]) supplierMap[s.supplierId] = []; supplierMap[s.supplierId].push(s); } else noSup.push(s); }
  const supplierGroups: SupplierGroup[] = [];
  for (const [sid, items] of Object.entries(supplierMap)) { supplierGroups.push({ supplierId: sid, supplierName: items[0].supplierName || "", supplierCode: items[0].supplierCode || "", items }); }
  if (noSup.length > 0) { supplierGroups.push({ supplierId: "__no_supplier__", supplierName: "未分配供应商", supplierCode: "NONE", items: noSup }); }

  return { requirements: allReqs, shortages, supplierGroups, summary: { totalMaterials: Object.keys(agg).length, shortageCount: shortages.filter(s => s.shortageQty > 0).length, totalShortageValue: Math.round(shortages.reduce((sum, s) => sum + s.shortageQty * s.avgUnitPrice, 0) * 100) / 100 } };
}

// ========== Generate Purchase Orders ==========

export async function generatePurchaseOrders(companyId: string, userId: string, supplierGroups: SupplierGroup[], warehouseId?: string): Promise<any[]> {
  let whId = warehouseId;
  if (!whId) { const wh = await db("warehouses").where({ company_id: companyId, is_active: true }).first(); if (wh) whId = wh.id; }
  if (!whId) throw new AppError(400, "未找到可用仓库");
  const created: any[] = [];
  for (const group of supplierGroups) {
    if (group.supplierId === "__no_supplier__" || !group.supplierId) continue;
    const items = group.items.filter(i => i.shortageQty > 0);
    if (!items.length) continue;
    const orderNo = await generateDocumentNo(companyId, "PO");
    let subtotal = 0, taxAmount = 0;
    const poItems = items.map(item => {
      const qty = item.suggestedPOQty || item.shortageQty;
      const price = item.avgUnitPrice || 0;
      const amt = Math.round(qty * price * 100) / 100;
      subtotal += amt;
      const tax = Math.round(amt * 0.13 * 100) / 100;
      taxAmount += tax;
      return { material_id: item.materialId, quantity: qty, unit_price: price, tax_rate: 13, amount: amt.toFixed(2), remarks: `MRP自动生成-缺料${item.shortageQty}${item.unit}` };
    });

    // Use transaction to ensure atomicity
    const [order] = await db.transaction(async (trx) => {
      const [o] = await trx("purchase_orders").insert({
        company_id: companyId, order_no: orderNo, supplier_id: group.supplierId,
        order_date: new Date().toISOString().slice(0, 10),
        expected_date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
        warehouse_id: whId, currency: "CNY", exchange_rate: 1,
        subtotal: subtotal.toFixed(2), tax_amount: taxAmount.toFixed(2),
        total_amount: (subtotal + taxAmount).toFixed(2), status: "draft",
        remarks: `MRP自动生成-${group.supplierName}`, created_by: userId,
      }).returning("*");

      const itemsWithPoId = poItems.map(pi => ({ ...pi, po_id: o.id }));
      await trx("purchase_order_items").insert(itemsWithPoId);
      return [o];
    });
    created.push({ ...order, itemCount: poItems.length, supplierName: group.supplierName });
  }
  return created;
}

// ========== Auto-create Production Orders ==========

export async function autoCreateProductionOrders(companyId: string, soId: string, userId: string): Promise<any[]> {
  const so = await db("sales_orders").where({ company_id: companyId, id: soId }).first();
  if (!so) throw new AppError(404, "销售订单不存在");
  const soItems = await db("sales_order_items").join("materials", "materials.id", "sales_order_items.material_id").where("sales_order_items.so_id", soId).select("sales_order_items.*", "materials.code as mat_code", "materials.name as mat_name");
  const created: any[] = [];
  for (const item of soItems) {
    const bom = await db("boms").where({ company_id: companyId, material_id: item.material_id, is_active: true }).orderBy("created_at","desc").first();
    if (!bom) continue;
    const remain = Number(item.quantity) - Number(item.delivered_qty || 0);
    if (remain <= 0) continue;
    const exists = await db("production_orders").where({ so_id: soId, so_item_id: item.id, material_id: item.material_id }).whereNotIn("status", ["cancelled"]).first();
    if (exists) continue;
    const orderNo = await generateDocumentNo(companyId, "MO");
    // Parse delivery_date - could be YYYYMMDD integer or ISO string
    const parseDate = (d: any): Date | null => {
      if (!d) return null;
      if (typeof d === "number") {
        const s = String(d);
        if (s.length === 8) return new Date(Number(s.slice(0,4)), Number(s.slice(4,6))-1, Number(s.slice(6,8)));
      }
      if (typeof d === "string" && d.length === 8 && /^\d{8}$/.test(d)) {
        return new Date(Number(d.slice(0,4)), Number(d.slice(4,6))-1, Number(d.slice(6,8)));
      }
      const dt = new Date(d);
      return isNaN(dt.getTime()) ? null : dt;
    };
    const delDate = parseDate(so.delivery_date);
    const pStart = delDate ? new Date(delDate.getTime()-14*864e5).toISOString().slice(0,10) : new Date().toISOString().slice(0,10);
    const pEnd = delDate ? delDate.toISOString().slice(0,10) : new Date(Date.now()+30*864e5).toISOString().slice(0,10);
    const [mo] = await db("production_orders").insert({ company_id: companyId, order_no: orderNo, so_id: soId, so_item_id: item.id, material_id: item.material_id, bom_id: bom.id, quantity: remain, planned_start: pStart, planned_end: pEnd, status: "draft", remarks: `自动生成-来自${so.order_no}`, created_by: userId }).returning("*");
    created.push({ ...mo, materialCode: item.mat_code, materialName: item.mat_name, bomVersion: bom.version });
  }
  return created;
}

// ========== Preview ==========

export async function previewBomRequirements(companyId: string, materialId: string, quantity: number) {
  const material = await db("materials").where({ id: materialId }).first();
  if (!material) throw new AppError(404, "物料不存在");
  const requirements = await expandBom(companyId, materialId, quantity);
  const agg: Record<string, BomRequirement> = {};
  for (const r of requirements) { if (!agg[r.materialId]) agg[r.materialId] = { ...r, requiredQty: 0 }; agg[r.materialId].requiredQty += r.requiredQty; }
  return { material: { id: material.id, code: material.code, name: material.name, unit: material.unit }, requirements: Object.values(agg).map(r => ({ ...r, requiredQty: Math.round(r.requiredQty*1e4)/1e4 })) };
}