
import { getDB } from "../../config/db.js";

const collectionName = "doctors";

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
