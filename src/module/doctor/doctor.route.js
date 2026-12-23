
import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { registerDoctor } from "./doctor.controller.js";

const router = express.Router();

// Doctor registration route
router.post("/register", verifyToken, registerDoctor);

export default router;
