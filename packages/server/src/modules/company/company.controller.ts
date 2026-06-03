import { Response } from "express";
import { z } from "zod";
import * as companyService from "./company.service";
import { AuthRequest } from "../../middleware/auth";
import { success, fail } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createCompanySchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(200),
  shortName: z.string().max(50).optional(),
  taxId: z.string().max(50).optional(),
  accountingStandard: z.string().default("cn_gaap"),
  currency: z.string().length(3).default("CNY"),
  baseCurrency: z.string().length(3).default("CNY"),
  address: z.string().optional(),
  phone: z.string().optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await companyService.listCompanies(pagination);
  res.json({ success: true, ...result, message: "查询成功" });
}

export async function create(req: AuthRequest, res: Response) {
  const data = createCompanySchema.parse(req.body);
  const company = await companyService.createCompany(data);
  success(res, company, "公司创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const company = await companyService.getCompanyById(req.params.id);
  success(res, company);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createCompanySchema.partial().parse(req.body);
  const company = await companyService.updateCompany(req.params.id, data);
  success(res, company, "公司更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await companyService.deleteCompany(req.params.id);
  success(res, null, "公司已删除");
}
