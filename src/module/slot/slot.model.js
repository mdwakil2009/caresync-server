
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
}) => {
  const db = getDB();

  const doctorObjectId = toObjectId(doctorId);

  if (!doctorObjectId) return null;

  return await db.collection(collectionName).findOne({
    doctorId: doctorObjectId,
    date,
    status: "available",
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  });
};
