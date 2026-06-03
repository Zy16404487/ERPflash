import client from "./client";

export function fetchPartners(params: any) {
  return client.get("/partners", { params });
}

export function createPartner(data: any) {
  return client.post("/partners", data);
}

export function updatePartner(id: string, data: any) {
  return client.put(`/partners/${id}`, data);
}

export function deletePartner(id: string) {
  return client.delete(`/partners/${id}`);
}
