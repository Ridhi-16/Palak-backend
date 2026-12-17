const express = require("express");
const multer = require("multer");
const router = express.Router();

const DoctorController = require("../apis/doctor/DoctorController");
const requireRole = require("../middleware/requireRole");

const doctorStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "server/public/doctor");
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + unique + file.originalname);
  },
});

const doctorUpload = multer({ storage: doctorStorage });

router.post("/doctor-dashboard", ...requireRole(2), DoctorController.doctorDashboard);
router.get("/off-days", ...requireRole(2), DoctorController.getDoctorOffDays);
router.put("/off-days", ...requireRole(2), DoctorController.setDoctorOffDay);
router.post(
  "/add-doctor",
  doctorUpload.single("image"),
  DoctorController.addDoctor,
);

router.post("/doctors", DoctorController.getAllDoctors);
router.post(
  "/updateDoctor",
  doctorUpload.single("image"),
  DoctorController.updateDoctor,
);
router.post("/deleteDoctor", ...requireRole(1), DoctorController.deleteDoctor);

router.post("/add-schedule", ...requireRole(1, 2), DoctorController.addOrUpdateSchedule);
router.get("/schedule/:doctorId", DoctorController.getDoctorSchedule);
// router.delete("/delete-schedule-day", DoctorController.deleteScheduleDay);
router.put("/book-slot", ...requireRole(4), DoctorController.bookSlotById);

module.exports = router;
