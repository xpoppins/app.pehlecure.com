const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema(
  {
    consultationCode: { type: String, required: true, unique: true, index: true },
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    bookedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Federated doctor reference (works with local Mongo, separate Doctor DB, or external Doctor App API)
    doctorId: { type: String, required: true, trim: true, index: true },
    externalDoctorId: { type: String, default: '', trim: true, index: true },
    doctorSource: {
      type: String,
      enum: ['local', 'doctor_app', 'partner_network', 'test_sandbox'],
      default: 'local',
    },
    doctorSnapshot: {
      name: { type: String, required: true },
      specialty: { type: String, default: '' },
      qualification: { type: String, default: '' },
      hospitalAffiliation: { type: String, default: '' },
      feeInr: { type: Number, default: 0 },
    },

    // Slot & call details
    slotId: { type: String, default: '' },
    slotLabel: { type: String, default: '' },
    date: { type: String, required: true },
    time: { type: String, default: '' },
    scheduledAt: { type: Date, required: false },
    feeInr: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'refunded', 'test_waived'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['requested', 'scheduled', 'live', 'completed', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    meetingRoomCode: { type: String, required: true },

    // Consent & point-in-time clinical snapshot shared with the Doctor App
    autoShareSummary: { type: Boolean, default: true },
    askGenericSwitch: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    clinicalSnapshot: {
      bpAvg: { type: String, default: '' },
      sugarAvg: { type: String, default: '' },
      bmi: { type: String, default: '' },
      vitalityScore: { type: Number, required: false },
      activeMedications: { type: [String], default: [] },
    },

    // Digital prescription payload pushed back by the separate Doctor App via webhook
    prescriptionPayload: {
      issuedAt: { type: Date, required: false },
      summaryNotes: { type: String, default: '' },
      recommendedMedicines: { type: [mongoose.Schema.Types.Mixed], default: [] },
      genericApproved: { type: Boolean, default: false },
      followUpDate: { type: String, default: '' },
    },

    linkedAppointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: false },
  },
  { timestamps: true }
);

consultationSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = String(ret._id);
    ret.doctorName = ret.doctorSnapshot?.name || '';
    ret.specialty = ret.doctorSnapshot?.specialty || '';
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Consultation', consultationSchema);
