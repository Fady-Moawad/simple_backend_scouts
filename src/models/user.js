const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      default: 12345678,
    },
    phone: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ["admin", "assistant", "user"],
      default: "user",
    },
    profileCompleted: {
      type: Boolean,
      default: false
    },
    phase: {
      type: String,
      default: 'جوالة'
    },
    gender: {
      type: String,
      enum: ["male", "female"],
    },

  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);