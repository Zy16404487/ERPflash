import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { list, create, getById, update, remove, getStock, setStock } from "./material.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/", list);
router.post("/", create);
router.get("/:id", getById);
router.put("/:id", update);
router.delete("/:id", remove);
router.get("/:id/stock", getStock);
router.put("/:id/stock", setStock);

export default router;
