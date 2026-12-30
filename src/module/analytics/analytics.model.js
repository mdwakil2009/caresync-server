
import { getDB } from "../../config/db.js";

const getAnalyticsData = async () => {
  const db = getDB();

  const [
    totalUsers,
    pendingVerifications,
    activeAppointments,
    verifiedSpecialists,
    completedConsultations,
    revenueResult,
    topSpecialties,
  ] = await Promise.all([
    // Total registered accounts
    db.collection("user").countDocuments(),

    // Pending doctor verifications
    db.collection("doctors").countDocuments({
      status: "pending",
    }),

    // Confirmed appointments
    db.collection("appointments").countDocuments({
      status: "Confirmed",
    }),

    // Verified specialists
    db.collection("doctors").countDocuments({
      status: "approved",
      isVerified: true,
    }),

    // Completed consultations
    db.collection("appointments").countDocuments({
      status: "Completed",
    }),

    // Total paid revenue
    db.collection("appointments")
      .aggregate([
        {
          $match: {
            paymentStatus: "Paid",
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: {
                $ifNull: ["$paidAmount", 0],
              },
            },
          },
        },
      ])
      .toArray(),

    // Top verified specialties
    db.collection("doctors")
      .aggregate([
        {
          $match: {
            status: "approved",
            isVerified: true,
            specialization: {
              $exists: true,
              $ne: "",
            },
          },
        },
        {
          $group: {
            _id: "$specialization",
            totalDoctors: {
              $sum: 1,
            },
          },
        },
        {
          $sort: {
            totalDoctors: -1,
          },
        },
        {
          $limit: 5,
        },
        {
          $project: {
            _id: 0,
            specialization: "$_id",
            totalDoctors: 1,
          },
        },
      ])
      .toArray(),
  ]);

  return {
    totalUsers,
    pendingVerifications,
    activeAppointments,
    verifiedSpecialists,
    completedConsultations,
    totalRevenue: revenueResult[0]?.totalRevenue || 0,
    topSpecialties,
  };
};

export { getAnalyticsData };
