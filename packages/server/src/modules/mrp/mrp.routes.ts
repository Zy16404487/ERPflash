import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { calculateMrp, generatePo, autoCreateMo, previewBom } from "./mrp.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.post("/calculate", calculateMrp);
router.post("/generate-po", generatePo);
router.post("/auto-create-mo", autoCreateMo);
router.post("/preview-bom", previewBom);

export default router;
