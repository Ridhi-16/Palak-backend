const mongoose = require("mongoose");

const healthTipSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000
    },
    imageUrl: {
      type: String,
      default: ""
    },
    imagePublicId: {
      type: String,
      default: ""
    },
    thingsToEat: {
      type: [String],
      default: []
    },
    thingsToAvoid: {
      type: [String],
      default: []
    },
    doctor_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("HealthTip", healthTipSchema);
