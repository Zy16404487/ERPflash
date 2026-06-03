import { Response } from "express";
import { z } from "zod";
import * as userService from "./user.service";
import { AuthRequest } from "../../middleware/auth";
import { success } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createUserSchema = z.object({
  username: z.string().min(2).max(50),
  password: z.string().min(6).max(100),
  realName: z.string().min(1).max(50),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  roleIds: z.array(z.string().uuid()).optional(),
});

const assignRolesSchema = z.object({
  roleIds: z.array(z.string().uuid()),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await userService.listUsers(req.companyId!, pagination);
  res.json({ success: true, ...result, message: "查询成功" });
}

export async function create(req: AuthRequest, res: Response) {
  const data = createUserSchema.parse(req.body);
  const user = await userService.createUser(req.companyId!, data);
  success(res, user, "用户创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const user = await userService.getUserById(req.companyId!, req.params.id);
  success(res, user);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createUserSchema.partial().parse(req.body);
  const user = await userService.updateUser(req.companyId!, req.params.id, data);
  success(res, user, "用户更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await userService.deleteUser(req.companyId!, req.params.id);
  success(res, null, "用户已删除");
}

export async function assignRoles(req: AuthRequest, res: Response) {
  const { roleIds } = assignRolesSchema.parse(req.body);
  await userService.assignRolesToUser(req.companyId!, req.params.id, roleIds);
  success(res, null, "角色分配成功");
}
