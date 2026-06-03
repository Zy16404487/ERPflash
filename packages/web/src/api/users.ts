import client from "./client";

export function fetchUsers(params: any) {
  return client.get("/users", { params });
}

export function createUser(data: any) {
  return client.post("/users", data);
}

export function updateUser(id: string, data: any) {
  return client.put(`/users/${id}`, data);
}

export function deleteUser(id: string) {
  return client.delete(`/users/${id}`);
}

export function assignRoles(id: string, roleIds: string[]) {
  return client.post(`/users/${id}/roles`, { roleIds });
}
