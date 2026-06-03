import client from "./client";

export function fetchMaterials(params: any) {
  return client.get("/materials", { params });
}

export function createMaterial(data: any) {
  return client.post("/materials", data);
}

export function updateMaterial(id: string, data: any) {
  return client.put(`/materials/${id}`, data);
}

export function deleteMaterial(id: string) {
  return client.delete(`/materials/${id}`);
}

export function fetchMaterialStock(id: string) {
  return client.get(`/materials/${id}/stock`);
}

export function setMaterialStock(id: string, data: { warehouseId: string; quantity: number; unitCost?: number; lotNo?: string }) {
  return client.put(`/materials/${id}/stock`, data);
}
