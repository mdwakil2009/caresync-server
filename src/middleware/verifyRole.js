
import { getDB } from "../config/db.js";

export const verifyRole = (...allowedRoles) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. Please login first.",
      });
    }

    const role = req.user.role;

    console.log("ROLE DEBUG:", {
      userId: req.user.id,
      role: role,
      allowedRoles,
    });

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden. You do not have permission.",
      });
    }

    if (role === "Operator") {
      try {
        const doctor = await getDB()
          .collection("doctors")
          .findOne({ userId: req.user.id });

        console.log("DOCTOR DEBUG:", {
          found: !!doctor,
          status: doctor?.status,
          isVerified: doctor?.isVerified,
        });

        if (!doctor || doctor.status !== "approved") {
          return res.status(403).json({
            success: false,
            message:
              "Forbidden. Your doctor application is not approved yet.",
          });
        }
      } catch (error) {
        console.error("Role verification failed:", error.message);

        return res.status(500).json({
          success: false,
          message: "Permission check failed.",
        });
      }
    }

    next();
  };
};
