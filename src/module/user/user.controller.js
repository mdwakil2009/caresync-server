
import {
  countAdminUsers,
  findUserById,
  findAllUsersForAdmin,
  updateUserDoctorStatus,
  updateUserRole,
  updateUserProfile,
  updateUserAccountStatus,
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

export const updateMyProfile = async (req, res) => {
  try {
    const { name, phone, bio, image } = req.body;

    const profileData = {};

    if (typeof name === "string") {
      const trimmedName = name.trim();

      if (!trimmedName) {
        return res.status(400).json({
          success: false,
          message: "Name cannot be empty.",
        });
      }

      if (trimmedName.length > 100) {
        return res.status(400).json({
          success: false,
          message: "Name cannot exceed 100 characters.",
        });
      }

      profileData.name = trimmedName;
    }

    if (typeof phone === "string") {
      profileData.phone = phone.trim();
    }

    if (typeof bio === "string") {
      profileData.bio = bio.trim();
    }

    if (typeof image === "string") {
      profileData.image = image.trim();
    }

    if (Object.keys(profileData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid profile information provided.",
      });
    }

    const updatedUser = await updateUserProfile(req.user.id, profileData);

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: String(updatedUser._id),
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone || "",
        bio: updatedUser.bio || "",
        image: updatedUser.image || "",
      },
    });
  } catch (error) {
    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update profile.",
    });
  }
};

export const updateAccountStatus = async (req, res) => {
  try {
    const { accountStatus } = req.body;
    const targetId = req.params.id;

    if (!["active", "suspended"].includes(accountStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status.",
      });
    }

    const targetUser = await findUserById(targetId);

    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (normalizeRole(targetUser.role) === "Admin") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be suspended.",
      });
    }

    const updatedUser = await updateUserAccountStatus(
      targetId,
      accountStatus,
    );

    if (!updatedUser) {
      return res.status(500).json({
        success: false,
        message: "Failed to update account status.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Account ${accountStatus} successfully.`,
      user: {
        id: String(updatedUser._id),
        name: updatedUser.name,
        email: updatedUser.email,
        role: normalizeRole(updatedUser.role),
        accountStatus: updatedUser.accountStatus,
      },
    });
  } catch (error) {
    console.error("Account status update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update account status.",
    });
  }
};
export const getAllUsersForAdmin = async (req, res) => {
  try {
    const { search = "", role = "", status = "" } = req.query;

    const allowedRoles = ["User", "Operator", "Admin"];
    const allowedStatuses = ["active", "suspended"];

    if (role && !allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role filter.",
      });
    }

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status filter.",
      });
    }

    const users = await findAllUsersForAdmin({
      search: typeof search === "string" ? search : "",
      role,
      status,
    });

    const formattedUsers = users.map((user) => ({
      id: String(user._id),
      name: user.name || "Unknown User",
      email: user.email || "",
      image: user.image || "",
      role: normalizeRole(user.role),
      status: user.accountStatus || "active",
      doctorStatus: user.doctorStatus || null,
      createdAt: user.createdAt || null,
    }));

    return res.status(200).json({
      success: true,
      message: "Users retrieved successfully.",
      users: formattedUsers,
    });
  } catch (error) {
    console.error("Get all users error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve users.",
    });
  }
};