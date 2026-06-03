import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { list, create, getById, print } from "./export.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/", list);
router.post("/", create);
router.get("/:id", getById);
router.get("/:id/print", print);

export default router;
