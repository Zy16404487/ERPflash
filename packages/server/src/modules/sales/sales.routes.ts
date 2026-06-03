import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { listOrders, createOrder, getOrder, updateOrder, submitOrder, cancelOrder,
  createDelivery, confirmDelivery } from "./sales.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/orders", listOrders);
router.post("/orders", createOrder);
router.get("/orders/:id", getOrder);
router.put("/orders/:id", updateOrder);
router.post("/orders/:id/submit", submitOrder);
router.post("/orders/:id/cancel", cancelOrder);
router.post("/orders/:id/deliveries", createDelivery);
router.post("/deliveries/:id/confirm", confirmDelivery);

export default router;
