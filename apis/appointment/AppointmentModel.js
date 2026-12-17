const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
{
  appointmentId: {
    type: String,
    unique: true
  },

  patient_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Patient",
    required: true
  },

  patientCustomId: {
    type: String,
    required: true
  },

  doctor_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Doctor",
    required: true
  },

  doctorCustomId: {
    type: String,
    required: true
  },

  receptionist_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Receptionist"
  },

  receptionistCustomId: {
    type: String
  },

  symptoms: {
    type: String,
    required: true
  },

  appointment_date: {
    type: Date,
    required: true
  },

  appointment_time: {
    type: String,
    required: true
  },

  payment: {
    amountInPaise: Number,
    currency: {
      type: String,
      default: "INR"
    },
    razorpayPaymentId: String,
    status: {
      type: String,
      enum: ["client-reported"]
    }
  },

  status: {
    type: String,
    enum: ["Pending", "Approved", "Rejected", "Completed", "Cancelled"],
    default: "Pending"
  },
 

  diagnosis: {
  type: String,
},

prescription: [
  {
    medicineName: {
      type: String,
      required: true,
    },
    dosage: {
      type: String, 
      required: true,
    },
    frequency: {
      type: String, 
      required: true,
    },
    duration: {
      type: String,
      required: true,
    },
    timing: {
      type: String, 
    },
    instructions: {
      type: String, 
    },
  },
],
  
  notes: String
},
{ timestamps: true }
);

module.exports = mongoose.model("Appointment", appointmentSchema);