import express from "express";
import { verifyToken } from "../../middleware/verifyToken.js";
import { verifyRole } from "../../middleware/verifyRole.js";

import {
  createSupportTicket,
  getAllSupportTickets,
  getSupportTicketById,
  updateSupportTicketReadState,
  updateSupportTicketStatus,
} from "./support.controller.js";

const router = express.Router();

// Public: Submit a support request
router.post("/", createSupportTicket);

// Admin: View all support requests
router.get(
  "/",
  verifyToken,
  verifyRole("Admin"),
  getAllSupportTickets
);

// Admin: View a single support request
router.get(
  "/:id",
  verifyToken,
  verifyRole("Admin"),
  getSupportTicketById
);

// Admin: Mark a ticket read / unread
router.patch(
  "/:id/read",
  verifyToken,
  verifyRole("Admin"),
  updateSupportTicketReadState
);

// Admin: Update ticket status
router.patch(
  "/:id/status",
  verifyToken,
  verifyRole("Admin"),
  updateSupportTicketStatus
);

export default router;
