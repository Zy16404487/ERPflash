import client from "./client";

export function fetchOrders(params: any) {
  return client.get("/outsource/orders", { params });
}

export function createOrder(data: any) {
  return client.post("/outsource/orders", data);
}

export function getOrder(id: string) {
  return client.get(`/outsource/orders/${id}`);
}

export function submitOrder(id: string) {
  return client.post(`/outsource/orders/${id}/submit`);
}

export function issueMaterials(orderId: string, data: any) {
  return client.post(`/outsource/orders/${orderId}/issues`, data);
}

export function confirmIssue(issueId: string) {
  return client.post(`/outsource/issues/${issueId}/confirm`);
}

export function receiveGoods(orderId: string, data: any) {
  return client.post(`/outsource/orders/${orderId}/returns`, data);
}

export function confirmReturn(returnId: string) {
  return client.post(`/outsource/returns/${returnId}/confirm`);
}

export function createQC(returnId: string, data: any) {
  return client.post(`/outsource/returns/${returnId}/qc`, data);
}

export function fetchSupplierInventory(supplierId: string) {
  return client.get(`/outsource/supplier-inventory/${supplierId}`);
}
