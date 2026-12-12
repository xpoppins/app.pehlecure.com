# Future Scope: Migrating pehleCURE Reports Vault to Cloudflare R2

This guide documents the **preserved Cloudflare R2 integration** inside **pehleCURE** so you can migrate the **Reports & Records (Family Health Vault)** from **Supabase Storage (active today)** to **Cloudflare R2** in under 15 minutes — with **zero MongoDB changes**, **zero data re-encryption**, and **zero broken client routes**.

---

## 1. Overview & Why Migrate Later

Both **Supabase Storage** and **Cloudflare R2** expose the exact same **S3-compatible API**, so pehleCURE reuses the identical `@aws-sdk/client-s3` SDK, `AES-256-GCM` encryption envelope, Node `zlib` Brotli compression, browser-side Image/PDF compression (`fileCompressor.ts`), and IndexedDB offline vault (`reportsOfflineDb.ts`) on both providers.

| Feature | Current Active: **Supabase Storage (Free Tier)** | Future Scope: **Cloudflare R2 (Free Tier)** |
|---|---|---|
| **Storage Quota** | 1 GB total across project (`50 MB`/family soft cap) | **10 GB/month free** (`500 MB`/family soft cap) |
| **Bandwidth / Egress** | 5 GB/month free | **$0 egress forever** (unlimited free downloads) |
| **Idle Pausing** | Free projects pause after **7 days** of inactivity | **Never pauses** |
| **S3 SDK Compatibility** | `@aws-sdk/client-s3` (`forcePathStyle: true`) | `@aws-sdk/client-s3` (`region: 'auto'`) |
| **MongoDB Footprint** | **0 collections / 0 bytes** | **0 collections / 0 bytes** |
| **Encryption & Compression** | Browser Canvas/PDF + Brotli + AES-256-GCM | Identical binary format (100% portable!) |

**When to migrate:** Move to Cloudflare R2 once your active families approach ~700 MB stored on Supabase, egress nears 4–5 GB/month, or you want zero-egress / zero-pause storage at scale.

---

## 2. Exact Cloudflare R2 Code Locations Map

Every single line of original Cloudflare R2 logic has been **preserved cleanly commented out** between exact `=== [FUTURE SCOPE: CLOUDFLARE R2 START] ===` and `=== [FUTURE SCOPE: CLOUDFLARE R2 END] ===` markers:

| File Path | Exact Line Range | Function / Section | What That Commented Block Does |
|---|---|---|---|
| `server/config/r2Storage.js` | **Lines 41 – 48** | File Header JSDoc | Lists the 5 Cloudflare R2 environment variables (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `REPORT_ENCRYPTION_KEY`). |
| `server/config/r2Storage.js` | **Lines 79 – 86** | `isR2Configured()` | Checks `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` instead of `SUPABASE_S3_*`. |
| `server/config/r2Storage.js` | **Lines 104 – 106** | `getBucketName()` | Reads `process.env.R2_BUCKET_NAME` instead of `process.env.SUPABASE_BUCKET_NAME`. |
| `server/config/r2Storage.js` | **Lines 123 – 132** | `getR2Client()` | Initializes `new S3Client({ region: 'auto', endpoint: 'https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com', credentials: { ... } })`. |
| `server/controllers/reportController.js` | **Lines 43 – 46** | Top-level Quota Constant | Sets `FAMILY_QUOTA_BYTES = 500 * 1024 * 1024` (500 MB per family for R2's 10 GB free tier). |
| `server/controllers/reportController.js` | **Lines 197 – 203** | `ensureR2Ready()` | Returns HTTP `503` with `{ code: 'STORAGE_NOT_CONFIGURED' }` mentioning `R2_*` env keys. |
| `server/.env.example` | **Lines 34 – 46** | Backend Env Template | Preserves commented `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `REPORTS_FAMILY_QUOTA_MB=500`. |
| `.env.example` | **Lines 19 – 25** | Root Env Template | Mirrors commented `R2_*` placeholders at project root. |
| `src/api/reportsApi.ts` | **Lines 85 – 87** | Fallback Quota Constant | Local preview fallback quota `500 * 1024 * 1024` (500 MB per family). |
| `src/pages/Reports.tsx` | **Lines 670 – 676** | Page Header Subtitle | Original `ENCRYPTED FAMILY HEALTH VAULT • CLOUDFLARE R2 & OFFLINE READY` subtitle (English & Hindi). |
| `src/pages/Reports.tsx` | **Lines 931 – 935** | `Vault & Offline Status` Bar | Original `{formatBytes(stats.usedBytes)} / 500 MB • Cloudflare R2` storage readout. |
| `src/components/UploadReportModal.tsx` | **Lines 10 – 12** | File Header Doc | Cross-reference note linking to this Cloudflare R2 migration guide. |

---

## 3. Cloudflare R2 Storage Bucket & Folder Structure

Both Supabase Storage and Cloudflare R2 store objects under the **exact same private key hierarchy** (zero MongoDB collections are created or modified):

```text
Private Bucket: pehlecure-reports (Public Access = OFF)
└── families/
    └── <familyId>/
        ├── manifest.json            # Encrypted JSON index of all family reports
        └── files/
            ├── rep_<uuid1>.enc      # Brotli-compressed + AES-256-GCM report blob
            ├── rep_<uuid2>.enc      # Brotli-compressed + AES-256-GCM report blob
            └── ...
```

### Binary Encryption Envelope (`.enc` Files)

Every uploaded file passes through **three strict optimization & privacy layers** before hitting cloud storage:

1. **Client-Side Compression (`src/utils/fileCompressor.ts`)**:
   - **Images (JPG/PNG/WebP):** Downscaled on `<canvas>` to max `1600px` longest edge at quality `0.75` (WebP with JPEG fallback), automatically stripping all EXIF/GPS camera metadata.
   - **PDFs:** Re-saved via `pdf-lib` with `{ useObjectStreams: true, addDefaultPage: false }`.
   - **Honesty Check:** Original file is kept only if compression does not strictly reduce byte size.
2. **Server-Side Magic-Byte Validation + Brotli (`server/controllers/reportController.js` & `server/config/r2Storage.js`)**:
   - Inspects leading binary magic bytes (`%PDF-`, `FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`) — blocks SVG, HTML, JS, and spoofed extensions.
   - Runs Node built-in `zlib.brotliCompressSync` (quality 6) and stores `'br'` only when strictly smaller.
3. **Server-Side AES-256-GCM Envelope (`encryptBuffer`)**:

```text
┌───────────────────┬─────────────────────┬────────────────────────────────────────┐
│  Bytes 0 .. 11    │   Bytes 12 .. 27    │             Bytes 28 .. N              │
│  12-byte Random   │   16-byte GCM       │   AES-256-GCM Ciphertext               │
│  IV (per upload)  │   Auth Tag          │   (Brotli-compressed PDF/WebP/JPEG)    │
└───────────────────┴─────────────────────┴────────────────────────────────────────┘
```

### Zero-MongoDB Data Flow Diagram

```text
Browser (Reports.tsx + UploadReportModal.tsx)
   │ 1. compressReportFile() [Canvas WebP 0.75 / pdf-lib Flate]
   │ 2. POST /api/reports (JWT Bearer)
   ▼
Express API (server/routes/reportRoutes.js -> reportController.js)
   │ 3. protect + checkMemberAccess + magic-byte check + 50/500 MB quota
   │ 4. Brotli (zlib) + AES-256-GCM encrypt (r2Storage.js)
   ▼
S3-Compatible Object Storage (Supabase Storage today  ──▶  Cloudflare R2 later)
   │    families/<familyId>/files/<reportId>.enc
   │    families/<familyId>/manifest.json
   ▼
Browser Offline Vault (IndexedDB `pehlecure_reports_vault_v1`, 150 MB LRU, wiped on Logout)
```

---

## 4. Required Cloudflare R2 Environment Variables

When migrating to Cloudflare R2, configure these exact environment variables in your server host (Render / `server/.env`):

| Variable | Description / Where to Find It |
|---|---|
| `R2_ACCOUNT_ID` | Cloudflare Dashboard → **R2 Object Storage → Overview** (right sidebar → Account ID) |
| `R2_ACCESS_KEY_ID` | **R2 → Manage R2 API Tokens → Create API Token** (*Object Read & Write* scoped to your bucket) |
| `R2_SECRET_ACCESS_KEY` | Shown once when creating the R2 API Token |
| `R2_BUCKET_NAME` | Exact private R2 bucket name (e.g. `pehlecure-reports`, **Public Access OFF**) |
| `REPORT_ENCRYPTION_KEY` | **CRITICAL:** Keep the **EXACT SAME** `REPORT_ENCRYPTION_KEY` value you used on Supabase! Every `.enc` file and encrypted `manifest.json` copied from Supabase will then decrypt seamlessly on R2 with zero re-encryption. |
| `REPORTS_FAMILY_QUOTA_MB` | Set to `500` (raises per-family soft cap from Supabase's `50 MB` to R2's `500 MB`). |

---

## 5. Step-by-Step Migration Checklist (Supabase → Cloudflare R2)

1. **Create Private Cloudflare R2 Bucket & Token**
   - In Cloudflare Dashboard → **R2 Object Storage**, create private bucket `pehlecure-reports` (leave Public Access disabled).
   - Create an R2 API Token with **Object Read & Write** permissions restricted to `pehlecure-reports`.

2. **Copy Existing Encrypted Objects from Supabase S3 to Cloudflare R2**
   - Because all files are already compressed and encrypted with `AES-256-GCM`, simply copy the `families/` prefix byte-for-byte using **`rclone`**:
     ```bash
     # Configure two S3 remotes (`supabase` with force_path_style = true, and `r2`) via `rclone config`, then run:
     rclone sync supabase:pehlecure-reports/families r2:pehlecure-reports/families --progress
     ```
   - Alternatively, run a short one-off Node.js script using `@aws-sdk/client-s3` (`ListObjectsV2Command` → `GetObjectCommand` from Supabase S3 → `PutObjectCommand` to R2, preserving `Key`, `Body`, `ContentType`, and `Metadata`).

3. **Uncomment the Cloudflare R2 Code Blocks**
   - In `server/config/r2Storage.js`:
     - Swap `isR2Configured()` (lines **79–86**), `getBucketName()` (lines **104–106**), and `getR2Client()` (lines **123–132**) back to the commented Cloudflare R2 blocks.
     - Note: `readFamilyManifest()` already supports BOTH Supabase's JSON-wrapped encrypted manifest and binary encrypted manifests — no data conversion needed!
   - In `server/controllers/reportController.js`:
     - Optionally uncomment the `503` message at lines **197–203** (and keep `REPORTS_FAMILY_QUOTA_MB=500` or uncomment lines **43–46**).
   - In `src/pages/Reports.tsx`:
     - Update the status bar provider caption at lines **931–935** (and optionally the header subtitle at lines **670–676**).
   - In `src/api/reportsApi.ts`:
     - Optionally raise the local fallback quota constant at lines **85–87** to `500 * 1024 * 1024`.

4. **Update Environment Variables on Render / Production Host**
   - Add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `REPORTS_FAMILY_QUOTA_MB=500`.
   - **Double-check `REPORT_ENCRYPTION_KEY` is unchanged!**
   - Redeploy backend (`server/`).

5. **Verify Live Migration Before Deleting Supabase Bucket**
   - Log in to pehleCURE → open **Reports & Records**.
   - Open an older migrated report (confirms `GetObjectCommand` + `decryptBuffer` works on R2).
   - Upload a new test photo/PDF (confirms browser compression + Brotli + AES-256-GCM + `PutObjectCommand` works on R2).
   - Confirm quota shows `500 MB` in `Vault & Offline Status`.
   - Once confirmed, safely archive or delete the old Supabase Storage bucket.
