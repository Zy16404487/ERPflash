import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { list, create, getById, update, remove } from "./warehouse.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/", list);
router.post("/", create);
router.get("/:id", getById);
router.put("/:id", update);
router.delete("/:id", remove);

export default router;
