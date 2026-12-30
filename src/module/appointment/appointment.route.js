import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";
import {
  createPatientAppointment,
  getMyAppointments,
  getMyPaymentHistory,
  createStripeCheckoutSession,
  getCheckoutAppointment,
  cancelPatientAppointment,
  getMyPatients,
  getOperatorAnalyticsData,
  getAllAppointmentsForAdmin,
  getAllPaymentsForAdmin,
  markAppointmentCompleted,
} from "./appointment.controller.js";

const router = express.Router();

// Patient booking
router.post("/", verifyToken, verifyRole("User"), createPatientAppointment);

// Get logged-in patient's appointments
router.get("/my", verifyToken, verifyRole("User"), getMyAppointments);
router.get("/test-payment", (req, res) => {
  res.status(200).json({ message: "Payment test route working" });
});
// Create Stripe Checkout Session
router.post(
  "/checkout",
  verifyToken,
  verifyRole("User"),
  createStripeCheckoutSession,
);

// Backend-verified payment/appointment status for the success page
router.get(
  "/checkout-session/:sessionId",
  verifyToken,
  verifyRole("User"),
  getCheckoutAppointment,
);

// Cancel patient appointment
router.post(
  "/cancel",
  verifyToken,
  verifyRole("User"),
  cancelPatientAppointment,
);
// Get logged-in patient's payment history
router.get(
  "/my/payments",
  verifyToken,
  verifyRole("User"),
  getMyPaymentHistory,
);

// Get logged-in doctor's patients
router.get("/my-patients", verifyToken, verifyRole("Operator"), getMyPatients);

// Operator: mark a confirmed appointment as completed
router.patch(
  "/:id/complete",
  verifyToken,
  verifyRole("Operator"),
  markAppointmentCompleted,
);
// Get logged-in doctor's earnings and analytics
router.get(
  "/analytics/operator",
  verifyToken,
  verifyRole("Operator"),
  getOperatorAnalyticsData,
);
// Admin: Get all platform appointments
router.get(
  "/admin/all",
  verifyToken,
  verifyRole("Admin"),
  getAllAppointmentsForAdmin,
);

// Admin: Get all payment transactions
router.get(
  "/admin/payments",
  verifyToken,
  verifyRole("Admin"),
  getAllPaymentsForAdmin,
);
export default router;
