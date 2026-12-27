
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

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

export const findApprovedDoctors = async () => {
  const db = getDB();

  return await db
    .collection(collectionName)
    .find({
      status: "approved",
      isVerified: true,
    })
    .sort({ createdAt: -1 })
    .toArray();
};

export const findApprovedDoctorsWithFilters = async ({
  search = "",
  specialization = "",
  minFee,
  maxFee,
  location = "",
  sortBy = "createdAt",
  sortOrder = "desc",
  page = 1,
  limit = 9,
}) => {
  const db = getDB();

  const andConditions = [];

  const query = {
    status: "approved",
    isVerified: true,
  };

  // Search by doctor name and other doctor information
  const searchText = String(search).trim();

  if (searchText) {
    const searchRegex = new RegExp(escapeRegex(searchText), "i");

    const matchingUsers = await db
      .collection("user")
      .find(
        { name: searchRegex },
        { projection: { _id: 1 } },
      )
      .toArray();

    const matchingUserIds = matchingUsers.map((user) =>
      String(user._id),
    );

    andConditions.push({
      $or: [
        { degree: searchRegex },
        { specialization: searchRegex },
        { clinicName: searchRegex },
        { clinicAddress: searchRegex },
        { bio: searchRegex },
        { bmdcNumber: searchRegex },
        { userId: { $in: matchingUserIds } },
      ],
    });
  }

  // Filter by specialization
  const specializationText = String(specialization).trim();

  if (specializationText) {
    andConditions.push({
      specialization: {
        $regex: `^${escapeRegex(specializationText)}$`,
        $options: "i",
      },
    });
  }

  // Filter by consultation fee
  const feeQuery = {};

  if (
    minFee !== undefined &&
    minFee !== null &&
    minFee !== "" &&
    Number.isFinite(Number(minFee))
  ) {
    feeQuery.$gte = Number(minFee);
  }

  if (
    maxFee !== undefined &&
    maxFee !== null &&
    maxFee !== "" &&
    Number.isFinite(Number(maxFee))
  ) {
    feeQuery.$lte = Number(maxFee);
  }

  if (Object.keys(feeQuery).length > 0) {
    andConditions.push({
      consultationFee: feeQuery,
    });
  }

  // Filter by clinic name or address
  const locationText = String(location).trim();

  if (locationText) {
    const locationRegex = new RegExp(
      escapeRegex(locationText),
      "i",
    );

    andConditions.push({
      $or: [
        { clinicName: locationRegex },
        { clinicAddress: locationRegex },
      ],
    });
  }

  if (andConditions.length > 0) {
    query.$and = andConditions;
  }

  // Safe sorting
  const allowedSortFields = [
    "createdAt",
    "consultationFee",
    "experience",
  ];

  const safeSortBy = allowedSortFields.includes(sortBy)
    ? sortBy
    : "createdAt";

  const safeSortOrder = sortOrder === "asc" ? 1 : -1;

  // Safe pagination
  const requestedPage = Math.floor(Number(page));
  const requestedLimit = Math.floor(Number(limit));

  const currentPage =
    Number.isFinite(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const pageLimit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 50)
      : 9;

  const skip = (currentPage - 1) * pageLimit;

  // Get filtered doctors and total count
  const [doctors, total] = await Promise.all([
    db
      .collection(collectionName)
      .find(query)
      .sort({ [safeSortBy]: safeSortOrder })
      .skip(skip)
      .limit(pageLimit)
      .toArray(),

    db.collection(collectionName).countDocuments(query),
  ]);

  return {
    doctors,
    total,
    page: currentPage,
    limit: pageLimit,
    totalPages: Math.ceil(total / pageLimit),
  };
};

export const findDoctorById = async (doctorId) => {
  const db = getDB();

  const _id = toObjectId(doctorId);

  if (!_id) return null;

  return await db.collection(collectionName).findOne({ _id });
};

export const findDoctorsByIds = async (doctorIds = []) => {
  const db = getDB();

  const objectIds = doctorIds.map(toObjectId).filter((id) => id !== null);

  if (objectIds.length === 0) return [];

  return await db
    .collection(collectionName)
    .find({ _id: { $in: objectIds } })
    .toArray();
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
export const updateDoctorProfileByUserId = async (
  userId,
  profileData,
) => {
  const db = getDB();

  const allowedFields = [
    "degree",
    "specialization",
    "bmdcNumber",
    "experience",
    "consultationFee",
    "clinicName",
    "clinicAddress",
    "bio",
  ];

  const updateData = {};

  allowedFields.forEach((field) => {
    if (profileData[field] !== undefined) {
      updateData[field] = profileData[field];
    }
  });

  if (Object.keys(updateData).length === 0) {
    return null;
  }

  updateData.updatedAt = new Date();

  return await db.collection(collectionName).findOneAndUpdate(
    { userId },
    {
      $set: updateData,
    },
    { returnDocument: "after" },
  );
};

export const findAllDoctorsForAdmin = async ({
  search = "",
  status = "",
  accountStatus = "",
} = {}) => {
  const db = getDB();

  const query = {};

  if (status && ["pending", "approved", "rejected"].includes(status)) {
    query.status = status;
  }

  if (search.trim()) {
    const searchRegex = new RegExp(escapeRegex(search.trim()), "i");

    const matchingUsers = await db
      .collection("user")
      .find(
        {
          $or: [
            { name: searchRegex },
            { email: searchRegex },
          ],
        },
        { projection: { _id: 1 } },
      )
      .toArray();

    const matchingUserIds = matchingUsers.map((user) =>
      String(user._id),
    );

    query.$or = [
      { specialization: searchRegex },
      { degree: searchRegex },
      { bmdcNumber: searchRegex },
      { clinicName: searchRegex },
      { clinicAddress: searchRegex },
      { userId: { $in: matchingUserIds } },
    ];
  }

  const doctors = await db
    .collection(collectionName)
    .find(query)
    .sort({ createdAt: -1 })
    .toArray();

  const users = await db
    .collection("user")
    .find(
      {
        _id: {
          $in: doctors
            .map((doctor) => toObjectId(doctor.userId))
            .filter(Boolean),
        },
      },
    )
    .toArray();

  const userMap = new Map(
    users.map((user) => [String(user._id), user]),
  );

  return doctors
    .map((doctor) => {
      const user = userMap.get(String(doctor.userId));

      return {
        doctor,
        user: user || null,
      };
    })
    .filter(({ user }) => {
      if (!accountStatus) return true;

      const currentStatus = user?.accountStatus || "active";

      return currentStatus === accountStatus;
    });
};

export const updateDoctorVerificationBadge = async (
  doctorId,
  isVerified,
) => {
  const db = getDB();
  const _id = toObjectId(doctorId);

  if (!_id || typeof isVerified !== "boolean") {
    return null;
  }

  return await db.collection(collectionName).findOneAndUpdate(
    {
      _id,
      status: "approved",
    },
    {
      $set: {
        isVerified,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
};
