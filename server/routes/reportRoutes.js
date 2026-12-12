/**
 * =============================================================================
 * pehleCURE — Reports & Records Express Router (`/api/reports`)
 * =============================================================================
 *
 * WHAT THIS ROUTER DOES:
 *   Wires authenticated HTTP endpoints for the encrypted Family Health Vault:
 *     - GET    /api/reports           -> List reports (role-scoped) + vault stats
 *     - POST   /api/reports           -> Upload compressed prescription / lab PDF
 *     - GET    /api/reports/:id/file  -> Stream or download decrypted report
 *     - DELETE /api/reports/:id       -> Delete report blob + manifest entry
 *
 * WHY THESE MIDDLEWARES ARE HERE:
 *   1. `protect` (existing JWT auth middleware) blocks all unauthenticated access.
 *   2. `multer.memoryStorage()` keeps uploaded files in RAM (never writes unencrypted
 *      temp files to server disk) and strictly caps each upload at 10 MB.
 *   3. `uploadLimiter` caps uploads at 20 per 15 minutes per IP to prevent storage
 *      abuse and protect Cloudflare R2 free-tier limits.
 */

const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/auth');
const {
  listReports,
  uploadReport,
  streamReportFile,
  deleteReport,
} = require('../controllers/reportController');

const router = express.Router();

// Maximum allowed size for a single uploaded report after client compression
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

// Keep file uploads strictly in memory — zero plaintext temp files on disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

// Dedicated rate limiter for file uploads (20 uploads per 15 min per IP)
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many report uploads in a short time. Please wait a few minutes and try again.',
  },
});

/**
 * Wraps Multer's single-file upload handler so file-size limit errors return
 * a clean HTTP 413 JSON message instead of falling through as a generic 500.
 */
function handleSingleReportUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        message: 'File is too large. Please upload a PDF or image smaller than 10 MB.',
      });
    }
    return res.status(400).json({
      message: err.message || 'Could not process the uploaded file.',
    });
  });
}

// Mount all protected report endpoints
router.get('/', protect, listReports);
router.post('/', protect, uploadLimiter, handleSingleReportUpload, uploadReport);
router.get('/:id/file', protect, streamReportFile);
router.delete('/:id', protect, deleteReport);

module.exports = router;
