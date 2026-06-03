import { Router } from "express";
import { authMiddleware } from "../../middleware/auth";
import { getStats } from "./dashboard.controller";

const router = Router();
router.use(authMiddleware);
router.get("/stats", getStats);

export default router;
