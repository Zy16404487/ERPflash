import { Response } from "express";
import { z } from "zod";
import * as exportService from "./export.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createExportDocSchema = z.object({
  soId: z.string().uuid().optional(),
  docType: z.enum(["commercial_invoice", "packing_list", "customs_declaration", "certificate_of_origin"]),
  docDate: z.string(), language: z.enum(["cn", "en", "bilingual"]).default("bilingual"),
  currency: z.enum(["CNY", "USD", "EUR"]), exchangeRate: z.number().positive(),
  totalAmountCny: z.number().optional(), totalAmountUsd: z.number().optional(),
  totalAmountEur: z.number().optional(), pbocRate: z.number().optional(),
  shippingMarks: z.string().optional(), containerNo: z.string().optional(),
  sealNo: z.string().optional(), portOfLoading: z.string().optional(),
  portOfDischarge: z.string().optional(), vessel: z.string().optional(),
  voyageNo: z.string().optional(),
  items: z.array(z.object({
    materialId: z.string().uuid(),
    descriptionCn: z.string().min(1), descriptionEn: z.string().min(1),
    quantity: z.number().positive(), unitPrice: z.number().min(0),
    hsCode: z.string().min(1),
    netWeight: z.number().optional(), grossWeight: z.number().optional(),
    packageType: z.string().optional(), packageQty: z.number().int().optional(),
    lengthCm: z.number().optional(), widthCm: z.number().optional(), heightCm: z.number().optional(),
  })).optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await exportService.listDocuments(req.companyId!, pagination);
  paginated(res, result.data, result.meta.total, result.meta.page, result.meta.pageSize);
}

export async function create(req: AuthRequest, res: Response) {
  const data = createExportDocSchema.parse(req.body);
  success(res, await exportService.createDocument(req.companyId!, data), "出口单据创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  success(res, await exportService.getDocument(req.companyId!, req.params.id));
}

export async function print(req: AuthRequest, res: Response) {
  success(res, await exportService.getPrintData(req.companyId!, req.params.id));
}
