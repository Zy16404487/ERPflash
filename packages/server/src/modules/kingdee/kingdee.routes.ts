import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { syncAccounts, syncVouchers, syncPartners, syncArAp, listSyncLogs } from "./kingdee.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/logs", listSyncLogs);
router.post("/sync/accounts", syncAccounts);
router.post("/sync/vouchers", syncVouchers);
router.post("/sync/partners", syncPartners);
router.post("/sync/arap", syncArAp);

export default router;
