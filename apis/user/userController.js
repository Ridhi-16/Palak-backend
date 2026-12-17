const User = require("../user/userModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { jwtSecret, jwtExpire } = require("../../config/config");

const Patient = require("../patient/PatientModel");
const Doctor = require("../doctor/DoctorModel");
const Receptionist = require("../Receptionist/ReceptionistModel");

/* ---------------- LOGIN ---------------- */

// const loginUser = async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     if (!email || !password) {
//       return res.status(400).json({ message: "Email and password required" });
//     }

//     const user = await User.findOne({
//       email: email.toLowerCase(),
//       isDeleted: false,
//     });

//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     const valid = bcrypt.compareSync(password, user.password);

//     if (!valid) {
//       return res.status(401).json({ message: "Invalid password" });
//     }

//     if (!user.status) {
//       return res.status(403).json({ message: "User blocked" });
//     }

//     const token = jwt.sign(
//       {
//         id: user._id,
//         role: user.userType,
//       },
//       jwtSecret,
//       { expiresIn: jwtExpire },
//     );

//     //  NEW LOGIC: Fetch role-based ID
//     let patientId = null;
//     let doctorId = null;
//     let receptionistId = null;

//     if (user.userType === 4) {
//       // PATIENT
//       const patient = await Patient.findOne({ userId: user._id });
//       if (patient) patientId = patient._id;
//     }

//     if (user.userType === 2) {
//       // DOCTOR
//       const doctor = await Doctor.findOne({ userId: user._id });
//       if (doctor) doctorId = doctor._id;
//     }

//     if (user.userType === 3) {
//       // RECEPTIONIST
//       const receptionist = await Receptionist.findOne({ userId: user._id });
//       if (receptionist) receptionistId = receptionist._id;
//     }

//     res.json({
//       message: "Login successful",
//       token: token,
//       userId: user._id,
//       name: user.name,
//       role: user.userType,

//       patientId,
//       doctorId,
//       receptionistId,
//     });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password required" });
    }

    const user = await User.findOne({
      email: email.toLowerCase(),
      isDeleted: false,
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const valid = bcrypt.compareSync(password, user.password);

    if (!valid) {
      return res.status(401).json({ message: "Invalid password" });
    }

    if (!user.status) {
      return res.status(403).json({ message: "User blocked" });
    }

    
    let patientId = null;
    let doctorId = null;
    let receptionistId = null;

    if (user.userType === 4) {
      const patient = await Patient.findOne({
        userId: user._id,
        isDeleted: false, 
      });

      if (!patient) {
        return res.status(403).json({
          message: "User not found",
        });
      }

      patientId = patient._id;
    }

    if (user.userType === 2) {
      const doctor = await Doctor.findOne({
        userId: user._id,
        isDeleted: false
      });

      if (!doctor || doctor.status !== "active") {
        return res.status(403).json({
          message: "User not found",
        });
      }

      doctorId = doctor._id;
    }

    if (user.userType === 3) {
      const receptionist = await Receptionist.findOne({
        userId: user._id,
        isDeleted: false, 
      });

      if (!receptionist) {
        return res.status(403).json({
          message: "User not found",
        });
      }

      receptionistId = receptionist._id;
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.userType,
      },
      jwtSecret,
      { expiresIn: jwtExpire }
    );

    res.json({
      message: "Login successful",
      token,
      userId: user._id,
      name: user.name,
      role: user.userType,
      patientId,
      doctorId,
      receptionistId,
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        message: "oldPassword and newPassword are required",
      });
    }

    const userId = req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Check old password
    const isMatch = bcrypt.compareSync(oldPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({
        message: "Old password is incorrect",
      });
    }

    // Hash new password
    const hashedPassword = bcrypt.hashSync(newPassword, 10);

    user.password = hashedPassword;

    await user.save();

    res.status(200).json({
      message: "Password changed successfully",
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};

module.exports = {
  loginUser,
  changePassword,
};
