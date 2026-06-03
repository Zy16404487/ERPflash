import { Response } from "express";
import { z } from "zod";
import * as partnerService from "./partner.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createPartnerSchema = z.object({
  partnerType: z.enum(["customer", "supplier", "both"]),
  code: z.string().min(1).max(30),
  name: z.string().min(1).max(200),
  shortName: z.string().max(50).optional(),
  taxId: z.string().optional(),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  address: z.string().optional(),
  country: z.string().optional(),
  bankName: z.string().optional(),
  bankAccount: z.string().optional(),
  currency: z.string().length(3).default("CNY"),
  paymentTerms: z.string().optional(),
  creditLimit: z.number().optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const partnerType = req.query.partnerType as string;
  const result = await partnerService.listPartners(req.companyId!, pagination, partnerType);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function create(req: AuthRequest, res: Response) {
  const data = createPartnerSchema.parse(req.body);
  const partner = await partnerService.createPartner(req.companyId!, data);
  success(res, partner, "业务伙伴创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const partner = await partnerService.getPartnerById(req.companyId!, req.params.id);
  success(res, partner);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createPartnerSchema.partial().parse(req.body);
  const partner = await partnerService.updatePartner(req.companyId!, req.params.id, data);
  success(res, partner, "业务伙伴更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await partnerService.deletePartner(req.companyId!, req.params.id);
  success(res, null, "业务伙伴已删除");
}
