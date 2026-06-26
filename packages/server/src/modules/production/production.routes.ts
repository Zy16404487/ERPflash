import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { listOrders, createOrder, getOrder, submitOrder, startOrder,
  issueMaterials, confirmIssue, updateStep, receiveGoods, listReceipts, getWages } from "./production.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/orders", listOrders);
router.post("/orders", createOrder);
router.get("/orders/:id", getOrder);
router.post("/orders/:id/submit", submitOrder);
router.post("/orders/:id/start", startOrder);
router.post("/orders/:id/issues", issueMaterials);
router.post("/issues/:id/confirm", confirmIssue);
router.put("/orders/:orderId/steps/:stepId", updateStep);
router.get("/orders/:id/receipts", listReceipts);
router.post("/orders/:id/receipts", receiveGoods);
router.get("/wages", getWages);

export default router;
