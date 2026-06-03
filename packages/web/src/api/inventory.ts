import client from "./client";

export function fetchBalances(params: any) {
  return client.get("/inventory/balances", { params });
}

export function fetchAlerts() {
  return client.get("/inventory/alerts");
}
