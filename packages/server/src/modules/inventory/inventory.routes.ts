import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";
import { getBalances, getAlerts } from "./inventory.service";
import type { AuthRequest } from "../../middleware/auth";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/balances", async (req: AuthRequest, res) => {
  const pagination = parsePagination(req);
  const result = await getBalances(req.companyId!, {
    materialId: req.query.materialId as string,
    warehouseId: req.query.warehouseId as string,
    keyword: req.query.keyword as string,
  }, { page: pagination.page, pageSize: pagination.pageSize });
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
});

router.get("/alerts", async (req: AuthRequest, res) => {
  const alerts = await getAlerts(req.companyId!);
  success(res, alerts);
});

export default router;
