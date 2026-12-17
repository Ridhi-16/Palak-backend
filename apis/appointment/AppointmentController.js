const Patient = require("../patient/PatientModel");
const Doctor = require("../doctor/DoctorModel");
const Receptionist = require("../Receptionist/ReceptionistModel");
const Appointment = require("../appointment/AppointmentModel");
const Schedule = require("../schedule/ScheduleModel");

const mongoose = require("mongoose");



const getAdminDashboard = async (req, res) => {
  try {
    // Count total records
    const totalPatients = await Patient.countDocuments();
    const totalDoctors = await Doctor.countDocuments();
    const totalReceptionists = await Receptionist.countDocuments();
    const totalSchedules = await Schedule.countDocuments();
    const totalAppointments = await Appointment.countDocuments();
    const pendingAppointments = await Appointment.countDocuments({ status: "Pending" });

    // Send response
    res.json({
      totalPatients,
      totalDoctors,
      totalReceptionists,
      totalSchedules,
      totalAppointments,
      pendingAppointments,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};


/* ---------------- BOOK APPOINTMENT ---------------- */
const bookAppointment = async (req, res) => {
  try {

    const {
      patient_id,
      doctor_id,
      receptionist_id,
      appointment_date,
      appointment_time,
      symptoms,
      payment
    } = req.body;
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appointment_time || "") ||
        appointment_time < "09:00" || appointment_time >= "18:00") {
      return res.status(400).json({
        message: "Appointment time must be between 09:00 and 18:00"
      });
    }

    let effectivePatientId = patient_id;
    if (req.user && Number(req.user.role) === 4) {
      let linkedPatient = null;
      if (patient_id && mongoose.Types.ObjectId.isValid(patient_id)) {
        linkedPatient = await Patient.findOne({
          _id: patient_id,
          userId: req.user.id,
          isDeleted: false
        });
      }
      if (!linkedPatient) {
        linkedPatient = await Patient.findOne({ userId: req.user.id, isDeleted: false });
      }
      if (!linkedPatient) {
        return res.status(404).json({ message: "Patient profile not found for this account" });
      }
      effectivePatientId = linkedPatient._id;
    }

    // get patient
    const patient = await Patient.findById(effectivePatientId);
    if (!patient || patient.isDeleted) {
      return res.status(404).json({ message: "Patient profile not found" });
    }

    // get doctor
    const doctor = await Doctor.findById(doctor_id);
    if (!doctor) return res.status(404).json({ message: "Doctor not found" });
    const appointmentDateKey = String(appointment_date || "").slice(0, 10);
    const appointmentDateUtc = new Date(`${appointmentDateKey}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(appointmentDateKey) ||
        Number.isNaN(appointmentDateUtc.getTime()) ||
        appointmentDateUtc.toISOString().slice(0, 10) !== appointmentDateKey) {
      return res.status(400).json({ message: "A valid appointment date is required" });
    }
    if (doctor.offDates.some((offDate) => offDate.toISOString().slice(0, 10) === appointmentDateKey)) {
      return res.status(400).json({ message: "Doctor is unavailable on this date" });
    }

    // receptionist may be optional
    let receptionist = null;
    if (receptionist_id) {
      receptionist = await Receptionist.findById(receptionist_id);
      if (!receptionist) {
        return res.status(404).json({ message: "Receptionist not found" });
      }
    }

    // Get day of week
    const dayOfWeek = appointmentDateUtc.getUTCDay();

    // Find doctor schedule
    const schedule = await Schedule.findOne({
      doctor_id,
      day_of_week: dayOfWeek,
      is_active: true
    });

    const hasRecurringSchedule = await Schedule.exists({
      doctor_id,
      is_active: true
    });

    if (!schedule && hasRecurringSchedule) {
      return res.status(400).json({
        message: "Doctor is not available on this day"
      });
    }

    // check time range
    if (schedule && (
      appointment_time < schedule.start_time ||
      appointment_time >= schedule.end_time
    )) {
      return res.status(400).json({
        message: "Appointment time is outside doctor's schedule"
      });
    }

    // check existing appointment
    const existingAppointment = await Appointment.findOne({
      doctor_id,
      appointment_date,
      appointment_time,
      status: { $in: ["Pending", "Approved"] }
    });

    if (existingAppointment) {
      return res.status(400).json({
        message: "Doctor already has an appointment at this time"
      });
    }

    // generate custom appointmentId
    const lastAppointment = await Appointment.findOne().sort({ createdAt: -1 });

    let appointmentId = "APT001";

    if (lastAppointment && lastAppointment.appointmentId) {
      const lastNumber = parseInt(lastAppointment.appointmentId.slice(3));
      appointmentId = "APT" + String(lastNumber + 1).padStart(3, "0");
    }

    // create appointment
    const appointment = await Appointment.create({

      appointmentId,

      patient_id: effectivePatientId,
      patientCustomId: patient.patientId,

      doctor_id,
      doctorCustomId: doctor.doctorId,

      receptionist_id: receptionist ? receptionist._id : null,
      receptionistCustomId: receptionist ? receptionist.receptionistId : null,

      appointment_date,
      appointment_time,
      symptoms,
      payment: payment ? {
        amountInPaise: payment.amountInPaise,
        currency: payment.currency,
        razorpayPaymentId: payment.razorpayPaymentId,
        status: "client-reported"
      } : undefined

    });

    res.status(201).json({
      message: "Appointment booked successfully",
      appointment
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
};

/* ---------------- VIEW ALL APPOINTMENTS ---------------- */
const getAppointments = async (req, res) => {
  try {

    const filter = {};
    // Patient sessions can only request their own records; admin can omit patient_id.
    if (req.user && Number(req.user.role) === 4) {
      const Patient = require("../patient/PatientModel");
      const patient = await Patient.findOne({ userId: req.user.id, isDeleted: false });
      if (!patient) return res.status(404).json({ message: "Patient profile not found" });
      filter.patient_id = patient._id;
    } else if (req.body.patient_id) {
      filter.patient_id = req.body.patient_id;
    }
    const appointments = await Appointment
      .find(filter)
      .populate("patient_id", "name email phone age gender")
      .populate("doctor_id", "name specialization qualification");

    res.json(appointments);

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/* ---------------- CANCEL APPOINTMENT ---------------- */
const cancelAppointment = async (req, res) => {
  try {

    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        message: "Appointment id is required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid appointment ID"
      });
    }

    const appointment = await Appointment.findByIdAndUpdate(
      id,
      { status: "Cancelled" },
      { new: true }
    );

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found"
      });
    }

    res.status(200).json({
      message: "Appointment cancelled successfully",
      appointment
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
};

/* ---------------- VIEW PATIENT MEDICAL RECORD ---------------- */
// const getPatientMedicalRecord = async (req, res) => {
//   try {

//     const { id } = req.params;

//     if (!mongoose.Types.ObjectId.isValid(id)) {
//       return res.status(400).json({
//         message: "Invalid patient ID"
//       });
//     }

//     const records = await Appointment
//       .find({ patient_id: id })
//       .populate("doctor_id");

//     if (!records.length) {
//       return res.status(404).json({
//         message: "No medical records found"
//       });
//     }

//     res.json(records);

//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// };

/* ---------------- APPROVE / REJECT APPOINTMENT ---------------- */
const updateAppointmentStatus = async (req, res) => {
  try {

    const { id, status } = req.body;

    const validStatus = ["Pending", "Approved", "Rejected", "Completed"];

    if (!id || !status) {
      return res.status(400).json({
        message: "Appointment id and status are required"
      });
    }

    if (!validStatus.includes(status)) {
      return res.status(400).json({
        message: "Invalid status value"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid appointment ID"
      });
    }

    const filter = { _id: id };
    if (req.user && Number(req.user.role) === 2) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(403).json({ message: "Doctor profile not found" });
      filter.doctor_id = doctor._id;
    }
    const appointment = await Appointment.findOneAndUpdate(
      filter,
      { status },
      { new: true }
    );

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found"
      });
    }

    res.status(200).json({
      message: "Appointment status updated",
      appointment
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/* ---------------- PENDING APPOINTMENTS ---------------- */
const getAllPendingAppointments = async (req, res) => {
  try {

    const appointments = await Appointment
      .find({ status: "Pending" })
      // .populate("patient_id")
      // .populate("doctor_id")
      // .populate("receptionist_id");

    if (!appointments.length) {
      return res.status(404).json({
        message: "No pending appointments"
      });
    }

    res.status(200).json({
      message: "Pending appointments fetched successfully",
      appointments
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
};

const getDoctorPendingAppointments = async (req, res) => {
  try {
    let { doctor_id } = req.body;
    if (req.user && Number(req.user.role) === 2) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(403).json({ message: "Doctor profile not found" });
      doctor_id = doctor._id;
    }

    if (!doctor_id) {
      return res.status(400).json({
        message: "doctor_id is required"
      });
    }

    const appointments = await Appointment
      .find({
        doctor_id: doctor_id,
        status: { $in: ["Pending", "Approved"] }
      })
      .populate("patient_id", "name age gender phone")
      .populate("doctor_id", "name specialization")
     

    if (!appointments.length) {
      return res.status(404).json({
        message: "No pending appointments for this doctor"
      });
    }

    res.status(200).json({
      message: "Doctor pending appointments fetched successfully",
      appointments
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
};

/* ---------------- ADD DIAGNOSIS + PRESCRIPTION ---------------- */
// const addMedicalRecord = async (req, res) => {
//   try {

//     const { appointmentId, diagnosis, prescription } = req.body;

//     if (!appointmentId || !diagnosis || !prescription) {
//       return res.status(400).json({
//         message: "appointmentId, diagnosis and prescription are required"
//       });
//     }

//     const appointment = await Appointment.findOneAndUpdate(
//       { appointmentId: appointmentId },
//       {
//         diagnosis,
//         prescription: prescription || [],
//         status: "Completed"
//       },
//       { new: true }
//     );

//     if (!appointment) {
//       return res.status(404).json({
//         message: "Appointment not found"
//       });
//     }

//     res.status(200).json({
//       message: "Medical record added successfully",
//       appointment
//     });

//   } catch (error) {
//     res.status(500).json({
//       error: error.message
//     });
//   }
// };


/* ---------------- ADD DIAGNOSIS + PRESCRIPTION ---------------- */
const addMedicalRecord = async (req, res) => {
  try {
    const { appointmentId, diagnosis, prescription, notes } = req.body;

    // Basic validation
    if (!appointmentId || !diagnosis) {
      return res.status(400).json({
        message: "appointmentId and diagnosis are required",
      });
    }

    // Prescription must be array
    if (prescription && !Array.isArray(prescription)) {
      return res.status(400).json({
        message: "Prescription must be an array",
      });
    }

    // Validate each medicine
    for (let med of prescription || []) {
      if (!med.medicineName || !med.dosage || !med.frequency || !med.duration) {
        return res.status(400).json({
          message: "Each medicine must have name, dosage, frequency and duration",
        });
      }
    }

    const appointmentFilter = { appointmentId: appointmentId };
    if (req.user && Number(req.user.role) === 2) {
      const Doctor = require("../doctor/DoctorModel");
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(403).json({ message: "Doctor profile not found" });
      appointmentFilter.doctor_id = doctor._id;
    }
    const appointment = await Appointment.findOneAndUpdate(
      appointmentFilter,
      {
        diagnosis,
        prescription: prescription || [],
        notes,
        status: "Completed",
      },
      { new: true }
    );

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    res.status(200).json({
      message: "Medical record added successfully",
      appointment,
    });

  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};


/* ---------------- GET PATIENT HISTORY ---------------- */
const getPatientHistory = async (req, res) => {
  try {

    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        message: "Patient id is required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid patient ID"
      });
    }

    const history = await Appointment
      .find({ patient_id: id })
      .populate("doctor_id");

    if (!history.length) {
      return res.status(404).json({
        message: "No history found for this patient"
      });
    }

    res.status(200).json({
      message: "Patient history fetched successfully",
      history
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getDoctorAllAppointments = async (req, res) => {
  try {
    let doctor_id = req.body.doctor_id;
    if (req.user && Number(req.user.role) === 2) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(403).json({ message: "Doctor profile not found" });
      doctor_id = doctor._id;
    }
    if (!doctor_id) return res.status(400).json({ message: "doctor_id is required" });

    const appointments = await Appointment.find({ doctor_id })
      .populate("patient_id", "name email phone") // 🔥 ONLY needed fields
      .populate("doctor_id", "name specialization")
      
      .sort({ createdAt: -1 });

    res.status(200).json({
      message: "Doctor appointments fetched successfully",
      appointments,
    });

  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
};

/* ---------------- EXPORTS ---------------- */

module.exports = {
  bookAppointment,
  getAppointments,
  cancelAppointment,
  // getPatientMedicalRecord,
  updateAppointmentStatus,
  getAllPendingAppointments,
  addMedicalRecord,
  getPatientHistory,
  getDoctorPendingAppointments,
  getDoctorAllAppointments,
  getAdminDashboard
};