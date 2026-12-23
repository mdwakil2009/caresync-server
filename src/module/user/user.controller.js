
import {
  countAdminUsers,
  findUserById,
  updateUserDoctorStatus,
  updateUserRole,
} from "./user.model.js";
import { findDoctorByUserId } from "../doctor/doctor.model.js";

const ALLOWED_ROLES = ["User", "Operator", "Admin"];

// Case-insensitive: "admin"/"Admin"/"ADMIN" all map to the canonical "Admin".
const normalizeRole = (role) => {
  if (typeof role !== "string") return "User";

  return (
    ALLOWED_ROLES.find(
      (allowed) => allowed.toLowerCase() === role.trim().toLowerCase(),
    ) || "User"
  );
};

export const changeUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const targetId = req.params.id;

    // Accepts any casing ("admin", "ADMIN", ...) but only the three known
    // roles ever pass validation.
    const nextRole =
      typeof role === "string"
        ? ALLOWED_ROLES.find(
            (allowed) => allowed.toLowerCase() === role.trim().toLowerCase(),
          )
        : undefined;

    if (!nextRole) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. Allowed roles: User, Operator, Admin.",
      });
    }

    const targetUser = await findUserById(targetId);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const currentRole = normalizeRole(targetUser.role);

    // Never allow the platform to end up without an Admin.
    if (currentRole === "Admin" && nextRole !== "Admin") {
      const adminCount = await countAdminUsers();

      if (adminCount <= 1) {
        return res.status(409).json({
          success: false,
          message: "Cannot change the role of the last Admin account.",
        });
      }
    }

    // Operator can only be granted through an approved doctor application.
    if (nextRole === "Operator") {
      const doctor = await findDoctorByUserId(String(targetUser._id));

      if (!doctor || doctor.status !== "approved") {
        return res.status(403).json({
          success: false,
          message:
            "Forbidden. Operator role requires an approved doctor application.",
        });
      }
    }

    const updatedUser = await updateUserRole(targetId, nextRole);

    if (!updatedUser) {
      return res.status(500).json({
        success: false,
        message: "Failed to update user role.",
      });
    }

    if (nextRole === "Operator") {
      await updateUserDoctorStatus(targetId, "approved");
    }

    return res.status(200).json({
      success: true,
      message: `Role updated to ${nextRole}.`,
      user: {
        id: String(updatedUser._id),
        name: updatedUser.name,
        email: updatedUser.email,
        role: normalizeRole(updatedUser.role),
      },
    });
  } catch (error) {
    console.error("Role update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update user role.",
    });
  }
};
