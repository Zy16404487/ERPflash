import client from "./client";

export function fetchOrders(params: any) {
  return client.get("/sales/orders", { params });
}

export function createOrder(data: any) {
  return client.post("/sales/orders", data);
}

export function getOrder(id: string) {
  return client.get(`/sales/orders/${id}`);
}

export function updateOrder(id: string, data: any) {
  return client.put(`/sales/orders/${id}`, data);
}

export function submitOrder(id: string) {
  return client.post(`/sales/orders/${id}/submit`);
}

export function cancelOrder(id: string) {
  return client.post(`/sales/orders/${id}/cancel`);
}

export function createDelivery(orderId: string, data: any) {
  return client.post(`/sales/orders/${orderId}/deliveries`, data);
}

export function confirmDelivery(deliveryId: string) {
  return client.post(`/sales/deliveries/${deliveryId}/confirm`);
}
