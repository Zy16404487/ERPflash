import { Response } from "express";
import { z } from "zod";
import * as approvalService from "./approval.service";
import { AuthRequest } from "../../middleware/auth";
import { success } from "../../common/response";

export async function pending(req: AuthRequest, res: Response) {
  const list = await approvalService.getPendingApprovals(req.companyId!, req.userId!);
  success(res, list);
}

export async function approve(req: AuthRequest, res: Response) {
  const { comment } = z.object({ comment: z.string().optional() }).parse(req.body);
  const result = await approvalService.approve(req.companyId!, req.params.recordId, req.userId!, comment);
  success(res, result, "审批通过");
}

export async function reject(req: AuthRequest, res: Response) {
  const { comment } = z.object({ comment: z.string().optional() }).parse(req.body);
  const result = await approvalService.reject(req.companyId!, req.params.recordId, req.userId!, comment);
  success(res, result, "已驳回");
}

export async function returnBack(req: AuthRequest, res: Response) {
  const { comment } = z.object({ comment: z.string().optional() }).parse(req.body);
  const result = await approvalService.returnStep(req.companyId!, req.params.recordId, req.userId!, comment);
  success(res, result, "已退回");
}
