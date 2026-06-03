import client from "./client";

export function fetchBatches() {
  return client.get("/migration/batches");
}

export function createBatch(module: string) {
  return client.post("/migration/batches", { module });
}

export function importRecords(batchId: string, records: any[]) {
  return client.post(`/migration/batches/${batchId}/import`, { records });
}

export function applyBatch(batchId: string) {
  return client.post(`/migration/batches/${batchId}/apply`);
}

export function fetchBatchErrors(batchId: string) {
  return client.get(`/migration/batches/${batchId}/errors`);
}
