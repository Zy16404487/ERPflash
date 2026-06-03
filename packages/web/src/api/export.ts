import client from "./client";

export function fetchDocuments(params: any) {
  return client.get("/export", { params });
}

export function createDocument(data: any) {
  return client.post("/export", data);
}

export function getDocument(id: string) {
  return client.get(`/export/${id}`);
}

export function getPrintData(id: string) {
  return client.get(`/export/${id}/print`);
}
