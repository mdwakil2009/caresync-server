import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import {
  validateSupportTicket,
  validateTicketStatus,
} from "./support.validation.js";

const collectionName = "supportTickets";

const normalizeTicket = (ticket) => ({
  ...ticket,
  isRead: ticket.isRead === true,
  readAt: ticket.readAt || null,
});

// Create Support Ticket
export const createSupportTicket = async (req, res) => {
  try {
    const validation = validateSupportTicket(req.body);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const db = getDB();
    const collection = db.collection(collectionName);

    const now = new Date();
    const ticket = {
      ...validation.data,
      status: "New",
      isRead: false,
      readAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await collection.insertOne(ticket);

    return res.status(201).json({
      success: true,
      message: "Your support request has been submitted successfully.",
      ticket: {
        _id: result.insertedId,
        subject: ticket.subject,
        status: ticket.status,
      },
    });
  } catch (error) {
    console.error("Create support ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit support request.",
    });
  }
};

// Get All Support Tickets - Admin Only
export const getAllSupportTickets = async (req, res) => {
  try {
    const db = getDB();
    const collection = db.collection(collectionName);

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const status = String(req.query.status || "").trim();
    const search = String(req.query.search || "").trim();
    const unreadOnly =
      String(req.query.unread || "").trim().toLowerCase() === "true";

    const filter = {};

    if (unreadOnly) {
      filter.isRead = { $ne: true };
    }

    if (status && validateTicketStatus(status)) {
      filter.status = status;
    }

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
        { subject: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const [tickets, total, statusAggregation, unreadCount] =
      await Promise.all([
        collection
          .find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .toArray(),

        collection.countDocuments(filter),

        collection
          .aggregate([
            {
              $group: {
                _id: "$status",
                count: { $sum: 1 },
              },
            },
          ])
          .toArray(),

        collection.countDocuments({ isRead: { $ne: true } }),
      ]);

    const statusCounts = {
      New: 0,
      "In Progress": 0,
      Resolved: 0,
    };

    for (const entry of statusAggregation) {
      if (
        typeof entry._id === "string" &&
        Object.prototype.hasOwnProperty.call(statusCounts, entry._id)
      ) {
        statusCounts[entry._id] = entry.count;
      }
    }

    const answered = tickets.map(normalizeTicket);

    return res.status(200).json({
      success: true,
      tickets: answered,
      statusCounts: {
        ...statusCounts,
        unread: unreadCount,
        total: statusCounts.New + statusCounts["In Progress"] + statusCounts.Resolved,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get support tickets error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load support tickets.",
    });
  }
};

// Get Single Support Ticket - Admin Only
export const getSupportTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID.",
      });
    }

    const db = getDB();
    const collection = db.collection(collectionName);

    const ticket = await collection.findOne({ _id: new ObjectId(id) });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Support ticket not found.",
      });
    }

    return res.status(200).json({
      success: true,
      ticket: normalizeTicket(ticket),
    });
  } catch (error) {
    console.error("Get support ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load support ticket.",
    });
  }
};

// Mark Support Ticket Read / Unread - Admin Only
export const updateSupportTicketReadState = async (req, res) => {
  try {
    const { id } = req.params;
    const read = req.body?.read !== false;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID.",
      });
    }

    const db = getDB();
    const collection = db.collection(collectionName);

    const now = new Date();
    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          isRead: read,
          readAt: read ? now : null,
          updatedAt: now,
        },
      }
    );

    if (!result.matchedCount) {
      return res.status(404).json({
        success: false,
        message: "Support ticket not found.",
      });
    }

    const ticket = await collection.findOne({ _id: new ObjectId(id) });

    return res.status(200).json({
      success: true,
      message: read
        ? "Ticket marked as read."
        : "Ticket marked as unread.",
      ticket: ticket ? normalizeTicket(ticket) : null,
    });
  } catch (error) {
    console.error("Update support ticket read state error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update ticket read state.",
    });
  }
};

// Update Ticket Status - Admin Only
export const updateSupportTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket ID.",
      });
    }

    if (!validateTicketStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket status.",
      });
    }

    const db = getDB();
    const collection = db.collection(collectionName);

    const result = await collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (!result.matchedCount) {
      return res.status(404).json({
        success: false,
        message: "Support ticket not found.",
      });
    }

    const ticket = await collection.findOne({ _id: new ObjectId(id) });

    return res.status(200).json({
      success: true,
      message: "Ticket status updated successfully.",
      ticket: ticket ? normalizeTicket(ticket) : null,
    });
  } catch (error) {
    console.error("Update support ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update ticket status.",
    });
  }
};
