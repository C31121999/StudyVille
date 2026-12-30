import mongoose from "mongoose";

const sessionEvidenceSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true, index: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    note: { type: String, trim: true, maxlength: 2000, default: "" },
    originalName: { type: String, maxlength: 180, default: "" },
    storageName: { type: String, default: null, select: false },
    contentType: { type: String, maxlength: 255, default: "" },
    size: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
);

sessionEvidenceSchema.index({ session: 1, createdAt: 1 });

export default mongoose.model("SessionEvidence", sessionEvidenceSchema);
