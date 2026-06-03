import { Response } from "express";
import { AuthRequest } from "../../middleware/auth";
import { success } from "../../common/response";
import * as dashboardService from "./dashboard.service";

export async function getStats(req: AuthRequest, res: Response) {
  const stats = await dashboardService.getStats(req.companyId!);
  success(res, stats, "统计信息获取成功");
}
