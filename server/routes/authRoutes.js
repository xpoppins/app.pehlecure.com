const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const { protect } = require('../middleware/auth');
const c = require('../controllers/authController');

const createPasswordResetLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      message: 'Too many password reset requests from this device. Please try again in 15 minutes.',
    },
  });

const forgotPasswordLimiter = createPasswordResetLimiter();
const verifyResetOtpLimiter = createPasswordResetLimiter();
const resetPasswordLimiter = createPasswordResetLimiter();

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }
  next();
};

const emailValidation = body('email')
  .isString()
  .withMessage('Please enter a valid email address.')
  .trim()
  .isEmail()
  .withMessage('Please enter a valid email address.')
  .normalizeEmail({ gmail_remove_dots: false });

const otpValidation = body('otp')
  .isString()
  .withMessage('Please enter the 6-digit verification code.')
  .trim()
  .matches(/^\d{6}$/)
  .withMessage('Verification code must be exactly 6 digits.');

const newPasswordValidation = body('newPassword')
  .isString()
  .withMessage('Please enter a new password.')
  .isLength({ min: 8, max: 128 })
  .withMessage('Password must be at least 8 characters long.');

const joinValidation = [
  body('name')
    .isString()
    .withMessage('Please enter your full name.')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Please enter your full name.'),
  emailValidation,
  body('password')
    .isString()
    .withMessage('Please enter a password.')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be at least 6 characters long.'),
  body('inviteCode')
    .isString()
    .withMessage('Please enter the 6-character family invite code.')
    .trim()
    .isLength({ min: 6, max: 12 })
    .withMessage('Please enter the 6-character family invite code.'),
  body('gender')
    .isString()
    .withMessage('Please select your gender.')
    .isIn(['male', 'female', 'other'])
    .withMessage('Please select a valid gender.'),
  body('dob')
    .isString()
    .withMessage('Please enter your date of birth.')
    .trim()
    .isISO8601()
    .withMessage('Please enter a valid date of birth.'),
  body('relation')
    .isString()
    .withMessage('Please enter your relation to the family.')
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage('Please enter your relation to the family.'),
];

router.post('/register-manager', c.registerManager);
router.post('/join', joinValidation, handleValidationErrors, c.joinFamily);
router.post('/login', c.login);
router.post('/google-login', c.googleLogin);
router.get('/me', protect, c.me);
router.put('/preferences', protect, c.updatePreferences);
router.get('/export-data', protect, c.exportData);
router.delete(
  '/account',
  protect,
  createPasswordResetLimiter(),
  [
    body('confirmation')
      .isString()
      .trim()
      .equals('DELETE')
      .withMessage('Please type DELETE to confirm permanent account deletion.'),
  ],
  handleValidationErrors,
  c.deleteAccount
);

router.post(
  '/forgot-password',
  forgotPasswordLimiter,
  [emailValidation],
  handleValidationErrors,
  c.forgotPassword
);

router.post(
  '/verify-reset-otp',
  verifyResetOtpLimiter,
  [emailValidation, otpValidation],
  handleValidationErrors,
  c.verifyResetOtp
);

router.post(
  '/reset-password',
  resetPasswordLimiter,
  [emailValidation, otpValidation, newPasswordValidation],
  handleValidationErrors,
  c.resetPassword
);

module.exports = router;