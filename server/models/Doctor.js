const mongoose = require('mongoose');

const doctorSlotSchema = new mongoose.Schema(
  {
    slotId: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    startsAt: { type: Date, required: false },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const doctorSchema = new mongoose.Schema(
  {
    externalDoctorId: { type: String, trim: true, unique: true, sparse: true },
    sourceSystem: {
      type: String,
      enum: ['local', 'doctor_app', 'partner_network'],
      default: 'local',
    },
    name: { type: String, required: true, trim: true },
    specialty: {
      type: String,
      required: true,
      enum: ['General Physician', 'Diabetologist', 'Cardiologist', 'Elder Care'],
    },
    qualification: { type: String, required: true, trim: true },
    nmcRegistrationNo: { type: String, default: '', trim: true },
    hospitalAffiliation: { type: String, default: '', trim: true },
    bio: { type: String, default: '', trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'female' },
    experienceYears: { type: Number, required: true, min: 0 },
    languages: { type: [String], default: ['English', 'Hindi'] },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    consultCount: { type: Number, default: 0, min: 0 },
    feeInr: { type: Number, required: true, min: 0 },
    isOnlineNow: { type: Boolean, default: false },
    nextSlotLabel: { type: String, default: '' },
    availableSlots: { type: [doctorSlotSchema], default: [] },
    avatarUrl: { type: String, default: '' },
    isVerified: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

doctorSchema.index({ active: 1, isVerified: 1, specialty: 1, isOnlineNow: -1 });

doctorSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Doctor', doctorSchema);
module.exports.doctorSchema = doctorSchema;
