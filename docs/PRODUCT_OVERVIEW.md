# Tawtheeq — Product Overview

## 1. Executive Summary

**Tawtheeq** (Arabic: **توثيق**, meaning *verification* and *clinical documentation*) is a Neonatal Intensive Care Unit (NICU) **Expressed Breast Milk (EBM) Safety, Inventory, and Biometric Verification Platform**.

In NICU environments, infants frequently rely on expressed breast milk stored in hospital refrigerators and fed over multiple shifts. Administering the wrong mother's milk to an infant is a preventable, high-severity clinical safety event. Tawtheeq enforces an auditable chain of custody from newborn admission and biometric enrollment through EBM bottle QR labeling, dual-nurse pre-feeding verification, consumption/discard accounting, and parent visibility.

## 2. Target Users & Personas

| Persona | System Role (`CustomUser.Role`) | Primary Responsibilities & Access Scope |
| :--- | :--- | :--- |
| **NICU Administrator / Clinical Coordinator** | `Admin` | Manages hospital staff accounts, approves or revokes Nurse verification privileges (`is_email_approved`), links Parents to their infants, oversees full NICU baby/mother registries, audits milk verification history, and monitors EBM inventory & discard trends. |
| **NICU Registered Nurse** | `Nurse` | Registers newborns and mothers, captures infant biometric reference media (face photo, footprint, retina print) and mother ID scans, logs EBM bottles & generates/reprints QR labels, records EBM feedings/discards, and executes the **Two-Nurse Safety Verification Protocol** (requires Admin approval for verification sign-offs). |
| **Parent / Guardian** | `Parent` | Secure, read-only visibility scoped strictly to their own linked infant(s): infant clinical overview, mother profile, expressed milk bottle inventory, feeding usage statistics, and verified feeding audit trail, plus personal profile and login history management. |

## 3. Core Features & Clinical User Journeys

### Journey 1: Staff Onboarding & Nurse Verification Approval
1. A Nurse or Parent registers via `/register/` (public self-registration cannot assign `Admin`).
2. Newly registered Nurses are flagged `is_email_approved = False` until a NICU Administrator verifies their identity and approves them via the Admin User Management console (`/approve-reject-nurse-email/<nurse_id>/`).
3. Every login (JWT or session) is logged in `LoginHistory` with IP address, device user agent, and timestamp.

### Journey 2: Newborn Admission, Mother Profile & Biometric Enrollment
1. A Nurse or Admin registers a newborn (`Baby`) with bilingual English (`name_en`) and Arabic (`name_ar`) names, unique Medical Record Number (`mrn`), visit number, passport/ID, birth certificate ID, date of birth, gestational age at birth, corrected gestational age (CGA), gender, birth weight (grams), and optional linked `Parent` account.
2. Clinical staff attach the `MotherInfo` record (bilingual name, age, mother MRN, obstetric history `gravida`/`para`/`abortion`, delivery date, and `Normal` vs `C-Section` delivery type) and upload a scanned `MotherID`.
3. Clinical staff upload infant biometric reference records: `BabyFacePhoto`, `BabyFootPrint`, and `BabyRetinaPrint`.

### Journey 3: EBM Bottle Intake & QR Labeling
1. When expressed breast milk arrives in the NICU, a Nurse registers an `EBMBottle` with order number, expression date, delivery date, bottle number, unique identifier, volume (mL), optional `variable_volume` flag, and optional expiration date.
2. Tawtheeq generates a scannable `BottleQRCode` PNG image encoding the bottle's `unique_number` and baby MRN (or accepts a custom uploaded QR label), ready to print and affix to the bottle.

### Journey 4: Two-Nurse Pre-Feeding Milk Verification Protocol
1. **Step 1 — Nurse 1 Initiation (`/start-verification/`)**: An approved Nurse selects the infant and bottle (by QR `unique_number` or bottle ID). A `MilkVerification` record is created in `pending` state. If the bottle belongs to a different baby, the system flags the mismatch immediately.
2. **Step 2 — Biometric & Identity Checks**: Nurse 1 executes and records applicable verification checks against the baby's enrolled biometrics and bottle QR code:
   - Face Photo + QR (`verify-face-qr/`)
   - Footprint + QR (`verify-footprint-qr/`)
   - Retina Print + QR (`verify-retina-qr/`)
   - Mother ID / Fingerprint (`verify-mother-id-fingerprint/`)
3. **Step 3 — Mismatch / Mother-ID Escalation (`/verify-with-mother-id/`)**: If a bottle QR check fails or is damaged, staff verify against the mother's ID:
   - **Matched with Mother**: Marks `match_with_mother = True` and `reprint_required = True` so staff reprint the bottle QR label and retry verification.
   - **Not Matched**: Marks verification `failed` and raises a critical clinical stop alert (*"This milk does not belong to this baby. Do not give the milk."*).
4. **Step 4 — Nurse 2 Counter-Sign (`/nurse-two-verify/<verification_id>/`)**: A **second, distinct approved nurse** (`nurse_two != nurse_one`) reviews the pending verification and confirms it. Only when the bottle belongs to the baby and no unresolved reprint/mismatch blocks it does the system mark `verified = True` and `status = 'verified'`, clearing the milk as safe to feed.

### Journey 5: EBM Feeding Usage, Discard Tracking & Analytics
1. After feeding, a Nurse records an `EBMUse` entry with `volume_used_ml`.
2. Tawtheeq validates that usage does not exceed the bottle's available volume, computes `discarded_volume_ml`, and updates the bottle's status (`consumed` / `discarded` / `in_use`).
3. Clinical dashboards and `/babies/<id>/ebm-use-stats/` surface total used bottles, total volume used (mL), total milk discards, total discarded volume, and variable-volume bottle counts.

## 4. Documented Product Assumptions

- **Biometric Matching Scope**: In this deployment, biometric verification endpoints validate that the target infant has an active enrolled biometric record (`BabyFacePhoto`, `BabyFootPrint`, `BabyRetinaPrint`, `MotherID`) and that the scanned bottle QR `unique_number` belongs to that infant, persisting the result onto the active `MilkVerification` audit record. External computer-vision/hardware biometric scanners can be plugged in behind the verification service layer without changing the API contract.
- **Parent Data Isolation**: Adding an optional `parent` foreign key on `Baby` enables real Parent-role workflows while preserving backward compatibility for babies registered without an associated parent portal account.
- **Nurse Approval Enforcement**: Admin approval (`is_email_approved = True`) gates Nurse 1 and Nurse 2 verification sign-offs while still allowing newly registered Nurses to log in, update their profile, and view their pending approval status.
