import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    icon: String,
    group: { type: String, enum: ["hotel", "room", "both"], default: "both" },
    filterable: { type: Boolean, default: false }, // shown as a checkbox on the search page
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export default mongoose.model("Amenity", schema);
