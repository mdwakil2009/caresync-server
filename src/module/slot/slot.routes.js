
import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  createDoctorSlot,
  getOwnDoctorSlots,
} from "./slot.controller.js";

const router = express.Router();

// POST /api/slots - Operator only
router.post(
  "/",
  verifyToken,
  verifyRole("Operator"),
  createDoctorSlot,
);
// GET /api/slots - Operator only
router.get(
  "/",
  verifyToken,
  verifyRole("Operator"),
  getOwnDoctorSlots,
);
export default router;
