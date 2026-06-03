import { Response } from "express";
import { z } from "zod";
import * as employeeService from "./employee.service";
import { AuthRequest } from "../../middleware/auth";
import { success, paginated } from "../../common/response";
import { parsePagination } from "../../common/pagination";

const createEmployeeSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(50),
  department: z.string().optional(),
  position: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  hireDate: z.string().optional(),
  userId: z.string().uuid().optional(),
});

export async function list(req: AuthRequest, res: Response) {
  const pagination = parsePagination(req);
  const result = await employeeService.listEmployees(req.companyId!, pagination);
  const { data, meta } = result;
  paginated(res, data, meta.total, meta.page, meta.pageSize);
}

export async function create(req: AuthRequest, res: Response) {
  const data = createEmployeeSchema.parse(req.body);
  const emp = await employeeService.createEmployee(req.companyId!, data);
  success(res, emp, "员工创建成功");
}

export async function getById(req: AuthRequest, res: Response) {
  const emp = await employeeService.getEmployeeById(req.companyId!, req.params.id);
  success(res, emp);
}

export async function update(req: AuthRequest, res: Response) {
  const data = createEmployeeSchema.partial().parse(req.body);
  const emp = await employeeService.updateEmployee(req.companyId!, req.params.id, data);
  success(res, emp, "员工更新成功");
}

export async function remove(req: AuthRequest, res: Response) {
  await employeeService.deleteEmployee(req.companyId!, req.params.id);
  success(res, null, "员工已删除");
}
