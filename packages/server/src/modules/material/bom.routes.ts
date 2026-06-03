import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { tenantMiddleware } from "../../middleware/tenant";
import { listBoms, createBom, getBomTree, addBomItem, removeBomItem } from "./bom.controller";

const router = Router();
router.use(authMiddleware, tenantMiddleware);

router.get("/", listBoms);
router.post("/", createBom);
router.get("/:id/tree", getBomTree);
router.post("/:id/items", addBomItem);
router.delete("/:id/items/:itemId", removeBomItem);

export default router;
