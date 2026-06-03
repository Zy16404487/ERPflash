import db from "../../config/database";
import { AppError } from "../../middleware/errorHandler";
import { PaginationParams } from "../../common/pagination";

export async function listBoms(companyId: string, materialId: string | undefined, pagination: PaginationParams) {
  const { page, pageSize } = pagination;
  let query = db("boms")
    .join("materials", "materials.id", "boms.material_id")
    .where("boms.company_id", companyId);

  if (materialId) query = query.where("boms.material_id", materialId);

  const countResult = await query.clone().count();
  const countRow = countResult[0];
  const total = parseInt(String(countRow.count ?? countRow['count(*)'] ?? 0), 10);

  const rows = await query
    .select("boms.*", "materials.code as material_code", "materials.name as material_name")
    .orderBy("boms.created_at", "desc")
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { data: rows, meta: { page, pageSize, total } };
}

export async function createBom(companyId: string, data: Record<string, unknown>) {
  const existing = await db("boms")
    .where({ company_id: companyId, material_id: data.materialId, version: data.version as string })
    .first();
  if (existing) throw new AppError(400, "该物料此版本的 BOM 已存在");

  const [bom] = await db("boms")
    .insert({
      company_id: companyId,
      material_id: data.materialId,
      version: data.version,
      base_quantity: data.baseQuantity,
      effective_date: data.effectiveDate,
      expiry_date: data.expiryDate,
    })
    .returning("*");
  return bom;
}

export async function getBomTree(companyId: string, bomId: string, currentDepth: number, maxDepth: number): Promise<any> {
  if (currentDepth >= maxDepth) return null;

  const bom = await db("boms")
    .join("materials", "materials.id", "boms.material_id")
    .where("boms.company_id", companyId)
    .where("boms.id", bomId)
    .select("boms.*", "materials.code", "materials.name", "materials.unit", "materials.specification")
    .first();

  if (!bom) throw new AppError(404, "BOM 不存在");

  const items = await db("bom_items")
    .join("materials", "materials.id", "bom_items.material_id")
    .where("bom_items.bom_id", bomId)
    .select(
      "bom_items.*",
      "materials.code as material_code",
      "materials.name as material_name",
      "materials.unit as material_unit",
      "materials.specification"
    )
    .orderBy("bom_items.sequence", "asc");

  // Recursively get child BOMs
  const childrenWithBom = await Promise.all(
    items.map(async (item) => {
      const childBom = await db("boms")
        .where({ company_id: companyId, material_id: item.material_id, is_active: true })
        .first();

      let childTree = null;
      if (childBom && childBom.id !== bomId) {
        childTree = await getBomTree(companyId, childBom.id, currentDepth + 1, maxDepth);
      }

      return { ...item, children: childTree };
    })
  );

  return {
    id: bom.id,
    version: bom.version,
    baseQuantity: Number(bom.base_quantity),
    material: { id: bom.material_id, code: bom.code, name: bom.name, unit: bom.unit, specification: bom.specification },
    items: childrenWithBom,
  };
}

export async function addBomItem(companyId: string, bomId: string, data: Record<string, unknown>) {
  const bom = await db("boms").where({ company_id: companyId, id: bomId }).first();
  if (!bom) throw new AppError(404, "BOM 不存在");

  // Validate max depth
  await validateBomDepth(companyId, bom.material_id, data.materialId as string, 5);

  const [item] = await db("bom_items")
    .insert({
      bom_id: bomId,
      material_id: data.materialId,
      sequence: data.sequence,
      quantity: data.quantity,
      unit: data.unit,
      scrap_rate: data.scrapRate,
      is_alternative: data.isAlternative,
      alternative_group: data.alternativeGroup,
      remarks: data.remarks,
    })
    .returning("*");
  return item;
}

export async function removeBomItem(companyId: string, bomId: string, itemId: string) {
  const bom = await db("boms").where({ company_id: companyId, id: bomId }).first();
  if (!bom) throw new AppError(404, "BOM 不存在");

  const deleted = await db("bom_items").where({ id: itemId, bom_id: bomId }).delete();
  if (!deleted) throw new AppError(404, "BOM 子项不存在");
}

async function validateBomDepth(companyId: string, parentMaterialId: string, newChildMaterialId: string, maxDepth: number) {
  // Check circular dependency: walk up from newChildMaterialId
  if (parentMaterialId === newChildMaterialId) {
    throw new AppError(400, "不能将物料添加为自身的子项");
  }

  // Walk up from newChild to check if parentMaterialId is in its ancestry
  async function checkCircular(currentMaterialId: string, depth: number): Promise<void> {
    if (currentMaterialId === parentMaterialId) {
      throw new AppError(400, "检测到环形依赖");
    }
    if (depth >= maxDepth) return;

    const parentBoms = await db("bom_items")
      .join("boms", "boms.id", "bom_items.bom_id")
      .where("boms.material_id", currentMaterialId)
      .where("boms.company_id", companyId)
      .select("bom_items.material_id");

    for (const pb of parentBoms) {
      await checkCircular(pb.material_id, depth + 1);
    }
  }

  await checkCircular(newChildMaterialId, 0);
}
