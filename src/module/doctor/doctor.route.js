
import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  approveDoctor,
  getApprovedDoctors,
  getDoctorApplication,
  getDoctorById,
  getOwnDoctorProfile,
  getPendingDoctors,
  registerDoctor,
  rejectDoctor,
  updateOwnDoctorProfile,
} from "./doctor.controller.js";

const router = express.Router();

// Public - approved doctor list
router.get("/", getApprovedDoctors);

// Public - approved doctor details
router.get("/details/:id", getDoctorById);

// Operator - own profile
router.get("/profile", verifyToken, verifyRole("Operator"), getOwnDoctorProfile);

router.patch(
  "/profile",
  verifyToken,
  verifyRole("Operator"),
  updateOwnDoctorProfile,
);

// User - doctor registration
router.post("/register", verifyToken, verifyRole("User"), registerDoctor);

// Admin routes
router.get("/pending", verifyToken, verifyRole("Admin"), getPendingDoctors);
router.get("/:id", verifyToken, verifyRole("Admin"), getDoctorApplication);
router.patch("/:id/approve", verifyToken, verifyRole("Admin"), approveDoctor);
router.patch("/:id/reject", verifyToken, verifyRole("Admin"), rejectDoctor);

export default router;
