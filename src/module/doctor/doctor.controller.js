import {
  createDoctor,
  findDoctorById,
  findDoctorByUserId,
  findDoctorsByStatus,
  findApprovedDoctors,
  findApprovedDoctorsWithFilters,
  updateDoctorStatus,
  updateDoctorProfileByUserId,
  findAllDoctorsForAdmin,
  updateDoctorVerificationBadge,
} from "./doctor.model.js";

import {
  findUserById,
  findUsersByIds,
  assignDoctorRole,
  promoteUserToOperator,
  revokeOperatorFromUser,
  updateUserDoctorStatus,
} from "../user/user.model.js";

// Case-insensitive so a hand-edited "admin"/"operator" still reports the
// canonical role name.
const normalizeRole = (role) => {
  if (typeof role !== "string") return "User";

  return (
    ["User", "Operator", "Admin"].find(
      (allowed) => allowed.toLowerCase() === role.trim().toLowerCase(),
    ) || "User"
  );
};

const toDoctorResponse = (doctor, user) => ({
  id: String(doctor._id),
  userId: doctor.userId,
  user: user
    ? {
        id: String(user._id),
        name: user.name,
        email: user.email,
        image: user.image || null,
        role: normalizeRole(user.role),
        doctorStatus: user.doctorStatus || null,
      }
    : null,
  degree: doctor.degree,
  specialization: doctor.specialization,
  bmdcNumber: doctor.bmdcNumber,
  experience: doctor.experience,
  consultationFee: doctor.consultationFee,
  clinicName: doctor.clinicName,
  clinicAddress: doctor.clinicAddress,
  bio: doctor.bio || "",
  languages: Array.isArray(doctor.languages)
    ? doctor.languages.filter((language) => typeof language === "string")
    : typeof doctor.languages === "string"
      ? doctor.languages
      : null,
  status: doctor.status,
  isVerified: doctor.isVerified,
  createdAt: doctor.createdAt,
  updatedAt: doctor.updatedAt,
});

export const registerDoctor = async (req, res) => {
  try {
    const userId = req.user.id;

    const existingDoctor = await findDoctorByUserId(userId);

    if (existingDoctor) {
      return res.status(409).json({
        success: false,
        message: "Doctor application already submitted.",
      });
    }

    const {
      degree,
      specialization,
      bmdcNumber,
      experience,
      consultationFee,
      clinicName,
      clinicAddress,
      bio,
    } = req.body;

    if (
      !degree ||
      !specialization ||
      !bmdcNumber ||
      experience === undefined ||
      consultationFee === undefined ||
      !clinicName ||
      !clinicAddress
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required professional information.",
      });
    }

    const doctorData = {
      userId,
      email: req.user.email,
      degree,
      specialization,
      bmdcNumber,
      experience: Number(experience),
      consultationFee: Number(consultationFee),
      clinicName,
      clinicAddress,
      bio: bio || "",
    };

    await createDoctor(doctorData);

    // Assign Operator role and pending status after doctor registration.
    const updatedUser = await assignDoctorRole(userId);

    if (!updatedUser) {
      return res.status(500).json({
        success: false,
        message: "Doctor profile created, but role update failed.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Doctor application submitted successfully.",
      status: "pending",
      user: {
        id: String(updatedUser._id),
        email: updatedUser.email,
        role: normalizeRole(updatedUser.role),
        doctorStatus: updatedUser.doctorStatus,
      },
    });
  } catch (error) {
    console.error("Doctor registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit doctor application.",
    });
  }
};

// GET /api/doctors/profile (Operator only) - own professional information
export const getOwnDoctorProfile = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile found.",
      });
    }

    const user = await findUserById(doctor.userId);

    return res.status(200).json({
      success: true,
      doctor: toDoctorResponse(doctor, user),
    });
  } catch (error) {
    console.error("Doctor profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor profile.",
    });
  }
};

// GET /api/doctors/pending (Admin only)
export const getPendingDoctors = async (req, res) => {
  try {
    const doctors = await findDoctorsByStatus("pending");

    const users = await findUsersByIds(doctors.map((doctor) => doctor.userId));

    const userMap = new Map(users.map((user) => [String(user._id), user]));

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors: doctors.map((doctor) =>
        toDoctorResponse(doctor, userMap.get(doctor.userId) || null),
      ),
    });
  } catch (error) {
    console.error("Pending doctors error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load pending doctor applications.",
    });
  }
};

export const getDoctorsByAdminStatus = async (req, res) => {
  try {
    const { status } = req.query;

    const allowedStatuses = ["pending", "approved", "rejected"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor status.",
      });
    }

    const doctors = await findDoctorsByStatus(status);

    const users = await findUsersByIds(
      doctors.map((doctor) => doctor.userId),
    );

    const userMap = new Map(
      users.map((user) => [String(user._id), user]),
    );

    return res.status(200).json({
      success: true,
      count: doctors.length,
      doctors: doctors.map((doctor) =>
        toDoctorResponse(
          doctor,
          userMap.get(String(doctor.userId)) || null,
        ),
      ),
    });
  } catch (error) {
    console.error("Admin doctors error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor applications.",
    });
  }
};

// GET /api/doctors/:id (Admin only) - full professional information
export const getDoctorApplication = async (req, res) => {
  try {
    const doctor = await findDoctorById(req.params.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor application not found.",
      });
    }

    const user = await findUserById(doctor.userId);

    return res.status(200).json({
      success: true,
      doctor: toDoctorResponse(doctor, user),
    });
  } catch (error) {
    console.error("Doctor application error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor application.",
    });
  }
};

// PATCH /api/doctors/:id/approve (Admin only)
export const approveDoctor = async (req, res) => {
  try {
    const doctor = await findDoctorById(req.params.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor application not found.",
      });
    }

    if (doctor.status === "approved") {
      return res.status(409).json({
        success: false,
        message: "Doctor application is already approved.",
      });
    }

    const user = await findUserById(doctor.userId);

    if (!user) {
      return res.status(500).json({
        success: false,
        message: "Linked user account not found.",
      });
    }

    const updatedDoctor = await updateDoctorStatus(
      String(doctor._id),
      "approved",
    );

    const updatedUser = await promoteUserToOperator(doctor.userId);

    if (!updatedDoctor || !updatedUser) {
      return res.status(500).json({
        success: false,
        message: "Failed to approve doctor application.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Doctor application approved.",
      doctor: toDoctorResponse(updatedDoctor, updatedUser),
      user: {
        id: String(updatedUser._id),
        email: updatedUser.email,
        role: normalizeRole(updatedUser.role),
        doctorStatus: updatedUser.doctorStatus,
      },
    });
  } catch (error) {
    console.error("Doctor approval error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve doctor application.",
    });
  }
};

// PATCH /api/doctors/:id/reject (Admin only)
export const rejectDoctor = async (req, res) => {
  try {
    const doctor = await findDoctorById(req.params.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor application not found.",
      });
    }

    if (doctor.status === "rejected") {
      return res.status(409).json({
        success: false,
        message: "Doctor application is already rejected.",
      });
    }

    const user = await findUserById(doctor.userId);

    if (!user) {
      return res.status(500).json({
        success: false,
        message: "Linked user account not found.",
      });
    }

    const updatedDoctor = await updateDoctorStatus(
      String(doctor._id),
      "rejected",
    );

    await updateUserDoctorStatus(doctor.userId, "rejected");

    // A rejected doctor never keeps operator permission.
    // Admin accounts are protected inside revokeOperatorFromUser.
    await revokeOperatorFromUser(doctor.userId);

    const updatedUser = await findUserById(doctor.userId);

    if (!updatedDoctor || !updatedUser) {
      return res.status(500).json({
        success: false,
        message: "Failed to reject doctor application.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Doctor application rejected.",
      doctor: toDoctorResponse(updatedDoctor, updatedUser),
      user: {
        id: String(updatedUser._id),
        email: updatedUser.email,
        role: normalizeRole(updatedUser.role),
        doctorStatus: updatedUser.doctorStatus,
      },
    });
  } catch (error) {
    console.error("Doctor rejection error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject doctor application.",
    });
  }
};

// GET /api/doctors - Public approved doctor list


export const getApprovedDoctors = async (req, res) => {
  try {
    const {
      search = "",
      specialization = "",
      minFee,
      maxFee,
      location = "",
      sortBy = "createdAt",
      sortOrder = "desc",
      page = 1,
      limit = 9,
    } = req.query;

    const filters = {
      search: String(search).trim(),
      specialization: String(specialization).trim(),
      minFee:
        minFee !== undefined && minFee !== ""
          ? Number(minFee)
          : undefined,
      maxFee:
        maxFee !== undefined && maxFee !== ""
          ? Number(maxFee)
          : undefined,
      location: String(location).trim(),
      sortBy,
      sortOrder,
      page,
      limit,
    };

    // Validate consultation fee range
    if (
      (filters.minFee !== undefined &&
        (!Number.isFinite(filters.minFee) || filters.minFee < 0)) ||
      (filters.maxFee !== undefined &&
        (!Number.isFinite(filters.maxFee) || filters.maxFee < 0)) ||
      (filters.minFee !== undefined &&
        filters.maxFee !== undefined &&
        filters.minFee > filters.maxFee)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation fee range.",
      });
    }

    // Get filtered and paginated doctors
    const result = await findApprovedDoctorsWithFilters(filters);

    // Get related Better Auth users
    const users = await findUsersByIds(
      result.doctors.map((doctor) => doctor.userId),
    );

    const userMap = new Map(
      users.map((user) => [String(user._id), user]),
    );

    const doctors = result.doctors.map((doctor) =>
      toDoctorResponse(
        doctor,
        userMap.get(String(doctor.userId)) || null,
      ),
    );

    return res.status(200).json({
      success: true,
      count: result.total,
      totalPages: result.totalPages,
      currentPage: result.page,
      limit: result.limit,
      doctors,
    });
  } catch (error) {
    console.error("Approved doctors error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctors.",
    });
  }
};

// GET /api/doctors/details/:id - Public approved doctor details
export const getDoctorById = async (req, res) => {
  try {
    const doctor = await findDoctorById(req.params.id);

    if (!doctor || doctor.status !== "approved" || !doctor.isVerified) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    const user = await findUserById(doctor.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    return res.status(200).json({
      success: true,
      doctor: toDoctorResponse(doctor, user),
    });
  } catch (error) {
    console.error("Public doctor details error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctor details.",
    });
  }
};
// PATCH /api/doctors/profile (Operator only)
export const updateOwnDoctorProfile = async (req, res) => {
  try {
    const doctor = await findDoctorByUserId(req.user.id);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "No doctor profile found.",
      });
    }

    const {
      degree,
      specialization,
      bmdcNumber,
      experience,
      consultationFee,
      clinicName,
      clinicAddress,
      bio,
    } = req.body;

    if (
      !degree?.trim() ||
      !specialization?.trim() ||
      !bmdcNumber?.trim() ||
      !clinicName?.trim() ||
      !clinicAddress?.trim() ||
      !Number.isFinite(Number(experience)) ||
      Number(experience) < 0 ||
      !Number.isFinite(Number(consultationFee)) ||
      Number(consultationFee) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid professional information.",
      });
    }

    const updatedDoctor = await updateDoctorProfileByUserId(
      req.user.id,
      {
        degree: degree.trim(),
        specialization: specialization.trim(),
        bmdcNumber: bmdcNumber.trim(),
        experience: Number(experience),
        consultationFee: Number(consultationFee),
        clinicName: clinicName.trim(),
        clinicAddress: clinicAddress.trim(),
        bio: typeof bio === "string" ? bio.trim() : "",
      },
    );

    if (!updatedDoctor) {
      return res.status(404).json({
        success: false,
        message: "Failed to update doctor profile.",
      });
    }

    const user = await findUserById(doctor.userId);

    return res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully.",
      doctor: toDoctorResponse(updatedDoctor, user),
    });
  } catch (error) {
    console.error("Update Own Doctor Profile Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update doctor profile.",
    });
  }
};

export const getAllDoctorsForAdmin = async (req, res) => {
  try {
    const { search = "", status = "", accountStatus = "" } = req.query;

    const allowedStatuses = ["", "pending", "approved", "rejected"];
    const allowedAccountStatuses = ["", "active", "suspended"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor status.",
      });
    }

    if (!allowedAccountStatuses.includes(accountStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid account status.",
      });
    }

    const results = await findAllDoctorsForAdmin({
      search: String(search),
      status,
      accountStatus,
    });

    return res.status(200).json({
      success: true,
      count: results.length,
      doctors: results.map(({ doctor, user }) => ({
        ...toDoctorResponse(doctor, user),
        accountStatus: user?.accountStatus || "active",
      })),
    });
  } catch (error) {
    console.error("Admin doctor management error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load doctors.",
    });
  }
};

export const updateDoctorVerification = async (req, res) => {
  try {
    const { isVerified } = req.body;
    const doctorId = req.params.id;

    if (typeof isVerified !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isVerified must be a boolean.",
      });
    }

    const doctor = await findDoctorById(doctorId);

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    if (doctor.status !== "approved") {
      return res.status(409).json({
        success: false,
        message: "Only approved doctors can have their verification badge updated.",
      });
    }

    const updatedDoctor = await updateDoctorVerificationBadge(
      doctorId,
      isVerified,
    );

    if (!updatedDoctor) {
      return res.status(500).json({
        success: false,
        message: "Failed to update doctor verification.",
      });
    }

    const user = await findUserById(updatedDoctor.userId);

    return res.status(200).json({
      success: true,
      message: `Doctor verification ${isVerified ? "enabled" : "disabled"} successfully.`,
      doctor: toDoctorResponse(updatedDoctor, user),
    });
  } catch (error) {
    console.error("Doctor verification update error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update doctor verification.",
    });
  }
};
