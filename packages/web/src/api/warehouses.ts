import client from "./client";

export function fetchWarehouses(params: any) {
  return client.get("/warehouses", { params });
}

export function createWarehouse(data: any) {
  return client.post("/warehouses", data);
}

export function updateWarehouse(id: string, data: any) {
  return client.put(`/warehouses/${id}`, data);
}

export function deleteWarehouse(id: string) {
  return client.delete(`/warehouses/${id}`);
}
