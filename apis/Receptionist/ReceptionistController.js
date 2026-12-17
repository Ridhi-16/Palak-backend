const Receptionist = require("../Receptionist/ReceptionistModel");
const bcrypt = require("bcrypt");
const User = require("../user/userModel");
const Patient = require("../patient/PatientModel");
const Appointment = require("../appointment/AppointmentModel");

// const Doctor = require("../models/DoctorModel");

/* ---------------- RECEPTIONIST APIs ---------------- */

// Add Receptionist
const addReceptionist = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      age,
      gender,
      qualification,
      experience,
      assignedDepartments,
      shift,
    } = req.body;

    // ----------- VALIDATIONS -------------
    if (!name || !email || !phone || !password) {
      return res
        .status(400)
        .json({ error: "Name, email, phone, and password are required" });
    }

    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(email))
      return res.status(400).json({ error: "Invalid email format" });

    if (phone.length !== 10)
      return res.status(400).json({ error: "Phone number must be 10 digits" });

    // Check duplicate email in UserModel
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res
        .status(400)
        .json({ error: "User with this email already exists" });

    // -------- PASSWORD HASHING --------
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // -------- CREATE USER --------
    const user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      userType: 3, // Receptionist
    });

    // -------- GENERATE CUSTOM RECEPTIONIST ID --------
    const receptionistCount = await Receptionist.countDocuments();
    const receptionistId =
      "REC" + String(receptionistCount + 1).padStart(3, "0");

    // -------- CREATE RECEPTIONIST --------
    const receptionist = await Receptionist.create({
      receptionistId,
      userId: user._id,
      name,
      email,
      phone,
      age,
      gender,
      qualification,
      experience,
      assignedDepartments,
      shift,
    });

    res.status(201).json({
      message: "Receptionist Added Successfully",
      user,
      receptionist,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get all Receptionists (POST)
const getReceptionists = async (req, res) => {
  try {
    // No need to read anything from req.body since we just want all receptionists
    const receptionists = await Receptionist.find({
      isDeleted: false,
    }).populate("userId", "name email phone");

    if (!receptionists.length) {
      return res.status(404).json({
        message: "No receptionists found",
      });
    }

    res.status(200).json(receptionists);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Receptionist (POST)
const deleteReceptionist = async (req, res) => {
  try {
    const { receptionistId } = req.body;

    if (!receptionistId) {
      return res.status(400).json({
        error: "receptionistId is required",
      });
    }

    const receptionist = await Receptionist.findOne({ receptionistId });

    if (!receptionist) {
      return res.status(404).json({
        error: "Receptionist not found",
      });
    }

    receptionist.isDeleted = true;
    await receptionist.save();

    if (receptionist.userId) {
      await User.findByIdAndUpdate(receptionist.userId, {
        isDeleted: true,
      });
    }

    res.status(200).json({
      message: "Receptionist deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const bookAppointment = async (req, res) => {
  try {
    const { patient_id, doctor_id, appointment_date, appointment_time } =
      req.body;

    if (!patient_id || !doctor_id || !appointment_date || !appointment_time) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(patient_id) ||
      !mongoose.Types.ObjectId.isValid(doctor_id)
    ) {
      return res.status(400).json({
        message: "Invalid patient or doctor ID",
      });
    }

    const appointment = new Appointment(req.body);
    const savedAppointment = await appointment.save();

    res.status(201).json({
      message: "Appointment booked successfully",
      appointment: savedAppointment,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


const updateReceptionist = async (req, res) => {
  try {
    const {
      receptionistId,
      name,
      email,
      phone,
      age,
      gender,
      qualification,
      experience,
      assignedDepartments,
      shift,
      status
    } = req.body;

  
    if (!receptionistId) {
      return res.status(400).json({
        error: "receptionistId is required"
      });
    }

    const receptionist = await Receptionist.findOne({
      receptionistId,
      isDeleted: false
    });

    if (!receptionist) {
      return res.status(404).json({
        error: "Receptionist not found or already deleted"
      });
    }



    if (name) receptionist.name = name;
    if (email) receptionist.email = email;
    if (phone) receptionist.phone = phone;
    if (age !== undefined) receptionist.age = age;
    if (gender) receptionist.gender = gender;
    if (qualification) receptionist.qualification = qualification;
    if (experience !== undefined) receptionist.experience = experience;
    if (assignedDepartments) receptionist.assignedDepartments = assignedDepartments;
    if (shift) receptionist.shift = shift;
    if (status) receptionist.status = status;

    await receptionist.save();

   

    if (receptionist.userId) {
      const user = await User.findById(receptionist.userId);

      if (user) {
        if (name) user.name = name;
        if (email) user.email = email;
        if (phone) user.phone = phone;

        await user.save();
      }
    }

    res.status(200).json({
      message: "Receptionist updated successfully",
      receptionist
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
};

const receptionistDashboard = async (req, res) => {
  try {
    const totalPatients = await Patient.countDocuments();

    const totalAppointments = await Appointment.countDocuments();

    const pendingAppointments = await Appointment.countDocuments({
      status: "Pending",
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayBookings = await Appointment.countDocuments({
      appointment_date: { $gte: today },
    });

    res.status(200).json({
      message: "Receptionist dashboard data fetched",
      dashboard: {
        totalPatients,
        totalAppointments,
        pendingAppointments,
        todayBookings,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};

module.exports = {
  addReceptionist,
  getReceptionists,
  deleteReceptionist,
  bookAppointment,
  receptionistDashboard,
  updateReceptionist
};
