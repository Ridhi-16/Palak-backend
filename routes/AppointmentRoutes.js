const express = require("express");
const router = express.Router();

const appointmentController = require("../apis/appointment/AppointmentController");
const requireRole = require("../middleware/requireRole");

router.post("/book-appointment", ...requireRole(4), appointmentController.bookAppointment);
router.post("/appointments", ...requireRole(1, 4), appointmentController.getAppointments);
router.post("/cancel-appointment", ...requireRole(1, 4), appointmentController.cancelAppointment);
// router.get("/patient-record/:id",appointmentController.getPatientMedicalRecord);
router.post("/update-status", ...requireRole(1, 2), appointmentController.updateAppointmentStatus);
router.post("/doctor-pending-appointments", ...requireRole(2), appointmentController.getDoctorPendingAppointments);
router.post("/pending-appointments", appointmentController.getAllPendingAppointments);
router.post("/add-medical-record", ...requireRole(2), appointmentController.addMedicalRecord);
router.post("/patient-history", appointmentController.getPatientHistory);
router.post("/doctor/all-appointments", ...requireRole(2), appointmentController.getDoctorAllAppointments);

router.post("/dashboard", ...requireRole(1), appointmentController.getAdminDashboard);

module.exports = router;
