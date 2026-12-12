# pehleCURE — Medicines & Savings Page
## Architecture, Design Specification & AI Implementation Prompt

This document defines the complete **3-Tab Apple Health Workspace** for the **Medicines & Savings** section in **pehleCURE**. It is designed for a clean two-phase rollout:
- **Phase 1 (Live Now):** Left-panel navigation button, full **Family Cabinet & Daily Dosage Schedule** (wired to real family prescriptions, `AddMedicineModal`, and `ExportPrescriptionModal`), plus polished **Coming Soon** feature panels for **AI Prescription Scanner**, **Price Compare**, and **Salt Directory**.
- **Phase 2 (Future Rollout):** Drop-in activation of Gemini Vision prescription scanning, deterministic same-salt Jan Aushadhi matching, and indicative online pharmacy price comparison—without needing to redesign the UI.

---

## 1. Navigation & Role-Based Access

| Role | Left Sidebar & Mobile Nav | Member Filter Strip | What They Can Do |
| :--- | :--- | :--- | :--- |
| **Family Manager** (`role === 'manager'`) | **Medicines & Savings** (`Pill` icon) between *Vitals & Trends* and *Food Guide* | `All Family` + individual member pills (`Dada`, `Dadi`, `Papa`, `Mummy`, etc.) | View/filter all family medicines, check off daily doses, add/delete medicines, export Rx, and preview Coming Soon tools. |
| **Normal Member** (`role === 'member'`) | **Medicines & Savings** (`Pill` icon) | Locked strictly to own profile | View & check off only their own daily dosage schedule, add/export their own Rx, and preview Coming Soon tools. Zero access to other members' prescriptions. |

---

## 2. Three-Tab Workspace Architecture (`/#/medicines`)

### Tab 1: `Family Cabinet & Schedule` *(Live & Functional)*
- **Top Metric Row (2-Column Bento):**
  1. **Today's Adherence Card:** Shows doses taken vs. total due today (e.g., `3 of 4 Doses Taken`), a clean Medical Teal progress bar, and Morning / Afternoon / Night completion counts.
  2. **Family Medicine Cabinet Summary Card:** Shows total active prescriptions across the selected member(s) + a sleek soft-teal **"Generic Savings & Price Compare — Coming Soon"** teaser badge linking to Tab 2.
- **Main 2-Column Workspace:**
  - **Left Column (`Today's Dosage Timeline`):** Grouped cleanly by `MORNING`, `AFTERNOON`, and `NIGHT` (plus `AS NEEDED`). Each medicine row shows Name, Strength/Salt subtitle, Member Name, Meal Timing (`After Breakfast`), and a large elder-friendly circular teal checkmark toggle.
  - **Right Column (`Medicine Details & Safety Panel`):** Displays details for whichever medicine is selected in the timeline—Active Composition, Dosage & Instructions, Condition tag, `Edit` / `Delete` / `Export Rx` actions, plus a clean **Price Compare — Coming Soon** callout box.

### Tab 2: `AI Rx Scan & Price Compare` *(Coming Soon Feature Panels)*
- **Card 1 — AI Prescription Scanner (Exact Copy):**
  - **Badge:** `✨ COMING SOON`
  - **Headline:** `AI Prescription Scanner — Coming Soon`
  - **Subtext:** `Soon you’ll be able to snap a photo of any prescription to automatically add medicines and find same-salt Jan Aushadhi savings.`
  - **Visual:** Clean dashed Medical Teal scan-frame illustration (`Camera` / `ScanLine` icon) with a subtle `Notify Me` / `Join Early Access` pill button.
- **Card 2 — Price Compare & Same-Salt Savings (Coming Soon):**
  - **Badge:** `🏷️ COMING SOON`
  - **Headline:** `Medicine Price Compare — Coming Soon`
  - **Subtext:** `Compare indicative prices across Jan Aushadhi and leading Indian online pharmacies to save up to 67% on exact same-salt generics—with doctor confirmation.`
  - **Visual:** Clean muted preview skeleton showing Branded vs. Jan Aushadhi comparison bars (non-interactive, clearly labeled `Launching Soon`).

### Tab 3: `Salt Directory` *(Coming Soon Feature Panel)*
- **Centered Hero Card (Exact Copy):**
  - **Badge:** `📚 LAUNCHING SOON`
  - **Headline:** `Salt Directory Launching Soon`
  - **Subtext:** `We are building a searchable database of medicine compositions, uses, and generic alternatives for your family.`
  - **Preview Chips:** Subtle non-interactive category chips (`Blood Pressure`, `Diabetes`, `Thyroid`, `Fever & Pain`, `Cholesterol`) + a secondary button to jump back to `+ Add Medicine Manually`.

---

## 3. Ready-to-Paste Implementation Prompt (For Google AI Studio / Cursor)

Copy everything inside the code block below and paste it into Google AI Studio when you are ready to build this page.

```text
Build and integrate the **Medicines & Savings** page into **pehleCURE** — including the left-panel navigation button, route `/#/medicines`, a fully functional **Family Cabinet & Schedule** tab wired to existing prescription data, and clean **Coming Soon** feature panels for **AI Prescription Scanner**, **Price Compare**, and **Salt Directory**.

---
### STRICT GUARDRAILS
1. **No Backend Breaking Changes:** Do NOT break existing `/api/medicines` routes, `AddMedicineModal`, `ExportPrescriptionModal`, `AuthContext`, `PreferencesContext`, or existing `Home.tsx` prescriptions preview.
2. **Role Privacy:**
   - Family Managers (`role === 'manager'`) can filter by `All Family` or any individual member.
   - Normal Members (`role === 'member'`) MUST only see and manage their own medicines.
3. **Theme & Accessibility Parity:**
   - Support BOTH **Apple Health Light Mode** (`#F2F2F7` canvas, `#FFFFFF` `rounded-[20px]` cards, soft shadows) AND **Pure-Black Dark Mode** (`#000000` canvas, `#0A0A0A` cards, `#1F1F1F` borders).
   - Support `A / A+ / A++` elder font scaling and `English / हिंदी` language toggle cleanly.
   - Maintain minimum `48px` touch targets for checkboxes and buttons.

---
### 1. NAVIGATION & ROUTING
1. **Desktop Left Panel (`TopHeader` / Sidebar):**
   - Add a **Medicines & Savings** button with the `Pill` icon (`lucide-react`) positioned cleanly between **Vitals & Trends** and **Food Guide** (order: `Summary`, `Family Tree`, `Vitals & Trends`, `Medicines & Savings`, `Food Guide`, `Doctor Consult`, `Settings`).
   - Route to `/#/medicines`.
   - Active state: Soft Medical Teal pill (`bg-[#E6F7F5] text-[#0D9488] font-semibold` in Light Mode; `bg-teal-950/60 text-teal-400 border border-teal-800/50` in Pure-Black Dark Mode).
   - Visible to BOTH `manager` and `member` roles.
2. **Mobile Navigation (`BottomNav`):**
   - Ensure `/#/medicines` is accessible from mobile navigation.
3. **Router (`src/App.tsx`):**
   - Add protected route `/#/medicines` rendering `src/pages/MedicinesSavings.tsx`.

---
### 2. PAGE HEADER & 3-TAB SEGMENTED CONTROL (`src/pages/MedicinesSavings.tsx`)
- **Header Row:**
  - Left: Bold title `Medicines & Savings` + muted uppercase subtitle `FAMILY CABINET • DAILY DOSAGE • SAME-SALT SAVINGS`.
  - Right: Secondary bordered `Export Rx` button (opens existing `ExportPrescriptionModal`) + primary vibrant orange (`#FF6B2B`) `+ Add Medicine` button (opens existing `AddMedicineModal`).
- **Sub-Header Controls Row:**
  - Left: Apple-style segmented tab switcher (`bg-[#E5E5EA]/70 dark:bg-neutral-900 p-1 rounded-xl`) with 3 tabs:
    1. `Family Cabinet & Schedule` (default active)
    2. `AI Rx Scan & Price Compare`
    3. `Salt Directory`
  - Right (Manager only): Horizontal member filter pills (`All Family`, plus each family member's name).

---
### 3. TAB 1 — FAMILY CABINET & SCHEDULE (100% LIVE)
Wire directly to the family's real medicines from existing services/API:
1. **Top 2-Column Summary Bento:**
   - **Card 1 — Today's Adherence:**
     - Shows `X of Y Doses Taken` (interactive local/daily checklist state for today), a crisp Medical Teal progress bar (`#0D9488`), and Morning / Afternoon / Night breakdown.
   - **Card 2 — Active Family Cabinet:**
     - Shows total active prescriptions count for the selected filter + a clean soft-teal pill `Same-Salt Savings & Price Compare — Coming Soon` that switches to Tab 2 when clicked.
2. **Main 2-Column Workspace:**
   - **Left Card — `Today's Dosage Timeline`:**
     - Groups active prescriptions into clean time sections (`MORNING`, `AFTERNOON`, `NIGHT`, `AS NEEDED`) based on each medicine's saved schedule/timing.
     - Clicking a medicine row selects it (highlighted with a subtle Medical Teal border) and updates the Right Detail Card.
     - Right side of each row has a clean circular teal checkmark button (`44px–48px` touch target) to mark today's dose as taken.
     - **Empty State:** If no medicines are added yet, show a clean welcoming empty card with a `+ Add First Medicine` orange button.
   - **Right Card — `Medicine Details & Safety`:**
     - Displays the currently selected medicine's Name, Strength/Salt chips, Condition tag, Dosage Timing & Meal Instructions (e.g., `After Breakfast`), and Member Name.
     - Action buttons: `Export Rx` and `Delete` (wired to existing delete handler with confirmation).
     - Bottom subtle bordered box: **Price Compare — Coming Soon** (`Compare Branded vs. Jan Aushadhi & online pharmacy prices soon. Always confirm any switch with your doctor.`).

---
### 4. TAB 2 — AI RX SCAN & PRICE COMPARE (COMING SOON PANELS)
Render a clean 2-column Apple Health bento layout with two calm, high-craft Coming Soon feature cards:

1. **Left Card — AI Prescription Scanner:**
   - Soft Medical Teal badge: `COMING SOON`
   - Clean dashed Medical Teal preview frame with `ScanLine` / `Camera` Lucide icon.
   - **Exact Headline:** `AI Prescription Scanner — Coming Soon`
   - **Exact Subtext:** `Soon you’ll be able to snap a photo of any prescription to automatically add medicines and find same-salt Jan Aushadhi savings.`
   - Interactive `Notify Me When Live` button (saves local preference / shows emerald `✓ You'll be notified first` state).

2. **Right Card — Medicine Price Compare:**
   - Soft Proactive Orange badge: `COMING SOON`
   - **Exact Headline:** `Online Price Compare — Coming Soon`
   - **Exact Subtext:** `Soon you’ll be able to compare indicative prices across Jan Aushadhi and leading online pharmacies to save up to 67% on exact same-salt generics.`
   - Subtle, tasteful non-interactive preview bars showing `Branded Avg. MRP` vs. `Jan Aushadhi Same-Salt` with a muted medical safety note: *"Always confirm any medicine switch with your doctor or pharmacist."*

---
### 5. TAB 3 — SALT DIRECTORY (COMING SOON PANEL)
Render a centered, serene Apple Health feature card (`max-w-2xl mx-auto`):
- Soft Medical Teal badge: `LAUNCHING SOON`
- Clean circular Medical Teal icon badge (`BookOpen` / `Search` Lucide icon).
- **Exact Headline:** `Salt Directory Launching Soon`
- **Exact Subtext:** `We are building a searchable database of medicine compositions, uses, and generic alternatives for your family.`
- Row of subtle muted preview category chips (`Blood Pressure`, `Diabetes`, `Thyroid`, `Fever & Pain`, `Acidity & GERD`, `Cholesterol`).
- Clean action row: `Notify Me` button + secondary `+ Add Medicine Manually` button (opens `AddMedicineModal`).

---
### 6. VERIFICATION
- Confirm the left panel button `Medicines & Savings` navigates to `/#/medicines` for both Manager and Member roles.
- Verify Tab 1 loads real prescriptions, toggles daily doses, opens `AddMedicineModal` and `ExportPrescriptionModal`, and respects role privacy.
- Verify Tabs 2 and 3 display the exact Coming Soon headlines and subtexts cleanly in both Apple Health Light Mode and Pure-Black Dark Mode.
- Run `npm run lint` and `npm run build` with zero errors.
```