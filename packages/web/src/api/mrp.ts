import client from "./client";

export function runMrpCalculation(soIds?: string[]) {
  return client.post("/mrp/calculate", { soIds });
}

export function generatePurchaseOrders(supplierGroups: any[], warehouseId?: string) {
  return client.post("/mrp/generate-po", { supplierGroups, warehouseId });
}

export function autoCreateProductionOrders(soId: string) {
  return client.post("/mrp/auto-create-mo", { soId });
}

export function previewBomRequirements(materialId: string, quantity: number) {
  return client.post("/mrp/preview-bom", { materialId, quantity });
}
