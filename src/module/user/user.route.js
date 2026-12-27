import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  changeUserRole,
  updateMyProfile,
  updateAccountStatus,
  getAllUsersForAdmin,
} from "./user.controller.js";

const router = express.Router();

// Logged-in user: update own profile
router.patch("/me/profile", verifyToken, updateMyProfile);

// Admin only: change a user's role
router.patch("/:id/role", verifyToken, verifyRole("Admin"), changeUserRole);
// Admin only: suspend or reactivate a user account
router.patch(
  "/:id/status",
  verifyToken,
  verifyRole("Admin"),
  updateAccountStatus,
);
// Admin only: get all registered users
router.get(
  "/admin/manage",
  verifyToken,
  verifyRole("Admin"),
  getAllUsersForAdmin,
);
export default router;