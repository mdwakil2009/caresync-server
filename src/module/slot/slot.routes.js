import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  createDoctorSlot,
  getOwnDoctorSlots,
  getDoctorAvailableSlots,
  getSlotById,
  updateDoctorSlot,
  deleteDoctorSlot,
} from "./slot.controller.js";
const router = express.Router();

// POST /api/slots - Operator only
router.post("/", verifyToken, verifyRole("Operator"), createDoctorSlot);

// GET /api/slots - Operator only
router.get("/", verifyToken, verifyRole("Operator"), getOwnDoctorSlots);
// PATCH /api/slots/:id - Operator only
router.patch("/:id", verifyToken, verifyRole("Operator"), updateDoctorSlot);

// DELETE /api/slots/:id - Operator only
router.delete("/:id", verifyToken, verifyRole("Operator"), deleteDoctorSlot);

// GET /api/slots/doctor/:doctorId - Public
router.get("/doctor/:doctorId", getDoctorAvailableSlots);
// GET /api/slots/:id - Public
router.get("/:id", getSlotById);

export default router;
