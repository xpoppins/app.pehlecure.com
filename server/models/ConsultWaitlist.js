const mongoose = require('mongoose');

const consultWaitlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    memberCount: { type: Number, default: 1, min: 1 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

consultWaitlistSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('ConsultWaitlist', consultWaitlistSchema);
