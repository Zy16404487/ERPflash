import client from "./client";

export function fetchPending() {
  return client.get("/approval/pending");
}

export function approve(recordId: string, comment?: string) {
  return client.post(`/approval/${recordId}/approve`, { comment });
}

export function reject(recordId: string, comment?: string) {
  return client.post(`/approval/${recordId}/reject`, { comment });
}

export function returnBack(recordId: string, comment?: string) {
  return client.post(`/approval/${recordId}/return`, { comment });
}
