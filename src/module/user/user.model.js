
import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";

// Better Auth stores its users in this collection.
const collectionName = "user";

const toObjectId = (value) => {
  try {
    return new ObjectId(value);
  } catch {
    return null;
  }
};

export const findUserById = async (userId) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOne({ _id });
};

export const findUsersByIds = async (userIds) => {
  const db = getDB();

  const objectIds = userIds
    .map((userId) => toObjectId(userId))
    .filter((id) => id !== null);

  if (objectIds.length === 0) return [];

  return await db
    .collection(collectionName)
    .find({ _id: { $in: objectIds } })
    .toArray();
};

export const countAdminUsers = async () => {
  const db = getDB();

  return await db.collection(collectionName).countDocuments({
    role: { $regex: "^admin$", $options: "i" },
  });
};

export const updateUserRole = async (userId, role) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        role,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

export const updateUserDoctorStatus = async (userId, doctorStatus) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        doctorStatus,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

// Assign Operator role when a doctor registers.
export const assignDoctorRole = async (userId) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    {
      _id,
      role: { $regex: "^user$", $options: "i" },
    },
    {
      $set: {
        role: "Operator",
        doctorStatus: "pending",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

// Called when an admin approves a doctor application.
export const promoteUserToOperator = async (userId) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        role: "Operator",
        doctorStatus: "approved",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

// Demotes an Operator back to User.
// An Admin account is never touched.
export const revokeOperatorFromUser = async (userId) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    {
      _id,
      role: { $not: { $regex: "^admin$", $options: "i" } },
    },
    {
      $set: {
        role: "User",
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

export const updateUserProfile = async (userId, profileData) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        ...profileData,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};

export const updateUserAccountStatus = async (userId, accountStatus) => {
  const db = getDB();
  const _id = toObjectId(userId);

  if (!_id) return null;

  if (!["active", "suspended"].includes(accountStatus)) {
    return null;
  }

  return await db.collection(collectionName).findOneAndUpdate(
    { _id },
    {
      $set: {
        accountStatus,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};
export const findAllUsersForAdmin = async ({
  search = "",
  role = "",
  status = "",
} = {}) => {
  const db = getDB();

  const query = {};
  const andConditions = [];
  const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  if (escapedSearch) {
    query.$or = [
      { name: { $regex: escapedSearch, $options: "i" } },
      { email: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  if (role) {
    const escapedRole = role.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.role = { $regex: `^${escapedRole}$`, $options: "i" };
  }

  if (status === "active") {
    andConditions.push({
      $or: [
        { accountStatus: "active" },
        { accountStatus: { $exists: false } },
      ],
    });
  } else if (status === "suspended") {
    query.accountStatus = "suspended";
  }

  if (andConditions.length > 0) {
    query.$and = andConditions;
  }

  return await db
    .collection(collectionName)
    .find(query, {
      projection: {
        name: 1,
        email: 1,
        image: 1,
        role: 1,
        accountStatus: 1,
        createdAt: 1,
        doctorStatus: 1,
      },
    })
    .sort({ createdAt: -1 })
    .toArray();
};  