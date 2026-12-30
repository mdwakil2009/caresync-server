import { ObjectId } from "mongodb";
import {
  findAllDepartments,
  findDepartmentById,
  findDepartmentByIdByName,
  findDepartmentByName,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  countDoctorsBySpecialization,
} from "./department.model.js";
// Public - get all departments
export const getAllDepartments = async (req, res) => {
  try {
    const departments = await findAllDepartments();

    return res.status(200).json({
      success: true,
      count: departments.length,
      departments,
    });
  } catch (error) {
    console.error("Get departments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load departments.",
    });
  }
};

// Admin - create department
export const addDepartment = async (req, res) => {
  try {
    const { name, description = "" } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Department name is required.",
      });
    }

    if (typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid department description.",
      });
    }

    const departmentName = name.trim();

    const existingDepartment = await findDepartmentByIdByName(departmentName);

    if (existingDepartment) {
      return res.status(409).json({
        success: false,
        message: "This department already exists.",
      });
    }

    const result = await createDepartment({
      name: departmentName,
      description: description.trim(),
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Department created successfully.",
      department: {
        _id: result.insertedId,
        name: departmentName,
        description: description.trim(),
        specialists: 0,
        isActive: true,
      },
    });
  } catch (error) {
    console.error("Create department error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create department.",
    });
  }
};
// Admin - update department
export const editDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    const existingDepartment = await findDepartmentById(new ObjectId(id));

    if (!existingDepartment) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    const updates = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Valid department name is required.",
        });
      }

      const departmentName = name.trim();
      const duplicate = await findDepartmentByName(departmentName, id);

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "This department already exists.",
        });
      }

      updates.name = departmentName;
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid department description.",
        });
      }

      updates.description = description.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    await updateDepartment(id, updates);

    return res.status(200).json({
      success: true,
      message: "Department updated successfully.",
    });
  } catch (error) {
    console.error("Update department error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update department.",
    });
  }
};

// Admin - toggle department status
export const toggleDepartmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Valid department status is required.",
      });
    }

    const department = await findDepartmentById(new ObjectId(id));

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    await updateDepartment(id, { isActive });

    return res.status(200).json({
      success: true,
      message: `Department ${isActive ? "activated" : "deactivated"} successfully.`,
    });
  } catch (error) {
    console.error("Toggle department status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update department status.",
    });
  }
};

// Admin - delete department
export const removeDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    const department = await findDepartmentById(new ObjectId(id));

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    const doctorCount = await countDoctorsBySpecialization(department.name);

    if (doctorCount > 0) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete this department because doctors are assigned to it.",
      });
    }

    const result = await deleteDepartment(id);

    if (!result.deletedCount) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Department deleted successfully.",
    });
  } catch (error) {
    console.error("Delete department error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete department.",
    });
  }
};
