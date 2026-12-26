
import express from "express";
import cors from "cors";

import { databaseMiddleware } from "./middleware/databaseMiddleware.js";

import doctorRoutes from "./module/doctor/doctor.route.js";
import userRoutes from "./module/user/user.route.js";
import slotRoutes from "./module/slot/slot.routes.js";
import appointmentRoutes from "./module/appointment/appointment.route.js";

import {
  handleStripeWebhook,
} from "./module/appointment/appointment.controller.js";

const app = express();

// Temporary request debugging
app.use((req, res, next) => {
  console.log("INCOMING REQUEST:", req.method, req.originalUrl);
  next();
});

// CORS Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

// Database Middleware
app.use(databaseMiddleware);

// Stripe Webhook
// Must be before express.json()
app.post(
  "/api/appointments/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook,
);

// JSON Middleware
app.use(express.json());

// Root Route
app.get("/", (req, res) => {
  res.status(200).json({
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
console.log(
  "USER ROUTES:",
  userRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: layer.route.methods,
    })),
);
// Check registered appointment routes
console.log(
  "APP APPOINTMENT ROUTES:",
  appointmentRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: layer.route.methods,
    })),
);

// Appointment Routes
app.use("/api/appointments", appointmentRoutes);

// Temporary direct route test
app.get("/api/appointments/test-direct", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Direct app route working",
  });
});

// Check final app router
console.log(
  "FINAL APP ROUTER:",
  app.router.stack
    .filter((layer) => layer.route || layer.name === "router")
    .map((layer) => ({
      name: layer.name,
      path: layer.route?.path,
    })),
);

export default app;
