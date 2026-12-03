import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    subtitle: String,
    image: { url: String, publicId: String, storage: { type: String, enum: ["cloudinary", "local"] } },
    linkUrl: String,
    buttonText: { type: String, maxlength: 40 },
    placement: {
      type: String,
      enum: ["hero", "offer", "promo", "footer"],
      default: "hero",
    },
    couponCode: String,
    startsAt: Date,
    endsAt: Date,
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
schema.index({ placement: 1, active: 1, order: 1 });
export default mongoose.model("Banner", schema);
