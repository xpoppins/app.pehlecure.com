const router = require('express').Router();
const { protect } = require('../middleware/auth');
const c = require('../controllers/consultController');

// Inbound signed webhook from the separate Doctor App (verified via HMAC, not user JWT)
router.post('/webhooks/doctor-events', c.handleDoctorAppWebhook);

// Patient / Family authenticated endpoints
router.use(protect);
router.get('/doctors', c.getDoctors);
router.get('/doctors/:id', c.getDoctorById);
router.post('/early-access', c.joinEarlyAccess);
router.get('/bookings', c.getBookings);
router.post('/bookings', c.createBooking);
router.delete('/bookings/:id', c.cancelBooking);

module.exports = router;
