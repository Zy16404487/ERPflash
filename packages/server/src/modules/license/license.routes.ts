import { Router } from "express";
import { authenticate, requireSuperAdmin } from "../../middleware/auth";
import * as ctrl from "./license.controller";

const router = Router();

// 所有许可证接口需要登录
router.use(authenticate);

// 查看许可证状态（所有已登录用户）
router.get("/status", ctrl.getStatus);

// 查看套餐计划（所有已登录用户）
router.get("/plans", ctrl.getPlans);

// 以下操作需要超级管理员权限
router.post("/activate", requireSuperAdmin, ctrl.activate);
router.post("/renew", requireSuperAdmin, ctrl.renew);
router.get("/audit-logs", requireSuperAdmin, ctrl.getAuditLogs);

export default router;
