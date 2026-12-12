# pehleCURE Doctor Consult — Federated Multi-App Architecture

This document outlines how the **pehleCURE Patient App** cleanly connects to a future standalone **pehleCURE Doctor App** (whether hosted on a separate MongoDB/PostgreSQL database or as an independent microservice) without refactoring patient-side UI or auth flows.

---

## 1. Domain & Database Ownership Boundaries

| System | Owns (Source of Truth) | Shared Via Contract |
| :--- | :--- | :--- |
| **Patient App DB (`MONGO_URI`)** | `Users`, `Families`, `Members`, `Readings`, `Medicines`, `Consultations` (patient copy), `ConsultWaitlist` | Sends consented `clinicalSnapshot` + `consultationCode` on booking |
| **Doctor App DB (`DOCTOR_DB_URI` or separate DB behind `DOCTOR_APP_API_URL`)** | `Doctor` profiles, NMC KYC verification, live `availableSlots`, doctor earnings/payouts, clinical notes & digital Rx | Serves verified directory & slots; pushes status/Rx updates via signed webhook |

### Why this scales cleanly
- **Zero tight DB coupling**: `Consultation` stores `externalDoctorId` + an immutable `doctorSnapshot` (`name`, `specialty`, `qualification`, `feeInr`) and a point-in-time `clinicalSnapshot` (vitals + meds). Even if the Doctor App runs on PostgreSQL/Supabase/Firebase in another cloud region, patient history stays 100% intact.
- **Consent-by-design**: The Doctor App NEVER gets unrestricted read access to the patient's family database; it only receives the opted-in `clinicalSnapshot` for the booked member.

---

## 2. Pluggable Provider Strategy (`server/services/consultProvider.js`)

The patient backend resolves doctors automatically based on environment configuration (no frontend code changes needed):

1. **Microservice API Mode (`DOCTOR_APP_API_URL` + `DOCTOR_APP_SERVICE_KEY`)** — *Recommended for Production*:
   - `GET {DOCTOR_APP_API_URL}/v1/doctors?active=true&verified=true` (authenticated with `X-Service-Key`)
   - `POST {DOCTOR_APP_API_URL}/v1/consultations/inbound` (signed with `X-PehleCure-Signature` HMAC-SHA256)
2. **Dedicated Doctor Database Mode (`DOCTOR_DB_URI`)** — *Fastest Multi-DB Bridge*:
   - Connects directly to a separate MongoDB cluster/database via `mongoose.createConnection(process.env.DOCTOR_DB_URI)` for read-only doctor directory & slot resolution.
3. **Local MongoDB Mode (Default)**:
   - Reads verified `Doctor` documents from the primary pehleCURE database.
4. **Isolated Test Sandbox (`rakesh@sharma.in` only)**:
   - Active ONLY when 0 real doctors exist in modes 1–3 and the authenticated session email is `rakesh@sharma.in`. All other users see the Coming Soon / Early Access waitlist.

---

## 3. Signed Inbound Webhook Contract (`POST /api/consult/webhooks/doctor-events`)

When the Doctor App confirms a slot, updates availability, or issues a digital prescription, it sends a signed JSON webhook to the Patient App:

- **Header**: `X-PehleCure-Signature: <hex HMAC-SHA256 of JSON payload using DOCTOR_WEBHOOK_SECRET>`
- **Supported Events**:
  - `doctor.availability_updated`: `{ externalDoctorId, isOnlineNow, nextSlotLabel, availableSlots }`
  - `consultation.status_updated`: `{ consultationCode, status: "scheduled" | "live" | "completed" | "cancelled" }`
  - `prescription.issued`: `{ consultationCode, prescription: { summaryNotes, recommendedMedicines, genericApproved, followUpDate } }`
