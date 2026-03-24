import { Router } from "express";
import { getHistory, getPeriodAnalysis, getSummaryStats } from "../controllers/statsController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/summary", requireAuth, getSummaryStats);
router.get("/history", requireAuth, getHistory);
router.get("/period-analysis", requireAuth, getPeriodAnalysis);

export default router;
