import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { listAccounts, createAccount, listVouchers, createVoucher, getVoucher, postVoucher,
  getAging, getBalanceSheet, getIncomeStatement, getCashFlowStatement } from "./finance.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/accounts", listAccounts);
router.post("/accounts", createAccount);
router.get("/vouchers", listVouchers);
router.post("/vouchers", createVoucher);
router.get("/vouchers/:id", getVoucher);
router.post("/vouchers/:id/post", postVoucher);
router.get("/aging/:type", getAging);
router.get("/reports/balance-sheet", getBalanceSheet);
router.get("/reports/income-statement", getIncomeStatement);
router.get("/reports/cash-flow", getCashFlowStatement);

export default router;
