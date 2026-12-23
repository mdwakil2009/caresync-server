
import { jwtVerify, createRemoteJWKSet } from "jose";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";

const authURL = process.env.CLIENT_URL;

const JWKS = createRemoteJWKSet(
  new URL(`${authURL}/api/auth/jwks`),
);

// Role names used across the whole project. Anything else is treated as "User".
// Matching is case-insensitive so a hand-edited value like "admin" or
// "OPERATOR" still maps to the canonical spelling instead of silently
// demoting the user to "User".
const ALLOWED_ROLES = ["User", "Operator", "Admin"];

const normalizeRole = (role) => {
  if (typeof role !== "string") return "User";

  return (
    ALLOWED_ROLES.find(
      (allowed) => allowed.toLowerCase() === role.trim().toLowerCase(),
    ) || "User"
  );
};

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return value;
  }
};

export const verifyToken = async (req, res, next) => {
  let payload;

  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. JWT token is required.",
      });
    }

    const token = authHeader.split(" ")[1];

    ({ payload } = await jwtVerify(token, JWKS, {
      issuer: authURL,
      audience: authURL,
    }));

    if (!payload.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }
  } catch (error) {
    console.error("JWT verification failed:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }

  try {
    const db = getDB();

    const user = await db
      .collection("user")
      .findOne({ _id: toObjectId(payload.sub) });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    req.user = {
      id: payload.sub,
      email: user.email || payload.email,
      role: normalizeRole(user.role),
    };

    next();
  } catch (error) {
    console.error("Authentication lookup failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "Authentication check failed.",
    });
  }
};
