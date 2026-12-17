const express = require("express");

const router = express.Router();

const  PatientController = require("../apis/patient/PatientController");
const requireRole = require("../middleware/requireRole");

const { checkSymptoms } = require("../utility/gemini");

// Ai ka route
router.post("/symptom-checker", checkSymptoms);

router.post("/add-patient", PatientController.addPatient);
router.post("/update-patient", PatientController.updatePatient);
router.post("/patients", ...requireRole(1), PatientController.getAllPatients);
router.post("/delete-patient", ...requireRole(1), PatientController.deletePatient);
router.get("/patient/:id",PatientController.getPatientById);

module.exports = router;