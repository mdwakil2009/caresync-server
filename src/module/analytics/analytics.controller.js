
import { getAnalyticsData } from "./analytics.model.js";

// Admin Analytics
export const getAdminAnalytics = async (req, res) => {
  try {
    const analytics = await getAnalyticsData();

    res.status(200).json({
      success: true,
      message: "Admin analytics retrieved successfully",
      data: analytics,
    });
  } catch (error) {
    console.error("Admin analytics error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve admin analytics",
    });
  }
};

// Public Trust Metrics
export const getPublicAnalytics = async (req, res) => {
  try {
    const analytics = await getAnalyticsData();

    const publicData = {
      verifiedSpecialists: analytics.verifiedSpecialists,
      completedConsultations: analytics.completedConsultations,
      activeAppointments: analytics.activeAppointments,
    };

    res.status(200).json({
      success: true,
      message: "Public analytics retrieved successfully",
      data: publicData,
    });
  } catch (error) {
    console.error("Public analytics error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve public analytics",
    });
  }
};
