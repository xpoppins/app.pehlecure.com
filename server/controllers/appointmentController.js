const crypto = require('crypto');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Member = require('../models/Member');

const ALLOWED_STATUSES = ['scheduled', 'live', 'completed', 'cancelled'];

const generateMeetingRoomCode = () =>
  `PC-${crypto.randomBytes(3).toString('hex').toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

exports.getAppointments = async (req, res, next) => {
  try {
    const filter = { familyId: req.user.familyId };

    if (req.user.role !== 'manager') {
      if (
        req.query.memberId &&
        String(req.query.memberId) !== String(req.user.memberId)
      ) {
        return res.status(403).json({ message: 'You can only view your own consultations.' });
      }
      filter.memberId = req.user.memberId;
    } else if (req.query.memberId && typeof req.query.memberId === 'string') {
      filter.memberId = req.query.memberId;
    }

    const appointments = await Appointment.find(filter).sort({ createdAt: -1, date: 1 });
    res.json(appointments);
  } catch (err) {
    next(err);
  }
};

exports.addAppointment = async (req, res, next) => {
  try {
    const body = req.body || {};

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

    const doctorName = String(body.doctorName || body.doctor || '').trim().slice(0, 120);
    const date = String(body.date || new Date().toISOString().split('T')[0]).trim().slice(0, 40);

    if (!doctorName) {
      return res.status(400).json({ message: 'Doctor name is required.' });
    }

    const payload = {
      familyId: req.user.familyId,
      memberId: targetMemberId,
      doctorName,
      doctor: doctorName,
      specialty: typeof body.specialty === 'string' ? body.specialty.trim().slice(0, 80) : '',
      clinic:
        typeof body.clinic === 'string'
          ? body.clinic.trim().slice(0, 120)
          : typeof body.place === 'string'
          ? body.place.trim().slice(0, 120)
          : '',
      place:
        typeof body.place === 'string'
          ? body.place.trim().slice(0, 120)
          : typeof body.clinic === 'string'
          ? body.clinic.trim().slice(0, 120)
          : '',
      date,
      time: typeof body.time === 'string' ? body.time.trim().slice(0, 40) : '',
      notes:
        typeof body.notes === 'string'
          ? body.notes.trim().slice(0, 500)
          : typeof body.note === 'string'
          ? body.note.trim().slice(0, 500)
          : '',
      note:
        typeof body.note === 'string'
          ? body.note.trim().slice(0, 500)
          : typeof body.notes === 'string'
          ? body.notes.trim().slice(0, 500)
          : '',
      reminder: body.reminder !== undefined ? Boolean(body.reminder) : true,
      autoShareSummary:
        body.autoShareSummary !== undefined ? Boolean(body.autoShareSummary) : true,
      askGenericSwitch:
        body.askGenericSwitch !== undefined ? Boolean(body.askGenericSwitch) : false,
      status: ALLOWED_STATUSES.includes(body.status) ? body.status : 'scheduled',
      meetingRoomCode: generateMeetingRoomCode(),
    };

    if (
      typeof body.doctorId === 'string' &&
      mongoose.Types.ObjectId.isValid(body.doctorId)
    ) {
      payload.doctorId = body.doctorId;
    }

    if (typeof body.feeInr === 'number' && Number.isFinite(body.feeInr) && body.feeInr >= 0) {
      payload.feeInr = body.feeInr;
    }

    if (body.at) {
      const parsedAt = new Date(body.at);
      if (!Number.isNaN(parsedAt.getTime())) {
        payload.at = parsedAt;
      }
    }

    const appointment = await Appointment.create(payload);
    res.status(201).json(appointment);
  } catch (err) {
    next(err);
  }
};

exports.deleteAppointment = async (req, res, next) => {
  try {
    const query = { _id: req.params.id, familyId: req.user.familyId };
    if (req.user.role !== 'manager') {
      query.memberId = req.user.memberId;
    }
    const deleted = await Appointment.findOneAndDelete(query);
    if (!deleted) {
      return res.status(404).json({ message: 'Appointment not found' });
    }
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
};