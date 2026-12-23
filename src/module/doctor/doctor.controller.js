
import {
  createDoctor,
  findDoctorByUserId,
} from "./doctor.model.js";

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

    return res.status(201).json({
      success: true,
      message: "Doctor application submitted successfully.",
      status: "pending",
    });
  } catch (error) {
    console.error("Doctor registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit doctor application.",
    });
  }
};
