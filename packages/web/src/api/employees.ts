import client from "./client";

export function fetchEmployees(params: any) {
  return client.get("/employees", { params });
}

export function createEmployee(data: any) {
  return client.post("/employees", data);
}

export function updateEmployee(id: string, data: any) {
  return client.put(`/employees/${id}`, data);
}

export function deleteEmployee(id: string) {
  return client.delete(`/employees/${id}`);
}
