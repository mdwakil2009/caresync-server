
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const collectionName = "slots";

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
};

export const createSlot = async (slotData) => {
  const db = getDB();

  const result = await db.collection(collectionName).insertOne({
    ...slotData,
    status: "available",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return result;
};

export const findSlotsByDoctorId = async (doctorId) => {
  const db = getDB();

  const doctorObjectId = toObjectId(doctorId);

  if (!doctorObjectId) return [];

  return await db
    .collection(collectionName)
    .find({ doctorId: doctorObjectId })
    .sort({ date: 1, startTime: 1 })
    .toArray();
};

export const findSlotById = async (slotId) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id) return null;

  return await db.collection(collectionName).findOne({ _id });
};

export const findOverlappingSlot = async ({
  doctorId,
  date,
  startTime,
  endTime,
  excludeSlotId,
}) => {
  const db = getDB();

  const doctorObjectId = toObjectId(doctorId);

  if (!doctorObjectId) return null;

  const query = {
    doctorId: doctorObjectId,
    date,
    status: "available",
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };

  if (excludeSlotId) {
    const excludeObjectId = toObjectId(excludeSlotId);

    if (!excludeObjectId) return null;

    query._id = { $ne: excludeObjectId };
  }

  return await db.collection(collectionName).findOne(query);
};

// Update an available slot owned by the doctor
export const updateSlotById = async ({
  slotId,
  doctorId,
  updateData,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);
  const doctorObjectId = toObjectId(doctorId);

  if (!_id || !doctorObjectId) {
    return null;
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      doctorId: doctorObjectId,
      status: "available",
    },
    {
      $set: {
        ...updateData,
        updatedAt: new Date(),
      },
    },
  );
};

// Delete an available slot owned by the doctor
export const deleteSlotById = async ({
  slotId,
  doctorId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);
  const doctorObjectId = toObjectId(doctorId);

  if (!_id || !doctorObjectId) {
    return null;
  }

  return await db.collection(collectionName).deleteOne({
    _id,
    doctorId: doctorObjectId,
    status: "available",
  });
};
// Get available slots by doctor ID - Public
export const findAvailableSlotsByDoctorId = async (doctorId) => {
  const db = getDB();

  const doctorObjectId = toObjectId(doctorId);

  if (!doctorObjectId) return [];

  return await db
    .collection(collectionName)
    .find({
      doctorId: doctorObjectId,
      status: "available",
    })
    .sort({ date: 1, startTime: 1 })
    .toArray();
};
// Reserve an available slot for a patient
export const reserveSlotById = async ({
  slotId,
  patientId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id || !patientId) {
    return null;
  }

  const now = new Date();

  const result = await db.collection(collectionName).updateOne(
    {
      _id,
      $or: [
        { status: "available" },
        {
          status: "reserved",
          reservationExpiresAt: { $lte: now },
        },
      ],
    },
    {
      $set: {
        status: "reserved",
        reservedBy: patientId,
        reservedAt: now,
        reservationExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
        updatedAt: now,
      },
    },
  );

  if (result.modifiedCount === 0) {
    return null;
  }

  return await findSlotById(slotId);
};
// Confirm a reserved slot after successful payment
export const confirmSlotReservation = async ({
  slotId,
  patientId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id || !patientId) {
    return null;
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      status: "reserved",
      reservedBy: patientId,
    },
    {
      $set: {
        status: "booked",
        updatedAt: new Date(),
      },
      $unset: {
        reservationExpiresAt: "",
        reservedAt: "",
        reservedBy: "",
      },
    },
  );
};
// Release an expired reservation
export const releaseExpiredSlotReservation = async (slotId) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id) {
    return null;
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      status: "reserved",
      reservationExpiresAt: { $lte: new Date() },
    },
    {
      $set: {
        status: "available",
        updatedAt: new Date(),
      },
      $unset: {
        reservedBy: "",
        reservedAt: "",
        reservationExpiresAt: "",
      },
    },
  );
};

// Release a patient's reserved slot
export const releaseSlotReservation = async ({
  slotId,
  patientId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id || !patientId) {
    return null;
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      status: "reserved",
      reservedBy: patientId,
    },
    {
      $set: {
        status: "available",
        updatedAt: new Date(),
      },
      $unset: {
        reservedBy: "",
        reservedAt: "",
        reservationExpiresAt: "",
      },
    },
  );
};
