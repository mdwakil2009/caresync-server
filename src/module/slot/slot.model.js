
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const collectionName = "slots";

// Stripe Checkout sessions must stay valid for at least 30 minutes, so the
// slot is held slightly longer than that while a checkout is in progress.
export const RESERVATION_WINDOW_MINUTES = 35;

const RESERVATION_WINDOW_MS = RESERVATION_WINDOW_MINUTES * 60 * 1000;

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
};

// A slot reservation only belongs to one appointment. Reservations created
// before this field existed have no reservedAppointmentId, so they remain
// releasable/confirmable for backwards compatibility.
const reservationOwnerFilter = (appointmentId) => {
  if (!appointmentId) return {};

  const id = String(appointmentId);

  return {
    $or: [
      { reservedAppointmentId: id },
      { reservedAppointmentId: { $exists: false } },
    ],
  };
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

  // Any active slot blocks the same time range — including slots that are
  // currently reserved or booked. Only explicitly cancelled slots are ignored.
  const query = {
    doctorId: doctorObjectId,
    date,
    status: { $ne: "cancelled" },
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
// Get all public slots by doctor ID
export const findAvailableSlotsByDoctorId = async (doctorId) => {
  const db = getDB();

  const doctorObjectId = toObjectId(doctorId);

  if (!doctorObjectId) return [];

  return await db
    .collection(collectionName)
    .find(
      { doctorId: doctorObjectId },
      {
        projection: {
          _id: 1,
          date: 1,
          startTime: 1,
          endTime: 1,
          fee: 1,
          mode: 1,
          status: 1,
          reservationExpiresAt: 1,
        },
      },
    )
    .sort({ date: 1, startTime: 1 })
    .toArray();
};
// Confirm a reserved slot after successful payment
export const confirmSlotReservation = async ({
  slotId,
  patientId,
  appointmentId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id || !patientId) {
    return null;
  }

  const setFields = {
    status: "booked",
    updatedAt: new Date(),
  };

  if (appointmentId) {
    setFields.bookedAppointmentId = String(appointmentId);
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      status: "reserved",
      reservedBy: patientId,
      ...reservationOwnerFilter(appointmentId),
    },
    {
      $set: setFields,
      $unset: {
        reservationExpiresAt: "",
        reservedAt: "",
        reservedBy: "",
        reservedAppointmentId: "",
      },
    },
  );
};

// Tie a freshly created appointment to the slot reservation that holds it.
export const attachAppointmentToSlotReservation = async ({
  slotId,
  patientId,
  appointmentId,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (!_id || !patientId || !appointmentId) {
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
        reservedAppointmentId: String(appointmentId),
        updatedAt: new Date(),
      },
    },
  );
};

// Extend a reservation while a Stripe Checkout session is being prepared.
export const extendSlotReservation = async ({
  slotId,
  patientId,
  appointmentId,
  expiresAt,
}) => {
  const db = getDB();

  const _id = toObjectId(slotId);

  if (
    !_id ||
    !patientId ||
    !appointmentId ||
    !(expiresAt instanceof Date) ||
    Number.isNaN(expiresAt.getTime())
  ) {
    return null;
  }

  return await db.collection(collectionName).updateOne(
    {
      _id,
      status: "reserved",
      reservedBy: patientId,
      ...reservationOwnerFilter(appointmentId),
    },
    {
      $set: {
        reservationExpiresAt: expiresAt,
        updatedAt: new Date(),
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
        reservedAppointmentId: "",
      },
    },
  );
};

// Release a patient's reserved slot
export const releaseSlotReservation = async ({
  slotId,
  patientId,
  appointmentId,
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
      ...reservationOwnerFilter(appointmentId),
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
        reservedAppointmentId: "",
      },
    },
  );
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
        reservationExpiresAt: new Date(now.getTime() + RESERVATION_WINDOW_MS),
        updatedAt: now,
      },
      $unset: {
        reservedAppointmentId: "",
        bookedAppointmentId: "",
      },
    },
  );

  if (result.modifiedCount === 0) {
    return null;
  }

  return await findSlotById(slotId);
};