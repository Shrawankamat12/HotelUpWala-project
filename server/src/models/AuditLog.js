import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    actorRole: String,
    action: { type: String, required: true, index: true }, 
    entityType: { type: String, required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    summary: String,
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed,
    meta: mongoose.Schema.Types.Mixed,
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ entityType: 1, entityId: 1, createdAt: -1 });
schema.index({ createdAt: -1 });
const blocked = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "findOneAndReplace",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
];
blocked.forEach((op) =>
  schema.pre(op, function immutable() {
    throw new Error("AuditLog entries are immutable");
  }),
);
schema.pre("save", async function immutableSave() {
  if (!this.isNew) throw new Error("AuditLog entries are immutable");
});
export default mongoose.model("AuditLog", schema);
