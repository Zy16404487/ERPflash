import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";
import { getBalances, getAlerts, exportBalancesExcel, exportBalancesByIds } from "./inventory.service";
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

router.get("/export", async (req: AuthRequest, res) => {
  const buffer = await exportBalancesExcel(req.companyId!, {
    materialId: req.query.materialId as string,
    warehouseId: req.query.warehouseId as string,
    keyword: req.query.keyword as string,
  });
  sendExcel(res, buffer);
});

router.post("/export-by-ids", async (req: AuthRequest, res) => {
  const { ids } = req.body;
  const buffer = await exportBalancesByIds(req.companyId!, ids || []);
  sendExcel(res, buffer);
});

function sendExcel(res: any, buffer: Buffer) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `库存明细_${dateStr}.xlsx`;
  const encodedFilename = encodeURIComponent(filename);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodedFilename}`);
  res.setHeader("Content-Length", buffer.length);
  res.send(buffer);
}

export default router;
