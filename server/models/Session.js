import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    cycleId: { type: String, required: true },
    goal: { type: String, required: true, trim: true, maxlength: 160 },
    completed: { type: Boolean, default: false },
    reviewed: { type: Boolean, default: false },
    reviewable: { type: Boolean, default: false },
    date: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

sessionSchema.index({ room: 1, user: 1, cycleId: 1 }, { unique: true });

export default mongoose.model("Session", sessionSchema);
