import client from "./client";

export function fetchSyncLogs() {
  return client.get("/kingdee/logs");
}

export function syncAccounts() {
  return client.post("/kingdee/sync/accounts");
}

export function syncVouchers(startDate?: string, endDate?: string) {
  return client.post("/kingdee/sync/vouchers", { startDate, endDate });
}

export function syncPartners() {
  return client.post("/kingdee/sync/partners");
}

export function syncArAp(startDate?: string, endDate?: string) {
  return client.post("/kingdee/sync/arap", { startDate, endDate });
}
