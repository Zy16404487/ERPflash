import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { pending, approve, reject, returnBack } from "./approval.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/pending", pending);
router.post("/:recordId/approve", approve);
router.post("/:recordId/reject", reject);
router.post("/:recordId/return", returnBack);

export default router;
