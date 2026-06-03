import client from "./client";

export function fetchOrders(params: any) {
  return client.get("/purchase/orders", { params });
}

export function createOrder(data: any) {
  return client.post("/purchase/orders", data);
}

export function getOrder(id: string) {
  return client.get(`/purchase/orders/${id}`);
}

export function updateOrder(id: string, data: any) {
  return client.put(`/purchase/orders/${id}`, data);
}

export function submitOrder(id: string) {
  return client.post(`/purchase/orders/${id}/submit`);
}

export function cancelOrder(id: string) {
  return client.post(`/purchase/orders/${id}/cancel`);
}

export function createReceipt(orderId: string, data: any) {
  return client.post(`/purchase/orders/${orderId}/receipts`, data);
}

export function confirmReceipt(receiptId: string) {
  return client.post(`/purchase/receipts/${receiptId}/confirm`);
}
