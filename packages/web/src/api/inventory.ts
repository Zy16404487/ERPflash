import client from "./client";

export function fetchBalances(params: any) {
  return client.get("/inventory/balances", { params });
}

export function fetchAlerts() {
  return client.get("/inventory/alerts");
}

export function exportBalances(params: any) {
  return client.get("/inventory/export", { params, responseType: "blob" });
}

export function exportBalancesByIds(ids: string[]) {
  return client.post("/inventory/export-by-ids", { ids }, { responseType: "blob" });
}
