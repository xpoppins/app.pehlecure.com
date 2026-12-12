/**
 * =============================================================================
 * pehleCURE — Supabase Storage Encrypted Vault Engine (Zero MongoDB Footprint)
 * =============================================================================
 *
 * WHAT THIS MODULE DOES:
 *   Stores all family medical reports (prescriptions, lab PDFs, doctor summary
 *   PDFs) AND each family's report index (`manifest.json`) directly inside a
 *   private Supabase Storage bucket via Supabase's S3-compatible protocol
 *   (reusing `@aws-sdk/client-s3` with `forcePathStyle: true`).
 *
 * WHY WE DESIGNED IT THIS WAY:
 *   1. Zero MongoDB changes: Existing database collections, schemas, and Atlas
 *      storage stay completely untouched.
 *   2. Universal server-side compression: Before encrypting, every file is
 *      tested with Node's built-in Brotli compressor (quality 6). If Brotli
 *      makes the file smaller (common for PDFs & JSON), we store the smaller
 *      bytes; if the file is already tightly compressed (e.g. WebP/JPEG), we
 *      keep the original bytes so nothing ever grows.
 *   3. Envelope encryption at rest (AES-256-GCM): Every single file gets its
 *      own cryptographically random 12-byte IV and 16-byte authentication tag.
 *      Even if someone accessed raw bucket files, they are unreadable binary
 *      ciphertext without `REPORT_ENCRYPTION_KEY`.
 *   4. Future Cloudflare R2 migration: Because Supabase Storage and Cloudflare
 *      R2 both speak the S3 protocol and use the exact same key layout and
 *      encryption format, migrating later requires zero data re-encryption.
 *      See `futurescope_with_cloudflare.md` at the project root.
 *
 * S3 OBJECT KEY LAYOUT (strictly isolated per family):
 *   - families/<familyId>/manifest.json   -> Encrypted JSON index of reports
 *   - families/<familyId>/files/<id>.enc  -> Brotli-compressed + AES-256-GCM blob
 *
 * REQUIRED ENVIRONMENT VARIABLES (Supabase Storage S3 — Active):
 *   - SUPABASE_S3_ENDPOINT         Supabase Storage S3 endpoint URL
 *   - SUPABASE_S3_REGION           Supabase project region (e.g. ap-south-1)
 *   - SUPABASE_S3_ACCESS_KEY_ID    Supabase S3 Access Key ID
 *   - SUPABASE_S3_SECRET_ACCESS_KEY Supabase S3 Secret Access Key
 *   - SUPABASE_BUCKET_NAME         Private bucket name (e.g. pehlecure-reports)
 *   - REPORT_ENCRYPTION_KEY        32+ char secret for AES-256-GCM encryption
 *
 * // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
 * // REQUIRED ENVIRONMENT VARIABLES (Cloudflare R2 — 10 GB Free Tier, $0 Egress):
 * //   - R2_ACCOUNT_ID          Cloudflare Account ID
 * //   - R2_ACCESS_KEY_ID       R2 API Token Access Key
 * //   - R2_SECRET_ACCESS_KEY   R2 API Token Secret Key
 * //   - R2_BUCKET_NAME         Private bucket name (e.g. pehlecure-reports)
 * //   - REPORT_ENCRYPTION_KEY  32+ char secret for AES-256-GCM (keep identical!)
 * // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===
 */

const crypto = require('crypto');
const zlib = require('zlib');
const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

// AES-256-GCM framing constants: [12-byte IV][16-byte Auth Tag][Ciphertext...]
const ENCRYPTION_ALGO = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

// Cached lazy S3Client singleton so we do not recreate sockets on every request
let cachedClient = null;

/**
 * Checks whether all required Supabase Storage S3 environment variables are set.
 * (Exported name `isR2Configured` is preserved so existing controller imports
 * stay 100% backwards-compatible.)
 *
 * Calling this lazily per request lets the API return a friendly HTTP 503
 * status instead of crashing Express at startup when credentials are absent.
 *
 * @returns {boolean} True when Supabase Storage S3 is configured and ready.
 */
function isR2Configured() {
  // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
  // return Boolean(
  //   process.env.R2_ACCOUNT_ID &&
  //     process.env.R2_ACCESS_KEY_ID &&
  //     process.env.R2_SECRET_ACCESS_KEY &&
  //     process.env.R2_BUCKET_NAME
  // );
  // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===

  return Boolean(
    process.env.SUPABASE_S3_ENDPOINT &&
      process.env.SUPABASE_S3_REGION &&
      process.env.SUPABASE_S3_ACCESS_KEY_ID &&
      process.env.SUPABASE_S3_SECRET_ACCESS_KEY &&
      process.env.SUPABASE_BUCKET_NAME &&
      process.env.REPORT_ENCRYPTION_KEY
  );
}

/**
 * Returns the configured private S3 bucket name (Supabase Storage active).
 *
 * @returns {string} Private bucket name.
 */
function getBucketName() {
  // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
  // return process.env.R2_BUCKET_NAME || 'pehlecure-reports';
  // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===

  return process.env.SUPABASE_BUCKET_NAME || 'pehlecure-reports';
}

/**
 * Lazily initializes and returns an AWS SDK v3 S3Client pointed at Supabase
 * Storage's S3-compatible endpoint (`forcePathStyle: true` is REQUIRED by
 * Supabase Storage).
 *
 * @returns {S3Client} Configured S3Client instance.
 */
function getR2Client() {
  if (!isR2Configured()) {
    throw new Error('Supabase Storage is not configured.');
  }
  if (!cachedClient) {
    // === [FUTURE SCOPE: CLOUDFLARE R2 START] ===
    // cachedClient = new S3Client({
    //   region: 'auto',
    //   endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    //   credentials: {
    //     accessKeyId: process.env.R2_ACCESS_KEY_ID,
    //     secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    //   },
    // });
    // === [FUTURE SCOPE: CLOUDFLARE R2 END] ===

    cachedClient = new S3Client({
      forcePathStyle: true, // REQUIRED by Supabase Storage S3 API
      region: process.env.SUPABASE_S3_REGION || 'ap-south-1',
      endpoint: process.env.SUPABASE_S3_ENDPOINT,
      credentials: {
        accessKeyId: process.env.SUPABASE_S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.SUPABASE_S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return cachedClient;
}

/**
 * Sanitizes an identifier (familyId or reportId) before placing it inside an
 * R2 object key so path-traversal characters (`../`, `/`, `\`) can never escape
 * a family's private folder prefix.
 *
 * @param {string} rawSegment - Untrusted or database-provided identifier.
 * @returns {string} Safe alphanumeric/underscore/hyphen segment.
 */
function sanitizeKeySegment(rawSegment) {
  const cleaned = String(rawSegment || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned) {
    throw new Error('Invalid storage key segment.');
  }
  return cleaned;
}

/**
 * Derives a consistent 32-byte (256-bit) encryption key from server env vars.
 * Uses SHA-256 so any high-entropy passphrase or hex secret maps cleanly to
 * the exact 32-byte length required by AES-256-GCM.
 *
 * @returns {Buffer} 32-byte symmetric encryption key.
 */
function getEncryptionKey() {
  const secret = process.env.REPORT_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret || String(secret).length < 16) {
    throw new Error(
      'Missing REPORT_ENCRYPTION_KEY (or JWT_SECRET) for report encryption.'
    );
  }
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Attempts lossless Brotli compression (quality 6) on any buffer before
 * encrypting it for R2 storage.
 *
 * WHY QUALITY 6 + HONESTY CHECK:
 *   Quality 6 hits the sweet spot between fast upload speed and strong PDF/JSON
 *   compression. If the file is already tightly compressed (such as a WebP or
 *   JPEG photo), Brotli might not shrink it — in that case we keep the original
 *   buffer with encoding `'identity'` so storage size NEVER increases.
 *
 * @param {Buffer} plainBuffer - Unencrypted input bytes.
 * @returns {{ buffer: Buffer, encoding: 'br' | 'identity' }} Optimized payload.
 */
function compressBufferForStorage(plainBuffer) {
  try {
    const compressed = zlib.brotliCompressSync(plainBuffer, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 6,
      },
    });
    if (compressed.length < plainBuffer.length) {
      return { buffer: compressed, encoding: 'br' };
    }
  } catch (err) {
    // Non-fatal: fall back to uncompressed storage if Brotli fails on edge input
    console.warn('[r2Storage] Brotli compression skipped:', err.message);
  }
  return { buffer: plainBuffer, encoding: 'identity' };
}

/**
 * Reverses `compressBufferForStorage` after decrypting bytes fetched from R2.
 *
 * @param {Buffer} storedBuffer - Decrypted payload bytes.
 * @param {'br' | 'identity' | string} encoding - Compression algorithm used at rest.
 * @returns {Buffer} Original viewable file bytes.
 */
function decompressBufferFromStorage(storedBuffer, encoding) {
  if (encoding === 'br') {
    return zlib.brotliDecompressSync(storedBuffer);
  }
  return storedBuffer;
}

/**
 * Encrypts a binary buffer with AES-256-GCM authenticated encryption.
 * Output binary layout:
 *   [ bytes 0..11  ] 12-byte cryptographically random IV (unique per write)
 *   [ bytes 12..27 ] 16-byte GCM Auth Tag (detects any tampering)
 *   [ bytes 28..N  ] Encrypted ciphertext
 *
 * @param {Buffer} plainBuffer - Bytes to encrypt.
 * @returns {Buffer} Packed binary envelope ready for R2 upload.
 */
function encryptBuffer(plainBuffer) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]);
}

/**
 * Decrypts a binary envelope produced by `encryptBuffer`.
 * Throws an error immediately if the key is wrong or the file was tampered with.
 *
 * @param {Buffer} packedBuffer - `[IV][AuthTag][Ciphertext]` buffer from R2.
 * @returns {Buffer} Verified plaintext bytes.
 */
function decryptBuffer(packedBuffer) {
  if (!Buffer.isBuffer(packedBuffer) || packedBuffer.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('Corrupted encrypted payload.');
  }
  const key = getEncryptionKey();
  const iv = packedBuffer.subarray(0, IV_LENGTH);
  const authTag = packedBuffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = packedBuffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGO, key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Converts an AWS SDK v3 `GetObject` Body stream into a Node.js `Buffer`.
 *
 * @param {AsyncIterable<Uint8Array>} stream - R2 object response stream.
 * @returns {Promise<Buffer>} Complete object bytes.
 */
async function streamToBuffer(stream) {
  if (!stream) return Buffer.alloc(0);
  if (typeof stream.transformToByteArray === 'function') {
    const arr = await stream.transformToByteArray();
    return Buffer.from(arr);
  }
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/**
 * Builds the strict R2 object key for a family's manifest file.
 *
 * @param {string} familyId - Family MongoDB ObjectId string.
 * @returns {string} R2 key `families/<familyId>/manifest.json`.
 */
function getManifestKey(familyId) {
  return `families/${sanitizeKeySegment(familyId)}/manifest.json`;
}

/**
 * Reads and parses a family's report manifest from Supabase Storage (S3).
 * If the family has not uploaded any reports yet (`NoSuchKey`, `NotFound`,
 * HTTP 404, or Supabase HTTP 400 with `NoSuchKey`), returns a clean empty
 * manifest so callers never need special first-run setup.
 *
 * @param {string} familyId - Family identifier.
 * @returns {Promise<{ version: number, familyId: string, updatedAt: string, reports: Array<object> }>}
 */
async function readFamilyManifest(familyId) {
  const safeFamilyId = sanitizeKeySegment(familyId);
  const key = getManifestKey(safeFamilyId);

  try {
    const client = getR2Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: getBucketName(),
        Key: key,
      })
    );

    const rawBytes = await streamToBuffer(res.Body);
    if (!rawBytes.length) {
      return {
        version: 1,
        familyId: safeFamilyId,
        updatedAt: new Date().toISOString(),
        reports: [],
      };
    }

    // Decrypt manifest cleanly whether stored as:
    //  (a) Valid JSON envelope `{ encrypted: 1, encoding, data: "<base64>" }` (Supabase S3)
    //  (b) Binary encrypted envelope with S3 Metadata headers (Cloudflare R2)
    //  (c) Plain UTF-8 JSON manifest fallback
    let jsonText;
    if (rawBytes[0] === 0x7b) {
      const outer = JSON.parse(rawBytes.toString('utf8'));
      if (outer && outer.encrypted === 1 && typeof outer.data === 'string') {
        const decrypted = decryptBuffer(Buffer.from(outer.data, 'base64'));
        const decompressed = decompressBufferFromStorage(
          decrypted,
          outer.encoding || 'identity'
        );
        jsonText = decompressed.toString('utf8');
      } else {
        jsonText = rawBytes.toString('utf8');
      }
    } else if (res.Metadata && res.Metadata.encrypted === '1') {
      const decrypted = decryptBuffer(rawBytes);
      const decompressed = decompressBufferFromStorage(
        decrypted,
        res.Metadata.encoding || 'identity'
      );
      jsonText = decompressed.toString('utf8');
    } else {
      // Encrypted binary envelope without custom metadata header
      const decrypted = decryptBuffer(rawBytes);
      jsonText = decrypted.toString('utf8');
    }

    const parsed = JSON.parse(jsonText);
    return {
      version: parsed.version || 1,
      familyId: safeFamilyId,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch (err) {
    const statusCode = err?.$metadata?.httpStatusCode;
    const errName = String(err?.name || '');
    const errCode = String(err?.Code || err?.code || '');
    const errMsg = String(err?.message || '');
    const isMissingObject =
      errName === 'NoSuchKey' ||
      errName === 'NotFound' ||
      errCode === 'NoSuchKey' ||
      errCode === 'NotFound' ||
      statusCode === 404 ||
      (statusCode === 400 && /NoSuchKey|not found/i.test(errMsg));

    if (isMissingObject) {
      return {
        version: 1,
        familyId: safeFamilyId,
        updatedAt: new Date().toISOString(),
        reports: [],
      };
    }
    throw err;
  }
}

/**
 * Compresses, encrypts, and writes a family's updated report manifest back to
 * Supabase Storage with `ContentType: 'application/json'` so Supabase S3
 * validates the MIME type cleanly while keeping all family metadata AES-256-GCM
 * encrypted at rest.
 *
 * @param {string} familyId - Family identifier.
 * @param {{ version?: number, familyId?: string, reports: Array<object> }} manifest - Updated manifest.
 * @returns {Promise<void>}
 */
async function writeFamilyManifest(familyId, manifest) {
  const safeFamilyId = sanitizeKeySegment(familyId);
  const key = getManifestKey(safeFamilyId);
  const payload = {
    version: 1,
    familyId: safeFamilyId,
    updatedAt: new Date().toISOString(),
    reports: Array.isArray(manifest.reports) ? manifest.reports : [],
  };

  const jsonBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
  const { buffer: compactBuffer, encoding } = compressBufferForStorage(jsonBuffer);
  const encryptedBuffer = encryptBuffer(compactBuffer);

  // Valid JSON wrapper carrying the Brotli-compressed + AES-256-GCM ciphertext
  const envelopeJson = JSON.stringify({
    encrypted: 1,
    encoding,
    data: encryptedBuffer.toString('base64'),
  });

  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: key,
      Body: Buffer.from(envelopeJson, 'utf8'),
      ContentType: 'application/json',
      Metadata: {
        encrypted: '1',
        encoding,
      },
    })
  );
}

/**
 * Compresses (Brotli if beneficial), encrypts (AES-256-GCM), and uploads a
 * single medical report file to Cloudflare R2 under the family's private folder.
 *
 * @param {string} familyId - Family identifier.
 * @param {string} reportId - Unique report identifier.
 * @param {Buffer} plainBuffer - Validated raw file bytes (PDF / WebP / JPEG / PNG).
 * @returns {Promise<{ storageKey: string, storedBytes: number, contentEncoding: 'br' | 'identity' }>}
 */
async function putEncryptedFile(familyId, reportId, plainBuffer) {
  const safeFamilyId = sanitizeKeySegment(familyId);
  const safeReportId = sanitizeKeySegment(reportId);
  const storageKey = `families/${safeFamilyId}/files/${safeReportId}.enc`;

  // Step 1: Lossless server-side compression (only kept if strictly smaller)
  const { buffer: compactBuffer, encoding } = compressBufferForStorage(plainBuffer);

  // Step 2: Authenticated AES-256-GCM encryption with fresh random 12-byte IV
  const encryptedBuffer = encryptBuffer(compactBuffer);

  // Step 3: Store opaque ciphertext in private Cloudflare R2 bucket
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: getBucketName(),
      Key: storageKey,
      Body: encryptedBuffer,
      ContentType: 'application/octet-stream',
    })
  );

  return {
    storageKey,
    storedBytes: encryptedBuffer.length,
    contentEncoding: encoding,
  };
}

/**
 * Downloads an encrypted medical report blob from R2, verifies its GCM tag,
 * decrypts it, and reverses Brotli compression to return viewable file bytes.
 *
 * @param {string} storageKey - R2 object key from the family manifest.
 * @param {'br' | 'identity'} contentEncoding - Compression used when stored.
 * @returns {Promise<Buffer>} Viewable original PDF or image buffer.
 */
async function getEncryptedFile(storageKey, contentEncoding = 'identity') {
  const client = getR2Client();
  const res = await client.send(
    new GetObjectCommand({
      Bucket: getBucketName(),
      Key: storageKey,
    })
  );

  const encryptedBuffer = await streamToBuffer(res.Body);
  const decryptedBuffer = decryptBuffer(encryptedBuffer);
  return decompressBufferFromStorage(decryptedBuffer, contentEncoding);
}

/**
 * Permanently deletes an object (e.g., an encrypted report blob) from R2.
 *
 * @param {string} storageKey - Exact R2 key to remove.
 * @returns {Promise<void>}
 */
async function deleteR2Object(storageKey) {
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: getBucketName(),
      Key: storageKey,
    })
  );
}

module.exports = {
  isR2Configured,
  compressBufferForStorage,
  decompressBufferFromStorage,
  encryptBuffer,
  decryptBuffer,
  readFamilyManifest,
  writeFamilyManifest,
  putEncryptedFile,
  getEncryptedFile,
  deleteR2Object,
};
