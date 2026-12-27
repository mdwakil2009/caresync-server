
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
  getDoctorsByAdminStatus,
  getAllDoctorsForAdmin,
  updateDoctorVerification,
} from "./doctor.controller.js";

const router = express.Router();

// Public - approved doctor list
router.get("/", getApprovedDoctors);

// Public - approved doctor details
router.get("/details/:id", getDoctorById);

// Operator - own profile
router.get(
  "/profile",
  verifyToken,
  verifyRole("Operator"),
  getOwnDoctorProfile,
);

router.patch(
  "/profile",
  verifyToken,
  verifyRole("Operator"),
  updateOwnDoctorProfile,
);

// User - doctor registration
router.post(
  "/register",
  verifyToken,
  verifyRole("User"),
  registerDoctor,
);

// Admin - doctor applications by status
router.get(
  "/admin",
  verifyToken,
  verifyRole("Admin"),
  getDoctorsByAdminStatus,
);

// Admin - pending doctor applications
router.get(
  "/pending",
  verifyToken,
  verifyRole("Admin"),
  getPendingDoctors,
);

// Admin - individual doctor application
router.get(
  "/:id",
  verifyToken,
  verifyRole("Admin"),
  getDoctorApplication,
);

// Admin - approve doctor
router.patch(
  "/:id/approve",
  verifyToken,
  verifyRole("Admin"),
  approveDoctor,
);

// Admin - reject doctor
router.patch(
  "/:id/reject",
  verifyToken,
  verifyRole("Admin"),
  rejectDoctor,
);
// Admin - manage all doctors
router.get(
  "/admin/manage",
  verifyToken,
  verifyRole("Admin"),
  getAllDoctorsForAdmin,
);
// Admin - enable or disable doctor verification badge
router.patch(
  "/admin/:id/verification",
  verifyToken,
  verifyRole("Admin"),
  updateDoctorVerification,
);
export default router;
