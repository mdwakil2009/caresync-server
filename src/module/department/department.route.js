import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";

import {
  getAllDepartments,
  addDepartment,
  editDepartment,
  toggleDepartmentStatus,
  removeDepartment,
} from "./department.controller.js";

const router = express.Router();

// Public - get all departments
router.get("/", getAllDepartments);

// Admin - create department
router.post(
  "/",
  verifyToken,
  verifyRole("Admin"),
  addDepartment,
);

// Admin - update department
router.patch(
  "/:id",
  verifyToken,
  verifyRole("Admin"),
  editDepartment,
);

// Admin - activate or deactivate department
router.patch(
  "/:id/status",
  verifyToken,
  verifyRole("Admin"),
  toggleDepartmentStatus,
);

// Admin - delete department
router.delete(
  "/:id",
  verifyToken,
  verifyRole("Admin"),
  removeDepartment,
);

export default router;