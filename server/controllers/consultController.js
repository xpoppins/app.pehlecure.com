const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Consultation = require('../models/Consultation');
const ConsultWaitlist = require('../models/ConsultWaitlist');
const Doctor = require('../models/Doctor');
const Member = require('../models/Member');
const {
  listDoctorsForUser,
  getDoctorByIdForUser,
  notifyDoctorAppBooking,
  verifyDoctorWebhookSignature,
} = require('../services/consultProvider');

const generateRoomCode = () =>
  `PC-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

const generateConsultationCode = () =>
  `CONS-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

exports.getDoctors = async (req, res, next) => {
  try {
    const result = await listDoctorsForUser(req.user?.email);
    const waitlistEntry = await ConsultWaitlist.findOne({ userId: req.user._id }).lean();

    return res.json({
      doctors: result.doctors,
      comingSoon: result.comingSoon,
      earlyAccessJoined: Boolean(waitlistEntry),
      provider: result.provider,
    });
  } catch (err) {
    next(err);
  }
};

exports.getDoctorById = async (req, res, next) => {
  try {
    const doctorId = String(req.params.id || '').trim();
    if (!doctorId) {
      return res.status(400).json({ message: 'Doctor ID is required.' });
    }
    const doctor = await getDoctorByIdForUser(doctorId, req.user?.email);
    if (!doctor) {
      return res.status(404).json({ message: 'Doctor not found.' });
    }
    return res.json({ doctor });
  } catch (err) {
    next(err);
  }
};

exports.joinEarlyAccess = async (req, res, next) => {
  try {
    const existing = await ConsultWaitlist.findOne({ userId: req.user._id });
    if (existing) {
      return res.status(200).json({
        joined: true,
        alreadyJoined: true,
        message: "You're already on the priority early-access list!",
      });
    }

    const memberCount = Math.max(
      1,
      await Member.countDocuments({ familyId: req.user.familyId })
    );

    await ConsultWaitlist.create({
      userId: req.user._id,
      familyId: req.user.familyId,
      email: String(req.user.email || '').toLowerCase().trim(),
      memberCount,
    });

    return res.status(201).json({
      joined: true,
      alreadyJoined: false,
      message: "You're on the Early Access List — We'll notify you first",
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(200).json({
        joined: true,
        alreadyJoined: true,
        message: "You're already on the priority early-access list!",
      });
    }
    next(err);
  }
};

exports.getBookings = async (req, res, next) => {
  try {
    const filter = { familyId: req.user.familyId };
    if (req.user.role !== 'manager') {
      if (req.query.memberId && String(req.query.memberId) !== String(req.user.memberId)) {
        return res.status(403).json({ message: 'You can only view your own consultations.' });
      }
      filter.memberId = req.user.memberId;
    } else if (req.query.memberId && typeof req.query.memberId === 'string') {
      filter.memberId = req.query.memberId;
    }

    const bookings = await Consultation.find(filter).sort({ createdAt: -1 });
    return res.json(bookings);
  } catch (err) {
    next(err);
  }
};

exports.createBooking = async (req, res, next) => {
  try {
    const body = req.body || {};

    // Strict member access check: managers can consult for any member in their family; members for self only
    let targetMemberId =
      typeof body.memberId === 'string' && body.memberId.trim()
        ? body.memberId.trim()
        : String(req.user.memberId);

    if (req.user.role !== 'manager') {
      if (targetMemberId !== String(req.user.memberId)) {
        return res
          .status(403)
          .json({ message: 'Members can only book consultations for their own profile.' });
      }
      targetMemberId = String(req.user.memberId);
    } else {
      const targetMember = await Member.findOne({
        _id: targetMemberId,
        familyId: req.user.familyId,
      });
      if (!targetMember) {
        return res.status(404).json({ message: 'Selected family member was not found.' });
      }
    }

    const doctorId = typeof body.doctorId === 'string' ? body.doctorId.trim() : '';
    const resolvedDoctor = doctorId
      ? await getDoctorByIdForUser(doctorId, req.user?.email)
      : null;

    if (!resolvedDoctor) {
      return res.status(404).json({ message: 'Selected doctor is currently unavailable.' });
    }

    const slotId = typeof body.slotId === 'string' ? body.slotId.trim().slice(0, 80) : '';
    const matchedSlot = resolvedDoctor.availableSlots?.find((s) => s.slotId === slotId);
    const slotLabel =
      matchedSlot?.label ||
      (typeof body.slotLabel === 'string' && body.slotLabel.trim()
        ? body.slotLabel.trim().slice(0, 80)
        : resolvedDoctor.nextSlotLabel);

    const meetingRoomCode = generateRoomCode();
    const consultationCode = generateConsultationCode();
    const date =
      typeof body.date === 'string' && body.date.trim()
        ? body.date.trim().slice(0, 40)
        : new Date().toISOString().split('T')[0];

    const autoShareSummary = body.autoShareSummary !== undefined ? Boolean(body.autoShareSummary) : true;
    const askGenericSwitch = body.askGenericSwitch !== undefined ? Boolean(body.askGenericSwitch) : false;
    const cleanNotes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

    const rawSnapshot = body.clinicalSnapshot && typeof body.clinicalSnapshot === 'object' ? body.clinicalSnapshot : {};
    const clinicalSnapshot = autoShareSummary
      ? {
          bpAvg: typeof rawSnapshot.bpAvg === 'string' ? rawSnapshot.bpAvg.slice(0, 40) : '',
          sugarAvg: typeof rawSnapshot.sugarAvg === 'string' ? rawSnapshot.sugarAvg.slice(0, 40) : '',
          bmi: typeof rawSnapshot.bmi === 'string' ? rawSnapshot.bmi.slice(0, 40) : '',
          vitalityScore:
            typeof rawSnapshot.vitalityScore === 'number' && Number.isFinite(rawSnapshot.vitalityScore)
              ? rawSnapshot.vitalityScore
              : undefined,
          activeMedications: Array.isArray(rawSnapshot.activeMedications)
            ? rawSnapshot.activeMedications.filter((x) => typeof x === 'string').slice(0, 15)
            : [],
        }
      : { bpAvg: '', sugarAvg: '', bmi: '', activeMedications: [] };

    // Create backward-compatible Appointment record
    const appointmentPayload = {
      familyId: req.user.familyId,
      memberId: targetMemberId,
      doctorName: resolvedDoctor.name,
      doctor: resolvedDoctor.name,
      specialty: resolvedDoctor.specialty,
      clinic: resolvedDoctor.hospitalAffiliation || 'pehleCURE Video Consult',
      place: resolvedDoctor.hospitalAffiliation || 'pehleCURE Video Consult',
      date,
      time: slotLabel,
      notes: cleanNotes,
      note: cleanNotes,
      feeInr: resolvedDoctor.feeInr,
      autoShareSummary,
      askGenericSwitch,
      status: resolvedDoctor.isOnlineNow ? 'live' : 'scheduled',
      meetingRoomCode,
    };
    if (mongoose.Types.ObjectId.isValid(resolvedDoctor.id)) {
      appointmentPayload.doctorId = resolvedDoctor.id;
    }

    const appointment = await Appointment.create(appointmentPayload);

    // Create canonical federated Consultation record
    const consultation = await Consultation.create({
      consultationCode,
      familyId: req.user.familyId,
      memberId: targetMemberId,
      bookedByUserId: req.user._id,
      doctorId: resolvedDoctor.id,
      externalDoctorId: resolvedDoctor.externalDoctorId || resolvedDoctor.id,
      doctorSource: resolvedDoctor.sourceSystem || 'local',
      doctorSnapshot: {
        name: resolvedDoctor.name,
        specialty: resolvedDoctor.specialty,
        qualification: resolvedDoctor.qualification,
        hospitalAffiliation: resolvedDoctor.hospitalAffiliation || '',
        feeInr: resolvedDoctor.feeInr,
      },
      slotId: matchedSlot?.slotId || slotId || 'default_1',
      slotLabel,
      date,
      time: slotLabel,
      feeInr: resolvedDoctor.feeInr,
      paymentStatus: resolvedDoctor.sourceSystem === 'test_sandbox' ? 'test_waived' : 'pending',
      status: resolvedDoctor.isOnlineNow ? 'live' : 'scheduled',
      meetingRoomCode,
      autoShareSummary,
      askGenericSwitch,
      notes: cleanNotes,
      clinicalSnapshot,
      linkedAppointmentId: appointment._id,
    });

    // Dispatch to external Doctor App asynchronously when configured
    notifyDoctorAppBooking(consultation).catch(() => {});

    return res.status(201).json({
      consultation,
      appointment,
    });
  } catch (err) {
    next(err);
  }
};

exports.cancelBooking = async (req, res, next) => {
  try {
    const query = { _id: req.params.id, familyId: req.user.familyId };
    if (req.user.role !== 'manager') {
      query.memberId = req.user.memberId;
    }
    const consultation = await Consultation.findOne(query);
    if (!consultation) {
      return res.status(404).json({ message: 'Consultation not found' });
    }
    consultation.status = 'cancelled';
    await consultation.save();

    if (consultation.linkedAppointmentId) {
      await Appointment.findOneAndDelete({
        _id: consultation.linkedAppointmentId,
        familyId: req.user.familyId,
      });
    }

    return res.json({ message: 'Consultation cancelled', id: consultation.id });
  } catch (err) {
    next(err);
  }
};

/**
 * Signed Webhook receiver for the future separate pehleCURE Doctor App.
 * Handles doctor availability sync, consultation status transitions, and digital Rx pushback.
 */
exports.handleDoctorAppWebhook = async (req, res, next) => {
  try {
    if (!process.env.DOCTOR_WEBHOOK_SECRET) {
      return res.status(503).json({ message: 'Doctor webhook integration is not configured.' });
    }

    const signature = req.headers['x-pehlecure-signature'];
    const rawBody = JSON.stringify(req.body || {});
    if (!verifyDoctorWebhookSignature(rawBody, signature)) {
      return res.status(401).json({ message: 'Invalid webhook signature.' });
    }

    const { event, payload } = req.body || {};
    if (typeof event !== 'string' || !payload || typeof payload !== 'object') {
      return res.status(400).json({ message: 'Malformed webhook event payload.' });
    }

    if (event === 'doctor.availability_updated' && typeof payload.externalDoctorId === 'string') {
      await Doctor.findOneAndUpdate(
        { externalDoctorId: payload.externalDoctorId },
        {
          $set: {
            isOnlineNow: Boolean(payload.isOnlineNow),
            nextSlotLabel: typeof payload.nextSlotLabel === 'string' ? payload.nextSlotLabel.slice(0, 80) : '',
            ...(Array.isArray(payload.availableSlots) ? { availableSlots: payload.availableSlots.slice(0, 20) } : {}),
          },
        }
      );
      return res.json({ ok: true, handled: event });
    }

    if (
      (event === 'consultation.status_updated' || event === 'prescription.issued') &&
      typeof payload.consultationCode === 'string'
    ) {
      const updateFields = {};
      if (['scheduled', 'live', 'completed', 'cancelled'].includes(payload.status)) {
        updateFields.status = payload.status;
      }
      if (event === 'prescription.issued' && payload.prescription && typeof payload.prescription === 'object') {
        updateFields.status = 'completed';
        updateFields.prescriptionPayload = {
          issuedAt: new Date(),
          summaryNotes: String(payload.prescription.summaryNotes || '').slice(0, 1500),
          recommendedMedicines: Array.isArray(payload.prescription.recommendedMedicines)
            ? payload.prescription.recommendedMedicines.slice(0, 25)
            : [],
          genericApproved: Boolean(payload.prescription.genericApproved),
          followUpDate: String(payload.prescription.followUpDate || '').slice(0, 40),
        };
      }

      const updated = await Consultation.findOneAndUpdate(
        { consultationCode: payload.consultationCode },
        { $set: updateFields },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ message: 'Consultation not found.' });
      }
      return res.json({ ok: true, handled: event, consultationCode: updated.consultationCode });
    }

    return res.status(200).json({ ok: true, ignored: true });
  } catch (err) {
    next(err);
  }
};
