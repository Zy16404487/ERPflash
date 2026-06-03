import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { createBatch, importRecords, applyBatch, listBatches, getBatchErrors } from "./migration.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/batches", listBatches);
router.post("/batches", createBatch);
router.post("/batches/:id/import", importRecords);
router.post("/batches/:id/apply", applyBatch);
router.get("/batches/:id/errors", getBatchErrors);

export default router;
