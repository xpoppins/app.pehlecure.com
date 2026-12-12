/**
 * =============================================================================
 * pehleCURE — Reports & Records Controller (Encrypted R2 Family Health Vault)
 * =============================================================================
 *
 * WHAT THIS CONTROLLER DOES:
 *   Handles listing, uploading, streaming, and deleting family medical reports
 *   (Prescriptions, Lab Reports, Doctor Summary PDFs) backed purely by
 *   Cloudflare R2 (`server/config/r2Storage.js`) — with ZERO MongoDB writes.
 *
 * HOW PRIVACY & SECURITY ARE ENFORCED ON EVERY REQUEST:
 *   1. Authentication: Every route runs behind existing `protect` JWT middleware.
 *   2. Family & Member Access Control:
 *      - Uses existing `checkMemberAccess(req.user, memberId)` helper so normal
 *        family members can ONLY list, upload, view, and delete THEIR OWN reports.
 *      - Family Managers (`role === 'manager'`) can manage reports for any member
 *        within their own family — never another family's records.
 *   3. Magic-Byte File Validation:
 *      - Never trusts `req.file.mimetype` or file extensions alone!
 *      - Inspects actual binary header bytes to allow ONLY real PDF, JPEG, PNG,
 *        and WebP files (blocks SVG/HTML/JS/executable uploads immediately).
 *   4. Safe Streaming Headers:
 *      - `Cache-Control: private, no-store` prevents shared proxies from caching
 *        sensitive medical documents.
 *      - `X-Content-Type-Options: nosniff` prevents browser MIME-sniffing attacks.
 *      - Filenames in `Content-Disposition` are strictly sanitized against header
 *        injection (`\r`, `\n`, quotes, slashes).
 */

const crypto = require('crypto');
const { checkMemberAccess } = require('../utils/access');
const {
  isR2Configured,
  readFamilyManifest,
  writeFamilyManifest,
  putEncryptedFile,
  getEncryptedFile,
  deleteR2Object,
} = require('../config/r2Storage');

// Configurable per-family soft vault quota:
// Default 50 MB protects Supabase Storage's 1 GB Free Tier across ~20 families.
// === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
// // Soft per-family vault quota (500 MB) to stay comfortably within R2's 10 GB Free Tier
// const FAMILY_QUOTA_BYTES = 500 * 1024 * 1024;
// === [FUTURE SCOPE: CLOUDFLARE R2 END] ===
const FAMILY_QUOTA_MB = Number(process.env.REPORTS_FAMILY_QUOTA_MB || 50);
const FAMILY_QUOTA_BYTES = FAMILY_QUOTA_MB * 1024 * 1024;

// Strict whitelist of supported document categories
const ALLOWED_CATEGORIES = new Set(['prescription', 'lab_report', 'doctor_pdf']);

// Strict format for report IDs so route params can never inject storage paths
const REPORT_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;

/**
 * Inspects the leading binary "magic bytes" of an uploaded file buffer to
 * determine its true format — completely independent of client-supplied MIME
 * types or file extensions.
 *
 * Supported formats:
 *   - PDF  : starts with `%PDF-` (25 50 44 46 2D)
 *   - JPEG : starts with FF D8 FF
 *   - PNG  : starts with 89 50 4E 47 0D 0A 1A 0A
 *   - WebP : `RIFF` at bytes 0..3 and `WEBP` at bytes 8..11
 *
 * @param {Buffer} buffer - Uploaded file bytes from Multer memory storage.
 * @returns {{ mimeType: string, ext: string } | null} Detected type or null if disallowed.
 */
function detectFileTypeByMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: 'application/pdf', ext: 'pdf' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // WebP: "RIFF" .... "WEBP"
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

/**
 * Sanitizes a user-facing report title into a safe download filename.
 * Strips newlines, quotes, path separators, and unusual symbols to prevent
 * HTTP `Content-Disposition` header injection.
 *
 * @param {string} title - Report title from manifest.
 * @param {string} ext - Verified file extension (`pdf`, `jpg`, `png`, `webp`).
 * @returns {string} Clean download filename.
 */
function sanitizeDownloadFilename(title, ext) {
  const base = String(title || 'pehlecure-report')
    .replace(/[\r\n"\\/:*?<>|]+/g, '')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 64);
  return `${base || 'pehlecure_report'}.${ext || 'pdf'}`;
}

/**
 * Computes summary counts and storage usage for the Family Vault Overview card.
 *
 * @param {Array<object>} visibleReports - Reports authorized for the caller.
 * @param {Array<object>} allFamilyReports - All reports in the family (for total quota tracking).
 * @returns {object} Vault statistics payload.
 */
function computeVaultStats(visibleReports, allFamilyReports) {
  const usedBytes = allFamilyReports.reduce(
    (sum, r) => sum + (Number(r.storedBytes || r.sizeBytes) || 0),
    0
  );
  const originalBytesTotal = allFamilyReports.reduce(
    (sum, r) => sum + (Number(r.originalSizeBytes || r.sizeBytes) || 0),
    0
  );

  return {
    totalCount: visibleReports.length,
    prescriptionCount: visibleReports.filter((r) => r.category === 'prescription').length,
    labReportCount: visibleReports.filter((r) => r.category === 'lab_report').length,
    doctorPdfCount: visibleReports.filter((r) => r.category === 'doctor_pdf').length,
    usedBytes,
    originalBytesTotal,
    quotaBytes: FAMILY_QUOTA_BYTES,
  };
}

/**
 * Strips internal R2 storage details (`storageKey`) before sending report
 * metadata to the browser so bucket structure is never exposed unnecessarily.
 *
 * @param {object} record - Raw manifest report entry.
 * @returns {object} Safe client-facing report object.
 */
function toPublicReport(record) {
  return {
    id: record.id,
    familyId: record.familyId,
    memberId: record.memberId,
    memberName: record.memberName || 'Family Member',
    title: record.title,
    category: record.category,
    labOrDoctor: record.labOrDoctor || '',
    highlightTag: record.highlightTag || '',
    reportDate: record.reportDate,
    mimeType: record.mimeType,
    ext: record.ext || 'pdf',
    originalSizeBytes: record.originalSizeBytes || record.sizeBytes || 0,
    sizeBytes: record.sizeBytes || 0,
    storedBytes: record.storedBytes || record.sizeBytes || 0,
    savedPercent: record.savedPercent || 0,
    uploadedBy: record.uploadedBy || '',
    createdAt: record.createdAt,
  };
}

/**
 * Helper guard that returns a clear HTTP 503 response when cloud storage
 * credentials (Supabase Storage S3) are not yet configured on the server.
 *
 * @param {import('express').Response} res
 * @returns {boolean} True if storage is ready; false if 503 response was sent.
 */
function ensureR2Ready(res) {
  if (!isR2Configured()) {
    // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
    // res.status(503).json({
    //   code: 'STORAGE_NOT_CONFIGURED',
    //   message:
    //     'Cloudflare R2 vault storage is not configured on this server yet. Add R2_* keys to enable cloud sync.',
    // });
    // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===
    res.status(503).json({
      code: 'STORAGE_NOT_CONFIGURED',
      message:
        'Supabase Storage is not configured yet. Add SUPABASE_S3_* keys in server/.env.',
    });
    return false;
  }
  return true;
}

/**
 * GET /api/reports
 * Lists medical reports visible to the logged-in user, ordered newest-first.
 *
 * - Managers can see all family reports and optionally filter by `?memberId=`.
 * - Normal Members strictly see ONLY reports where `report.memberId === req.user.memberId`.
 * - Optional `?category=prescription|lab_report|doctor_pdf` filter supported.
 */
exports.listReports = async (req, res, next) => {
  try {
    if (!ensureR2Ready(res)) return;

    const familyId = String(req.user.familyId);
    const manifest = await readFamilyManifest(familyId);
    const allFamilyReports = manifest.reports || [];

    // Role-based privacy isolation
    let scopedReports;
    if (req.user.role === 'manager') {
      scopedReports = allFamilyReports;
    } else {
      const ownMemberId = String(req.user.memberId || '');
      scopedReports = allFamilyReports.filter(
        (r) => String(r.memberId) === ownMemberId
      );
    }

    // Compute overview stats across all reports authorized for this user
    const stats = computeVaultStats(scopedReports, allFamilyReports);

    // Apply optional query filters for the returned list
    let filtered = scopedReports;
    if (req.user.role === 'manager' && req.query.memberId && req.query.memberId !== 'all') {
      const targetMemberId = String(req.query.memberId);
      filtered = filtered.filter((r) => String(r.memberId) === targetMemberId);
    }
    if (req.query.category && ALLOWED_CATEGORIES.has(String(req.query.category))) {
      filtered = filtered.filter((r) => r.category === String(req.query.category));
    }

    // Sort newest first by createdAt
    filtered = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    res.json({
      reports: filtered.map(toPublicReport),
      stats,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/reports
 * Uploads a single compressed prescription or lab report (image or PDF),
 * validates magic bytes, enforces access control & 500 MB family quota,
 * applies server-side Brotli + AES-256-GCM encryption, and saves to R2.
 */
exports.uploadReport = async (req, res, next) => {
  try {
    if (!ensureR2Ready(res)) return;

    // Step 1: Ensure a file was attached
    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      return res.status(400).json({ message: 'Please attach a PDF or image file to upload.' });
    }

    // Step 2: Validate real binary file signature (reject SVG, HTML, JS, spoofed files)
    const detected = detectFileTypeByMagicBytes(req.file.buffer);
    if (!detected) {
      return res.status(400).json({
        message: 'Unsupported file format. Only valid PDF, JPG, PNG, and WebP files are allowed.',
      });
    }

    // Step 3: Validate member access (Normal members can only upload for themselves)
    const requestedMemberId = req.body.memberId || req.user.memberId;
    const access = await checkMemberAccess(req.user, requestedMemberId);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    // Step 4: Validate & sanitize metadata fields
    const category = String(req.body.category || 'lab_report').trim();
    if (!ALLOWED_CATEGORIES.has(category)) {
      return res.status(400).json({
        message: 'Invalid category. Choose prescription, lab_report, or doctor_pdf.',
      });
    }

    const title = String(req.body.title || '').trim().slice(0, 120);
    if (!title) {
      return res.status(400).json({ message: 'Please enter a report title or lab name.' });
    }

    const labOrDoctor = String(req.body.labOrDoctor || '').trim().slice(0, 100);
    const highlightTag = String(req.body.highlightTag || '').trim().slice(0, 60);
    const reportDateRaw = String(req.body.reportDate || '').trim();
    const reportDate = /^\d{4}-\d{2}-\d{2}$/.test(reportDateRaw)
      ? reportDateRaw
      : new Date().toISOString().slice(0, 10);

    const familyId = String(req.user.familyId);
    const manifest = await readFamilyManifest(familyId);

    // Step 5: Enforce configurable per-family soft storage quota (default 50 MB on Supabase)
    const currentUsedBytes = (manifest.reports || []).reduce(
      (sum, r) => sum + (Number(r.storedBytes || r.sizeBytes) || 0),
      0
    );
    if (currentUsedBytes + req.file.buffer.length > FAMILY_QUOTA_BYTES) {
      return res.status(413).json({
        message: `Family vault storage limit (${FAMILY_QUOTA_MB} MB) reached. Please remove older reports first.`,
      });
    }

    // Step 6: Compress + Encrypt + Upload binary blob to private R2 bucket
    const reportId = `rep_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const { storageKey, storedBytes, contentEncoding } = await putEncryptedFile(
      familyId,
      reportId,
      req.file.buffer
    );

    const clientOriginalSize = Number(req.body.originalSizeBytes) || req.file.buffer.length;
    const effectiveOriginal = Math.max(clientOriginalSize, req.file.buffer.length);
    const savedPercent =
      effectiveOriginal > 0
        ? Math.max(0, Math.round(((effectiveOriginal - storedBytes) / effectiveOriginal) * 100))
        : 0;

    // Step 7: Append report metadata to the family's R2 manifest.json
    const newRecord = {
      id: reportId,
      familyId,
      memberId: String(access.member._id),
      memberName: access.member.name || 'Family Member',
      title,
      category,
      labOrDoctor,
      highlightTag,
      reportDate,
      mimeType: detected.mimeType,
      ext: detected.ext,
      originalSizeBytes: effectiveOriginal,
      sizeBytes: req.file.buffer.length,
      storedBytes,
      savedPercent,
      contentEncoding,
      storageKey,
      uploadedBy: req.user.name || req.user.email || 'Member',
      createdAt: new Date().toISOString(),
    };

    const updatedReports = [newRecord, ...(manifest.reports || [])];
    await writeFamilyManifest(familyId, { ...manifest, reports: updatedReports });

    const visibleReports =
      req.user.role === 'manager'
        ? updatedReports
        : updatedReports.filter((r) => String(r.memberId) === String(req.user.memberId));

    res.status(201).json({
      report: toPublicReport(newRecord),
      stats: computeVaultStats(visibleReports, updatedReports),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/reports/:id/file
 * Decrypts and streams a single report file back to an authorized user.
 * Supports `?download=1` to force a browser download via Content-Disposition.
 */
exports.streamReportFile = async (req, res, next) => {
  try {
    if (!ensureR2Ready(res)) return;

    const reportId = String(req.params.id || '');
    if (!REPORT_ID_REGEX.test(reportId)) {
      return res.status(400).json({ message: 'Invalid report identifier.' });
    }

    const familyId = String(req.user.familyId);
    const manifest = await readFamilyManifest(familyId);
    const record = (manifest.reports || []).find((r) => r.id === reportId);
    if (!record) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Enforce member-level privacy check before decrypting from R2
    const access = await checkMemberAccess(req.user, record.memberId);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    const plainBuffer = await getEncryptedFile(
      record.storageKey,
      record.contentEncoding || 'identity'
    );

    const safeFilename = sanitizeDownloadFilename(record.title, record.ext);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';

    // Strict security headers for private medical records
    res.setHeader('Content-Type', record.mimeType || 'application/octet-stream');
    res.setHeader('Content-Length', plainBuffer.length);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);

    res.send(plainBuffer);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/reports/:id
 * Permanently removes the encrypted file blob from Cloudflare R2 and deletes
 * its entry from the family's `manifest.json`.
 */
exports.deleteReport = async (req, res, next) => {
  try {
    if (!ensureR2Ready(res)) return;

    const reportId = String(req.params.id || '');
    if (!REPORT_ID_REGEX.test(reportId)) {
      return res.status(400).json({ message: 'Invalid report identifier.' });
    }

    const familyId = String(req.user.familyId);
    const manifest = await readFamilyManifest(familyId);
    const record = (manifest.reports || []).find((r) => r.id === reportId);
    if (!record) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Verify caller is authorized to delete this member's report
    const access = await checkMemberAccess(req.user, record.memberId);
    if (!access.ok) {
      return res.status(access.status).json({ message: access.message });
    }

    // Delete encrypted object first, then update manifest
    if (record.storageKey) {
      await deleteR2Object(record.storageKey).catch((err) => {
        console.warn('[reportController] R2 delete warning:', err.message);
      });
    }

    const updatedReports = (manifest.reports || []).filter((r) => r.id !== reportId);
    await writeFamilyManifest(familyId, { ...manifest, reports: updatedReports });

    const visibleReports =
      req.user.role === 'manager'
        ? updatedReports
        : updatedReports.filter((r) => String(r.memberId) === String(req.user.memberId));

    res.json({
      ok: true,
      id: reportId,
      stats: computeVaultStats(visibleReports, updatedReports),
    });
  } catch (err) {
    next(err);
  }
};
