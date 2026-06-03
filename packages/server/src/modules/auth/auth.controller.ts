import { Request, Response } from "express";
import { z } from "zod";
import * as authService from "./auth.service";
import { AuthRequest } from "../../middleware/auth";

const loginSchema = z.object({
  companyCode: z.string().min(1),
  username: z.string().min(1),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.parse(req.body);
  const result = await authService.login(parsed.companyCode, parsed.username, parsed.password);
  res.json({ success: true, data: result, message: "登录成功" });
}

export async function refresh(req: Request, res: Response) {
  const parsed = refreshSchema.parse(req.body);
  const result = await authService.refreshToken(parsed.refreshToken);
  res.json({ success: true, data: result, message: "令牌已刷新" });
}

export async function me(req: Request, res: Response) {
  const authReq = req as AuthRequest;
  const user = await authService.getCurrentUser(authReq.userId!);
  res.json({ success: true, data: user, message: "查询成功" });
}
