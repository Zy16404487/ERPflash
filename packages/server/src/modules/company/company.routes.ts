import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { list, create, getById, update, remove } from "./company.controller";

const router = Router();

router.get("/", authMiddleware, list);
router.post("/", authMiddleware, create);
router.get("/:id", authMiddleware, getById);
router.put("/:id", authMiddleware, update);
router.delete("/:id", authMiddleware, remove);

export default router;
