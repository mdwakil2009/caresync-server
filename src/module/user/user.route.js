
import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import { changeUserRole } from "./user.controller.js";

const router = express.Router();

// Admin only: change a user's role
router.patch("/:id/role", verifyToken, verifyRole("Admin"), changeUserRole);

export default router;
