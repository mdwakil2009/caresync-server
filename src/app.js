
import express from "express";
import cors from "cors";
import { databaseMiddleware } from "./middleware/databaseMiddleware.js";
import doctorRoutes from "./module/doctor/doctor.route.js";
import userRoutes from "./module/user/user.route.js";
import slotRoutes from "../src/module/slot/slot.routes.js";
const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json());

// Root route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to CareSync Backend API",
  });
});

// Database Middleware
app.use(databaseMiddleware);

// Doctor Routes
app.use("/api/doctors", doctorRoutes);

// Slot Routes
app.use("/api/slots", slotRoutes);

// User Role Management Routes
app.use("/api/users", userRoutes);

export default app;
