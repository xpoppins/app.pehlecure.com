const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: false },
    doctorName: { type: String, required: true },
    doctor: { type: String, default: '' },
    specialty: { type: String, default: '' },
    clinic: { type: String, default: '' },
    place: { type: String, default: '' },
    date: { type: String, required: true },
    time: { type: String, default: '' },
    at: { type: Date, required: false },
    notes: { type: String, default: '' },
    note: { type: String, default: '' },
    reminder: { type: Boolean, default: true },
    feeInr: { type: Number, required: false },
    autoShareSummary: { type: Boolean, default: true },
    askGenericSwitch: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    meetingRoomCode: { type: String, default: '' },
  },
  { timestamps: true }
);

appointmentSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Appointment', appointmentSchema);