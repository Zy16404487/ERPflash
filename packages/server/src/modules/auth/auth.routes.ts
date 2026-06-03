import { Router } from "express";
import { login, refresh, me } from "./auth.controller";
import { authMiddleware } from "../../middleware/auth";

const router = Router();

router.post("/login", login);
router.post("/refresh", refresh);
router.get("/me", authMiddleware, me);

export default router;
