
import express from "express";
import cors from "cors";
import { databaseMiddleware } from "./middleware/databaseMiddleware.js";

// Route Imports
import doctorRoutes from "./module/doctor/doctor.route.js";
import userRoutes from "./module/user/user.route.js";
import slotRoutes from "./module/slot/slot.routes.js";
import appointmentRoutes from "./module/appointment/appointment.route.js";
import analyticsRoutes from "./module/analytics/analytics.route.js";
import departmentRoutes from "./module/department/department.route.js";
import supportRoutes from "./module/support/support.route.js";
import aiRoutes from "./module/ai/ai.routes.js";

// Stripe Webhook Controller
import {
  handleStripeWebhook,
} from "./module/appointment/appointment.controller.js";

const app = express();

// Request Logging
app.use((req, res, next) => {
  console.log(
    `[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`
  );

  next();
});

// CORS Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

// Database Middleware
app.use(databaseMiddleware);

// Stripe Webhook
// IMPORTANT: Must be before express.json()
app.post(
  "/api/appointments/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook
);

// JSON Middleware
app.use(express.json());

// Root Route
app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to CareSync Backend API",
  });
});

// Doctor Routes
app.use("/api/doctors", doctorRoutes);

// Slot Routes
app.use("/api/slots", slotRoutes);

// User Routes
app.use("/api/users", userRoutes);

// Appointment Routes
app.use("/api/appointments", appointmentRoutes);

// Analytics Routes
app.use("/api/analytics", analyticsRoutes);

// Department Routes
app.use("/api/departments", departmentRoutes);

// Support Routes
app.use("/api/support", supportRoutes);

// AI Routes
app.use("/api/ai", aiRoutes);

// Global 404 Handler
app.use((req, res) => {
  console.log(
    "ROUTE NOT FOUND:",
    req.method,
    req.originalUrl
  );

  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler
app.use((error, req, res, next) => {
  console.error("GLOBAL API ERROR:", error);

  if (res.headersSent) {
    return next(error);
  }

  return res.status(error.status || 500).json({
    success: false,
    message: error.message || "Internal server error.",
  });
});

export default app;
