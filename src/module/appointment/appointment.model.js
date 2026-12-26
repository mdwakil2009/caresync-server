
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