import mongoose from "mongoose";

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["member", "supervisor"], default: "member" },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const timerSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: ["focus", "break"], default: "focus" },
    isRunning: { type: Boolean, default: false },
    endAt: { type: Date, default: null },
    remainingSeconds: { type: Number, default: 25 * 60, min: 0 },
    cycleId: { type: String, required: true },
  },
  { _id: false },
);

const buildingSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    emoji: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 40 },
    inviteCode: { type: String, required: true, unique: true, uppercase: true },
    supervisorInviteHash: { type: String, default: null, select: false },
    supervisorInviteExpiresAt: { type: Date, default: null },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    members: { type: [memberSchema], required: true },
    timer: { type: timerSchema, required: true },
    buildings: { type: [buildingSchema], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model("Room", roomSchema);
