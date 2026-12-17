const express = require("express");
const multer = require("multer");
const requireRole = require("../middleware/requireRole");
const healthTipController = require("../apis/healthTip/HealthTipController");

const router = express.Router();
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return callback(new Error("Upload a JPG, PNG, or WebP image"));
    }
    callback(null, true);
  }
});

const uploadImage = (req, res, next) => {
  imageUpload.single("image")(req, res, error => {
    if (error) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ message: error.message });
    }
    next();
  });
};

router.get("/", ...requireRole(1, 2, 4), healthTipController.getHealthTips);
router.post("/", ...requireRole(2), uploadImage, healthTipController.createHealthTip);
router.put("/:id", ...requireRole(1, 2), uploadImage, healthTipController.updateHealthTip);
router.delete("/:id", ...requireRole(1, 2), healthTipController.deleteHealthTip);

module.exports = router;
