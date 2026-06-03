import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import {
  listOrders, createOrder, getOrder, updateOrder, submitOrder, cancelOrder,
  createReceipt, confirmReceipt, createReturn, confirmReturn,
} from "./purchase.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/orders", listOrders);
router.post("/orders", createOrder);
router.get("/orders/:id", getOrder);
router.put("/orders/:id", updateOrder);
router.post("/orders/:id/submit", submitOrder);
router.post("/orders/:id/cancel", cancelOrder);
router.post("/orders/:id/receipts", createReceipt);
router.post("/receipts/:id/confirm", confirmReceipt);
router.post("/receipts/:id/returns", createReturn);
router.post("/returns/:id/confirm", confirmReturn);

export default router;
