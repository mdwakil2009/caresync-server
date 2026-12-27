
import { getAnalyticsData } from "./analytics.model.js";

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
