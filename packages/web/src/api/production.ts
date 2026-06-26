import client from "./client";

export function fetchOrders(params: any) {
  return client.get("/production/orders", { params });
}

export function createOrder(data: any) {
  return client.post("/production/orders", data);
}

export function getOrder(id: string) {
  return client.get(`/production/orders/${id}`);
}

export function submitOrder(id: string) {
  return client.post(`/production/orders/${id}/submit`);
}

export function startOrder(id: string) {
  return client.post(`/production/orders/${id}/start`);
}

export function issueMaterials(orderId: string, data: any) {
  return client.post(`/production/orders/${orderId}/issues`, data);
}

export function confirmIssue(issueId: string) {
  return client.post(`/production/issues/${issueId}/confirm`);
}

export function updateStep(orderId: string, stepId: string, data: any) {
  return client.put(`/production/orders/${orderId}/steps/${stepId}`, data);
}

export function fetchReceipts(orderId: string) {
  return client.get(`/production/orders/${orderId}/receipts`);
}

export function receiveGoods(orderId: string, data: any) {
  return client.post(`/production/orders/${orderId}/receipts`, data);
}

export function fetchWages(params: any) {
  return client.get("/production/wages", { params });
}
