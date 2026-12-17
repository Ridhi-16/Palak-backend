const Doctor = require("../doctor/DoctorModel");
const HealthTip = require("./HealthTipModel");
const cloudinary = require("cloudinary").v2;
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

const parseList = (value) => {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r?\n/)
      : [];
  const cleaned = items.map((item) => typeof item === "string" ? item.trim() : "");
  if (cleaned.some((item) => item.length > 120)) return null;
  const nonEmpty = cleaned.filter(Boolean);
  return nonEmpty.length <= 20 ? nonEmpty : null;
};

const getTipFields = (body) => {
  const { title, content } = body;
  const thingsToEat = parseList(body.thingsToEat);
  const thingsToAvoid = parseList(body.thingsToAvoid);
  if (typeof title !== "string" || typeof content !== "string" ||
      !title.trim() || !content.trim() || title.trim().length > 120 ||
      content.trim().length > 2000 || !thingsToEat || !thingsToAvoid) {
    return null;
  }
  return { title: title.trim(), content: content.trim(), thingsToEat, thingsToAvoid };
};

const uploadTipImage = (file) => {
  if (!file) return Promise.resolve(null);
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    const error = new Error("Image uploads are unavailable. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Backend/.env.");
    error.status = 503;
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: "caresync/health-tips",
      resource_type: "image"
    }, (error, result) => {
      if (error) return reject(new Error(`Cloudinary upload failed: ${error.message}`));
      resolve({ url: result.secure_url, publicId: result.public_id });
    });
    stream.end(file.buffer);
  });
};

const getHealthTips = async (req, res) => {
  try {
    const filter = {};

    if (Number(req.user.role) === 2) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });
      filter.doctor_id = doctor._id;
    }

    const tips = await HealthTip.find(filter)
      .populate("doctor_id", "name specialization")
      .sort({ createdAt: -1 });

    res.json({ tips });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Unable to load health tips" });
  }
};

const createHealthTip = async (req, res) => {
  try {
    const fields = getTipFields(req.body);
    if (!fields) return res.status(400).json({ message: "Check the title, guidance, and food lists. Each list can contain up to 20 items." });

    const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
    if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });
    const image = await uploadTipImage(req.file);

    const tip = await HealthTip.create({
      ...fields,
      imageUrl: image?.url || "",
      imagePublicId: image?.publicId || "",
      doctor_id: doctor._id
    });
    await tip.populate("doctor_id", "name specialization");

    res.status(201).json({ message: "Health tip published", tip });
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({ message: error.message || "Unable to publish health tip" });
  }
};

const updateHealthTip = async (req, res) => {
  try {
    const fields = getTipFields(req.body);
    if (!fields) return res.status(400).json({ message: "Check the title, guidance, and food lists. Each list can contain up to 20 items." });

    const filter = { _id: req.params.id };
    if (Number(req.user.role) !== 1) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });
      filter.doctor_id = doctor._id;
    }

    const tip = await HealthTip.findOne(filter);
    if (!tip) return res.status(404).json({ message: "Health tip not found" });
    const image = await uploadTipImage(req.file);
    Object.assign(tip, fields);
    if (image) {
      tip.imageUrl = image.url;
      tip.imagePublicId = image.publicId;
    }
    await tip.save();
    await tip.populate("doctor_id", "name specialization");

    res.json({ message: "Health tip updated", tip });
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({ message: error.message || "Unable to update health tip" });
  }
};

const deleteHealthTip = async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (Number(req.user.role) !== 1) {
      const doctor = await Doctor.findOne({ userId: req.user.id, isDeleted: false });
      if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });
      filter.doctor_id = doctor._id;
    }

    const tip = await HealthTip.findOneAndDelete(filter);
    if (!tip) return res.status(404).json({ message: "Health tip not found" });

    res.json({ message: "Health tip deleted" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Unable to delete health tip" });
  }
};

module.exports = { getHealthTips, createHealthTip, updateHealthTip, deleteHealthTip };
