const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String },
    googleId: { type: String, sparse: true },
    role: { type: String, enum: ['manager', 'member'], default: 'member' },
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member' },
    avatarUrl: { type: String },
    onboardingCompleted: { type: Boolean, default: false },
    preferences: {
      weightUnit: { type: String, enum: ['kg', 'lbs'], default: 'kg' },
      sugarUnit: { type: String, enum: ['mg/dL', 'mmol/L'], default: 'mg/dL' },
      defaultVitalTab: { type: String, enum: ['bp', 'sugar', 'weight'], default: 'bp' },
      voiceInputEnabled: { type: Boolean, default: true },
      reducedMotion: { type: Boolean, default: false },
      redZoneAlertsEnabled: { type: Boolean, default: true },
      confirmUnusualReadings: { type: Boolean, default: true },
      reminderMorning: { type: String, default: '08:30' },
      reminderEvening: { type: String, default: '20:30' },
    },
    resetOtpHash: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },
    resetOtpAttempts: { type: Number, default: 0, select: false },
    resetOtpLastSentAt: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    delete ret.resetOtpHash;
    delete ret.resetOtpExpires;
    delete ret.resetOtpAttempts;
    delete ret.resetOtpLastSentAt;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);