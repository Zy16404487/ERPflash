import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { listOrders, createOrder, getOrder, submitOrder, issueMaterials, confirmIssue,
  receiveGoods, confirmReturn, createQC, getSupplierInventory } from "./outsource.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/orders", listOrders);
router.post("/orders", createOrder);
router.get("/orders/:id", getOrder);
router.post("/orders/:id/submit", submitOrder);
router.post("/orders/:id/issues", issueMaterials);
router.post("/issues/:id/confirm", confirmIssue);
router.post("/orders/:id/returns", receiveGoods);
router.post("/returns/:id/confirm", confirmReturn);
router.post("/returns/:id/qc", createQC);
router.get("/supplier-inventory/:supplierId", getSupplierInventory);

export default router;
