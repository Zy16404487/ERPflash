import { Response } from "express";
import { z } from "zod";
import * as financeService from "./finance.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createAccountSchema = z.object({
  code: z.string().min(1).max(30), name: z.string().min(1).max(200),
  parentId: z.string().uuid().optional(),
  accountType: z.enum(["asset", "liability", "equity", "income", "expense"]),
  direction: z.enum(["debit", "credit"]), isDetail: z.boolean().default(true),
});

const createVoucherSchema = z.object({
  voucherDate: z.string(), voucherType: z.enum(["receipt", "payment", "transfer"]).default("transfer"),
  sourceType: z.string().optional(), sourceId: z.string().optional(), remarks: z.string().optional(),
  items: z.array(z.object({
    accountId: z.string().uuid(), description: z.string().optional(),
    debitAmount: z.number().default(0), creditAmount: z.number().default(0),
    currency: z.string().length(3).default("CNY"), exchangeRate: z.number().default(1),
    businessPartnerId: z.string().uuid().optional(), materialId: z.string().uuid().optional(),
  })).min(2),
});

export async function listAccounts(req: AuthRequest, res: Response) {
  const accounts = await financeService.listAccounts(req.companyId!, req.query.accountType as string);
  success(res, accounts);
}

export async function createAccount(req: AuthRequest, res: Response) {
  success(res, await financeService.createAccount(req.companyId!, createAccountSchema.parse(req.body)), "科目创建成功");
}

export async function listVouchers(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await financeService.listVouchers(req.companyId!, pagination, {
    status: req.query.status as string, fiscalPeriod: req.query.fiscalPeriod as string,
  });
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
}

export async function createVoucher(req: AuthRequest, res: Response) {
  success(res, await financeService.createVoucher(req.companyId!, req.userId!, createVoucherSchema.parse(req.body)), "凭证创建成功");
}

export async function getVoucher(req: AuthRequest, res: Response) {
  success(res, await financeService.getVoucher(req.companyId!, req.params.id));
}

export async function postVoucher(req: AuthRequest, res: Response) {
  success(res, await financeService.postVoucher(req.companyId!, req.params.id, req.userId!), "凭证已过账");
}

export async function getAging(req: AuthRequest, res: Response) {
  const recordType = req.params.type as "AR" | "AP";
  if (!["AR", "AP"].includes(recordType)) {
    return res.status(400).json({ success: false, message: "类型无效" });
  }
  success(res, await financeService.getAgingReport(req.companyId!, recordType));
}

export async function getBalanceSheet(req: AuthRequest, res: Response) {
  const period = (req.query.period as string) || new Date().toISOString().slice(0, 7);
  success(res, await financeService.getBalanceSheet(req.companyId!, period));
}

export async function getIncomeStatement(req: AuthRequest, res: Response) {
  const period = (req.query.period as string) || new Date().toISOString().slice(0, 7);
  success(res, await financeService.getIncomeStatement(req.companyId!, period));
}

export async function getCashFlowStatement(req: AuthRequest, res: Response) {
  const period = (req.query.period as string) || new Date().toISOString().slice(0, 7);
  success(res, await financeService.getCashFlowStatement(req.companyId!, period));
}
