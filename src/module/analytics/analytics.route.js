
import express from "express";

import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import { getAdminAnalytics } from "./analytics.controller.js";

const router = express.Router();

// Admin analytics
router.get(
  "/admin",
  verifyToken,
  verifyRole("Admin"),
  getAdminAnalytics,
);

export default router;
