import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

const collectionName = "departments";

export const findAllDepartments = async () => {
  const db = getDB();

  return db
    .collection(collectionName)
    .aggregate([
      {
        $lookup: {
          from: "doctors",
          let: { departmentName: "$name" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    {
                      $eq: [
                        {
                          $toLower: "$specialization",
                        },
                        {
                          $toLower: "$$departmentName",
                        },
                      ],
                    },
                    { $eq: ["$status", "approved"] },
                    { $eq: ["$isVerified", true] },
                  ],
                },
              },
            },
            { $count: "total" },
          ],
          as: "specialistCount",
        },
      },
      {
        $addFields: {
          specialists: {
            $ifNull: [{ $arrayElemAt: ["$specialistCount.total", 0] }, 0],
          },
        },
      },
      {
        $project: {
          specialistCount: 0,
        },
      },
      {
        $sort: { name: 1 },
      },
    ])
    .toArray();
};

export const findDepartmentById = async (id) => {
  const db = getDB();

  return db.collection(collectionName).findOne({ _id: id });
};

export const createDepartment = async (department) => {
  const db = getDB();

  return db.collection(collectionName).insertOne({
    ...department,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const findDepartmentByIdByName = async (name) => {
  const db = getDB();

  return db.collection(collectionName).findOne({
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  });
};
export const updateDepartment = async (id, updates) => {
  const db = getDB();

  return db.collection(collectionName).updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        ...updates,
        updatedAt: new Date(),
      },
    },
  );
};

export const deleteDepartment = async (id) => {
  const db = getDB();

  return db.collection(collectionName).deleteOne({
    _id: new ObjectId(id),
  });
};

export const findDepartmentByName = async (name, excludeId = null) => {
  const db = getDB();

  const query = {
    name: { $regex: `^${escapeRegex(name)}$`, $options: "i" },
  };

  if (excludeId) {
    query._id = { $ne: new ObjectId(excludeId) };
  }

  return db.collection(collectionName).findOne(query);
};
export const countDoctorsBySpecialization = async (name) => {
  const db = getDB();

  return db.collection("doctors").countDocuments({
    specialization: {
      $regex: `^${escapeRegex(name)}$`,
      $options: "i",
    },
  });
};