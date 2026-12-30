
import express from "express";

import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";

import {
  getAdminAnalytics,
  getPublicAnalytics,
} from "./analytics.controller.js";

const router = express.Router();

// Public Analytics - Homepage Trust Metrics
router.get("/public", getPublicAnalytics);

// Admin Analytics - Protected
router.get(
  "/admin",
  verifyToken,
  verifyRole("Admin"),
  getAdminAnalytics
);

export default router;
