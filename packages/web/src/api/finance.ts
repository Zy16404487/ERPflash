import client from "./client";

export function fetchAccounts(params?: any) {
  return client.get("/finance/accounts", { params });
}

export function createAccount(data: any) {
  return client.post("/finance/accounts", data);
}

export function fetchVouchers(params: any) {
  return client.get("/finance/vouchers", { params });
}

export function createVoucher(data: any) {
  return client.post("/finance/vouchers", data);
}

export function getVoucher(id: string) {
  return client.get(`/finance/vouchers/${id}`);
}

export function postVoucher(id: string) {
  return client.post(`/finance/vouchers/${id}/post`);
}

export function fetchAging(type: "AR" | "AP") {
  return client.get(`/finance/aging/${type}`);
}

export function fetchBalanceSheet(period?: string) {
  return client.get("/finance/reports/balance-sheet", { params: { period } });
}

export function fetchIncomeStatement(period?: string) {
  return client.get("/finance/reports/income-statement", { params: { period } });
}

export function fetchCashFlowStatement(period?: string) {
  return client.get("/finance/reports/cash-flow", { params: { period } });
}
