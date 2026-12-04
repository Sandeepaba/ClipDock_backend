import mongoose from "mongoose";

const downloadSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    clientId: { type: String, index: true },
    url: { type: String, required: true },
    title: String,
    platform: String,
    thumbnail: String,
    format: { type: String, enum: ["video", "audio"], default: "video" },
    quality: String,
  },
  { timestamps: true }
);

export default mongoose.model("Download", downloadSchema);
