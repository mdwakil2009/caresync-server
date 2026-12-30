
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const collectionName = "appointments";

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
};

// Create appointment
export const createAppointment = async (appointmentData) => {
  const db = getDB();

  const result = await db.collection(collectionName).insertOne({
    ...appointmentData,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return result;
};

// Find appointment by ID
export const findAppointmentById = async (appointmentId) => {
  const db = getDB();

  const _id = toObjectId(appointmentId);

  if (!_id) return null;

  return await db.collection(collectionName).findOne({ _id });
};

// Find appointment by the Stripe Checkout Session it was created for
export const findAppointmentByStripeSessionId = async (sessionId) => {
  if (typeof sessionId !== "string" || !sessionId.trim()) return null;

  const db = getDB();

  return await db
    .collection(collectionName)
    .findOne({ stripeSessionId: sessionId.trim() });
};

// Find confirmed appointment for a slot
export const findConfirmedAppointmentBySlot = async (slotId) => {
  const db = getDB();

  const slotObjectId = toObjectId(slotId);

  if (!slotObjectId) return null;

  return await db.collection(collectionName).findOne({
    slotId: slotObjectId,
    status: "Confirmed",
  });
};

// Find confirmed appointments for a set of slots (used to keep public slot
// listings accurate even if legacy slot docs still say "available").
export const findConfirmedAppointmentsBySlotIds = async (slotIds = []) => {
  const db = getDB();
  const objectIds = slotIds.map(toObjectId).filter(Boolean);

  if (objectIds.length === 0) return [];

  return await db
    .collection(collectionName)
    .find(
      { slotId: { $in: objectIds }, status: "Confirmed" },
      { projection: { slotId: 1 } },
    )
    .toArray();
};

// Find appointments by patient
export const findAppointmentsByPatientId = async (patientId) => {
  const db = getDB();

  return await db
    .collection(collectionName)
    .find({ patientId })
    .sort({ createdAt: -1 })
    .toArray();
};
// Update appointment payment information
export const updateAppointmentPayment = async (
  appointmentId,
  paymentData,
) => {
  const db = getDB();

  const _id = toObjectId(appointmentId);

  if (!_id) return null;

  return await db.collection(collectionName).updateOne(
    { _id },
    {
      $set: {
        ...paymentData,
        updatedAt: new Date(),
      },
    },
  );
};

// Atomically cancel an appointment only while it is still Pending.
// Returns the updated document, or null when it was already confirmed/cancelled.
export const cancelPendingAppointment = async (
  appointmentId,
  paymentData = {},
) => {
  const db = getDB();

  const _id = toObjectId(appointmentId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id, status: "Pending" },
    {
      $set: {
        ...paymentData,
        status: "Cancelled",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

// Find paid appointments by patient
export const findPaidAppointmentsByPatientId = async (patientId) => {
  const db = getDB();

  return await db
    .collection(collectionName)
    .find({
      patientId,
      paymentStatus: "Paid",
    })
    .sort({ paidAt: -1 })
    .toArray();
};
// Atomically mark a confirmed appointment as completed for its doctor.
export const completeConfirmedAppointment = async ({
  appointmentId,
  doctorId,
}) => {
  const db = getDB();

  const _id = toObjectId(appointmentId);
  const doctorObjectId = toObjectId(doctorId);

  if (!_id || !doctorObjectId) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    {
      _id,
      doctorId: doctorObjectId,
      status: "Confirmed",
    },
    {
      $set: {
        status: "Completed",
        completedAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

// Find appointments by doctor
export const findAppointmentsByDoctorId = async (doctorId) => {
  const db = getDB();

  const _id = toObjectId(doctorId);

  if (!_id) return [];

  return await db
    .collection(collectionName)
    .find({
      doctorId: _id,
      status: { $in: ["Confirmed", "Completed"] },
    })
    .sort({ date: 1, startTime: 1 })
    .toArray();
};
// Get operator appointment analytics
export const getOperatorAnalytics = async (doctorId) => {
  const db = getDB();
  const _id = toObjectId(doctorId);

  if (!_id) {
    return {
      totalAppointments: 0,
      totalRevenue: 0,
      monthlyAppointments: [],
    };
  }

  const result = await db.collection(collectionName).aggregate([
    {
      $match: {
        doctorId: _id,
        status: { $in: ["Confirmed", "Completed"] },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalAppointments: { $sum: 1 },
              completedAppointments: {
                $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalAppointments: 1,
              completedAppointments: 1,
            },
          },
        ],
        revenue: [
          {
            $match: {
              paymentStatus: "Paid",
            },
          },
          {
            $group: {
              _id: null,
              totalRevenue: {
                $sum: { $ifNull: ["$paidAmount", "$fee"] },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalRevenue: 1,
            },
          },
        ],
        monthlyAppointments: [
          {
            $group: {
              _id: {
                year: { $year: "$createdAt" },
                month: { $month: "$createdAt" },
              },
              total: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
          {
            $project: {
              _id: 0,
              year: "$_id.year",
              month: "$_id.month",
              total: 1,
            },
          },
        ],
      },
    },
  ]).toArray();

  const analytics = result[0] || {};

  return {
    totalAppointments: analytics.summary?.[0]?.totalAppointments || 0,
    completedAppointments: analytics.summary?.[0]?.completedAppointments || 0,
    totalRevenue: analytics.revenue?.[0]?.totalRevenue || 0,
    monthlyAppointments: analytics.monthlyAppointments || [],
  };
};
// Get all appointments for Admin
export const findAllAppointmentsForAdmin = async ({
  search = "",
  status = "",
  paymentStatus = "",
} = {}) => {
  const db = getDB();

  const match = {};

  if (status) {
    match.status = status;
  }

  if (paymentStatus) {
    match.paymentStatus = paymentStatus;
  }

  if (search) {
    const searchRegex = new RegExp(
      search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );

    match.$or = [
      { patientName: searchRegex },
      { bookingReference: searchRegex },
      { transactionId: searchRegex },
    ];
  }

  return await db
    .collection(collectionName)
    .aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: "doctors",
          localField: "doctorId",
          foreignField: "_id",
          as: "doctor",
        },
      },
      {
        $unwind: {
          path: "$doctor",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "user",
          localField: "doctor.userId",
          foreignField: "_id",
          as: "doctorUser",
        },
      },
      {
        $unwind: {
          path: "$doctorUser",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          bookingReference: 1,
          patientId: 1,
          patientName: 1,
          phone: 1,
          doctorId: 1,
          date: 1,
          startTime: 1,
          endTime: 1,
          fee: 1,
          paidAmount: 1,
          mode: 1,
          status: 1,
          paymentStatus: 1,
          transactionId: 1,
          stripeSessionId: 1,
          paidAt: 1,
          createdAt: 1,
          "doctor.name": "$doctorUser.name",
          "doctor.image": "$doctorUser.image",
          "doctor.specialization": "$doctor.specialization",
          "doctor.degree": "$doctor.degree",
        },
      },
    ])
    .toArray();
};

// Get all payment transactions for Admin
export const findAllPaymentsForAdmin = async () => {
  const db = getDB();

  return await db
    .collection(collectionName)
    .find({
      $or: [
        { paymentStatus: "Paid" },
        { transactionId: { $exists: true, $ne: null } },
        { stripeSessionId: { $exists: true, $ne: null } },
      ],
    })
    .sort({ paidAt: -1, createdAt: -1 })
    .toArray();
};