
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const collectionName = "doctors";

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
};

export const createDoctor = async (doctorData) => {
  const db = getDB();

  const result = await db.collection(collectionName).insertOne({
    ...doctorData,
    status: "pending",
    isVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return result;
};

export const findDoctorByUserId = async (userId) => {
  const db = getDB();

  return await db.collection(collectionName).findOne({ userId });
};

export const findDoctorsByStatus = async (status) => {
  const db = getDB();

  return await db
    .collection(collectionName)
    .find({ status })
    .sort({ createdAt: -1 })
    .toArray();
};

export const findDoctorById = async (doctorId) => {
  const db = getDB();

  const _id = toObjectId(doctorId);

  if (!_id) return null;

  return await db.collection(collectionName).findOne({ _id });
};

export const updateDoctorStatus = async (doctorId, status) => {
  const db = getDB();

  const _id = toObjectId(doctorId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        status,
        isVerified: status === "approved",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};
