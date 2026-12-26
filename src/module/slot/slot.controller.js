import {
  createSlot,
  findSlotById,
  findOverlappingSlot,
  findSlotsByDoctorId,
  findAvailableSlotsByDoctorId,
  updateSlotById,
  deleteSlotById,
} from "./slot.model.js";

import {
  findDoctorByUserId,
  findDoctorById,
} from "../doctor/doctor.model.js";
import { findConfirmedAppointmentsBySlotIds } from "../appointment/appointment.model.js";
// POST /api/slots - Operator only
export const createDoctorSlot = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    if (doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Your doctor profile is not approved.",
      });
    }

    const { date, startTime, endTime, fee, mode } = req.body;

    // Validate required fields
    if (!date || !startTime || !endTime || fee === undefined || !mode) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required slot information.",
      });
    }

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    // Validate actual calendar date without timezone issues
    const [year, month, day] = date.split("-").map(Number);

    const parsedDate = new Date(
      Date.UTC(year, month - 1, day),
    );

    if (
      parsedDate.getUTCFullYear() !== year ||
      parsedDate.getUTCMonth() !== month - 1 ||
      parsedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid slot date.",
      });
    }

    // Check past date using Bangladesh timezone
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (date < today) {
      return res.status(400).json({
        success: false,
        message: "Cannot create a slot for a past date.",
      });
    }

    // Validate time
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:mm.",
      });
    }

    if (startTime >= endTime) {
      return res.status(400).json({
        success: false,
        message: "End time must be after start time.",
      });
    }

    // Validate consultation fee
    const consultationFee = Number(fee);

    if (
      !Number.isFinite(consultationFee) ||
      consultationFee <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid consultation fee.",
      });
    }

    // Validate consultation mode
    if (!["online", "in-person"].includes(mode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation mode.",
      });
    }

    // Check overlapping slots
    const existingSlot = await findOverlappingSlot({
      doctorId: String(doctor._id),
      date,
      startTime,
      endTime,
    });

    if (existingSlot) {
      return res.status(409).json({
        success: false,
        message: "This time overlaps with an existing slot.",
      });
    }

    // Doctor identity comes from authenticated profile
    const slotData = {
      doctorId: doctor._id,
      doctorUserId: req.user.id,
      date,
      startTime,
      endTime,
      fee: consultationFee,
      mode,
    };

    const result = await createSlot(slotData);

    return res.status(201).json({
      success: true,
      message: "Slot created successfully.",
      slot: {
        id: String(result.insertedId),
        ...slotData,
        status: "available",
      },
    });
  } catch (error) {
    console.error("Create slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create slot.",
    });
  }
};

// GET /api/slots - Operator only
export const getOwnDoctorSlots = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const slots = await findSlotsByDoctorId(
      String(doctor._id),
    );

    return res.status(200).json({
      success: true,
      count: slots.length,
      slots,
    });
  } catch (error) {
    console.error("Get doctor slots error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor slots.",
    });
  }
};

// PATCH /api/slots/:id - Operator only
export const updateDoctorSlot = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    if (doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Your doctor profile is not approved.",
      });
    }

    const { id } = req.params;
    const { date, startTime, endTime, fee, mode } = req.body;

    if (!date || !startTime || !endTime || fee === undefined || !mode) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required slot information.",
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date format. Use YYYY-MM-DD.",
      });
    }

    const [year, month, day] = date.split("-").map(Number);
    const parsedDate = new Date(Date.UTC(year, month - 1, day));

    if (
      parsedDate.getUTCFullYear() !== year ||
      parsedDate.getUTCMonth() !== month - 1 ||
      parsedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid slot date.",
      });
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (date < today) {
      return res.status(400).json({
        success: false,
        message: "Cannot update a slot to a past date.",
      });
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:mm.",
      });
    }

    if (startTime >= endTime) {
      return res.status(400).json({
        success: false,
        message: "End time must be after start time.",
      });
    }

    const consultationFee = Number(fee);

    if (!Number.isFinite(consultationFee) || consultationFee <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid consultation fee.",
      });
    }

    if (!["online", "in-person"].includes(mode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation mode.",
      });
    }

    const updateData = {
      date,
      startTime,
      endTime,
      fee: consultationFee,
      mode,
    };

    const existingSlot = await findOverlappingSlot({
      doctorId: String(doctor._id),
      date,
      startTime,
      endTime,
      excludeSlotId: id,
    });

    if (existingSlot) {
      return res.status(409).json({
        success: false,
        message: "This time overlaps with an existing slot.",
      });
    }

    const result = await updateSlotById({
      slotId: id,
      doctorId: String(doctor._id),
      updateData,
    });

    if (!result || result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Available slot not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Slot updated successfully.",
    });
  } catch (error) {
    console.error("Update slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update slot.",
    });
  }
};

// DELETE /api/slots/:id - Operator only
export const deleteDoctorSlot = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    const result = await deleteSlotById({
      slotId: req.params.id,
      doctorId: String(doctor._id),
    });

    if (!result || result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Available slot not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Slot deleted successfully.",
    });
  } catch (error) {
    console.error("Delete slot error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete slot.",
    });
  }
};
// GET /api/slots/doctor/:doctorId - Public
export const getDoctorAvailableSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const doctor = await findDoctorById(doctorId);

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    const slots = await findAvailableSlotsByDoctorId(doctorId);

    // A slot with a confirmed appointment is booked even if the slot document
    // itself was left as "available" by older data.
    const confirmedAppointments = await findConfirmedAppointmentsBySlotIds(
      slots.map((slot) => String(slot._id)),
    );
    const confirmedSlotIds = new Set(
      confirmedAppointments.map((appointment) => String(appointment.slotId)),
    );
    const accurateSlots = slots.map((slot) =>
      confirmedSlotIds.has(String(slot._id))
        ? { ...slot, status: "booked" }
        : slot,
    );

    return res.status(200).json({
      success: true,
      count: accurateSlots.length,
      slots: accurateSlots,
    });
  } catch (error) {
    console.error("Get doctor available slots error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor slots.",
    });
  }
};

// GET /api/slots/:id - Public
export const getSlotById = async (req, res) => {
  try {
    const slot = await findSlotById(req.params.id);

    if (!slot || slot.status !== "available") {
      return res.status(404).json({
        success: false,
        message: "Available slot not found.",
      });
    }

    const doctor = await findDoctorById(String(slot.doctorId));

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    return res.status(200).json({
      success: true,
      slot,
    });
  } catch (error) {
    console.error("Get slot by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch slot.",
    });
  }
};