const mongoose = require('mongoose');

const memberRuleSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
    },
    bpAlert: {
      type: Boolean,
      default: true,
    },
    sugarAlert: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    familyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Family',
      required: true,
      index: true,
    },
    enabled: {
      type: Boolean,
      default: true,
    },

    // Daily Wellness Reminders (Per User, IST)
    breakfastEnabled: {
      type: Boolean,
      default: true,
    },
    breakfastHourIST: {
      type: Number,
      default: 8,
      min: 6,
      max: 11,
    },
    routineEnabled: {
      type: Boolean,
      default: true,
    },
    routineHourIST: {
      type: Number,
      default: 9,
      min: 7,
      max: 21,
    },
    appointmentEnabled: {
      type: Boolean,
      default: true,
    },

    // Subscription / Plan Deadline Reminders (Manager-Only)
    planExpiryEnabled: {
      type: Boolean,
      default: true,
    },

    // Per-Member Vital Alert Rules (Role-Aware)
    memberRules: {
      type: [memberRuleSchema],
      default: [],
    },

    // Custom Vital Thresholds (Clinically Safe Defaults — Editable by Manager)
    thresholds: {
      bpLowSystolic: { type: Number, default: 90 },
      bpLowDiastolic: { type: Number, default: 60 },
      bpHighSystolic: { type: Number, default: 140 },
      bpHighDiastolic: { type: Number, default: 90 },
      sugarLow: { type: Number, default: 70 },
      sugarHigh: { type: Number, default: 200 },
    },

    // Anti-Spam Deduplication Tracking
    lastBreakfastDateIST: {
      type: String,
      default: '',
    },
    lastRoutineDateIST: {
      type: String,
      default: '',
    },
    notifiedPlanMilestones: {
      type: [String],
      default: [],
    },
    notifiedAppointmentIds: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

notificationPreferenceSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('NotificationPreference', notificationPreferenceSchema);
