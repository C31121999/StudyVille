import mongoose from "mongoose";

const sessionFeedbackSchema = new mongoose.Schema(
  {
    room: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true, index: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: "Session", required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true },
);

sessionFeedbackSchema.index({ session: 1, createdAt: 1 });

export default mongoose.model("SessionFeedback", sessionFeedbackSchema);
