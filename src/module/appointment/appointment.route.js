
import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  createPatientAppointment,
  getMyAppointments,
  createStripeCheckoutSession,
  cancelPatientAppointment,
} from "./appointment.controller.js";

const router = express.Router();

// Patient booking
router.post("/", verifyToken, verifyRole("User"), createPatientAppointment);

// Get logged-in patient's appointments
router.get("/my", verifyToken, verifyRole("User"), getMyAppointments);

// Create Stripe Checkout Session
router.post(
  "/checkout",
  verifyToken,
  verifyRole("User"),
  createStripeCheckoutSession,
);

// Cancel patient appointment
router.post(
  "/cancel",
  verifyToken,
  verifyRole("User"),
  cancelPatientAppointment,
);

export default router;
