import client from "./client";

export function fetchBoms(params: any) {
  return client.get("/boms", { params });
}

export function createBom(data: any) {
  return client.post("/boms", data);
}

export function getBomTree(id: string) {
  return client.get(`/boms/${id}/tree`);
}

export function addBomItem(bomId: string, data: any) {
  return client.post(`/boms/${bomId}/items`, data);
}

export function removeBomItem(bomId: string, itemId: string) {
  return client.delete(`/boms/${bomId}/items/${itemId}`);
}
