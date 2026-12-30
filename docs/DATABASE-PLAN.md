# Database plan (for approval)

Nothing in the code has changed yet. This document is the plan to review.

## 1. The database choice

**Where things stand today.** The app already runs on a real database: **MongoDB** (Atlas in production), through the **Mongoose** ORM. There are 51 collections (tables). Each has a primary key, foreign-key references, indexes, and `createdAt`/`updatedAt` timestamps. Almost every feature already reads from and saves to the database, including reminders, family links, health readings, language and uploaded report files (stored in GridFS). The gaps are listed in section 3.

Two ways forward:

| | **A. Keep MongoDB, make it production-grade (recommended)** | **B. Move to PostgreSQL + Prisma** |
|---|---|---|
| What changes | Add a migration system (`migrate-mongo`), soft delete on medical records, the 4 new tables below, stricter references, and one seed script | Every one of the 51 collections becomes one or more tables (about 70 in total, because lists such as prescription items and lab parameters become child tables). Every backend service (about 45 files) is rewritten from Mongoose to Prisma. Report files move out of GridFS into a table or object storage. Hosting moves from Atlas to a Postgres host |
| Risk to existing features | Low: the data layer keeps working while it is improved | High: reminders, family accounts, health tracking and languages all have to be rebuilt and retested from scratch |
| Size | About 1–2 working sessions | The largest change in the project, many sessions |
| Relational guarantees | References are checked by the app and by migrations; no database-level foreign keys | True foreign keys, constraints and transactions at the database level |
| Fit with the project | The project is a **MERN** stack (the repository is named after it). MongoDB *is* the "M" | Turns it into a PERN stack |

**Recommendation: A.** The app is not running on mock data. It already has a proper database, and moving it is a rewrite, not a setup step. PostgreSQL's real advantage is foreign keys and constraints enforced by the database itself. Option A covers most of that in the app layer and in migrations, without risking the features you asked me not to break. If PostgreSQL is a requirement (for example for marks or a report), choose B. I will then plan it module by module, keeping each feature working before moving to the next.

Either way:
- Credentials stay in `backend/.env` only, and `.env.example` lists every variable with no real values.
- Migrations live in `backend/migrations/`. A migration is never edited after it has run, and the database is never changed by hand.
- `docs/DATABASE.md` describes every table, and `CLAUDE.md` holds the permanent rule you gave.

## 2. Schema changes in this plan

### New tables

| Table | Why | Columns |
|---|---|---|
| **doctor_profiles** | Doctors are only user rows plus a schedule today; there is no profile | `user`* (FK → users, unique), `registrationNumber`, `qualification`, `specialization`, `departments[]`, `languages[]`, `experienceYears`, `consultationRoom`, `bio`, `photoUrl`, `deletedAt` |
| **user_settings** | Theme, reduced motion, welcome animation and sidebar size are saved only in the browser today | `user`* (FK → users, unique), `theme` (light/dark/system), `reduceMotion`, `showWelcome`, `sidebarCompact` |
| **message_outbox** | Previewed SMS / WhatsApp / email messages are kept in server memory and lost on restart | `channel`*, `recipientUser` (FK → users), `addressMasked`, `title`, `body`, `provider`, `status`, `reminder` (FK → reminders), `expiresAt` (auto-deleted after 30 days) |
| **rate_limit_hits** | Sign-in and booking limits are counted in server memory (lost on restart, not shared between servers) | `key`* (unique with window), `windowStart`*, `count`, `expiresAt` (auto-deleted) |
| **changelog** | Created by `migrate-mongo`: records which migrations have run | `fileName`, `appliedAt` |

### Changes to existing tables
- **Soft delete** (`deletedAt`, `deletedBy`) on every medical record: visits, next visits, medication plans, health readings, patient reports, prescriptions, dispensing records, lab requests and results, vaccination records, referrals, appointments, family links, households and follow-up tasks. Today only patients have it. Removing a health reading or a report will hide it instead of erasing it.
- **health_readings.source**: drop the internal `seed` value.
- **notifications**: add `titleKey`/`messageKey`/`vars`, so staff alerts such as "Critical lab result" (stored in English today) show in each person's language.
- **Indexes**: created by migrations instead of on app start (`autoIndex` turned off in production), plus `deletedAt` on the tables gaining soft delete.

## 3. Hard-coded data, browser-only data and wording found

### Screens showing fixed or placeholder content
| # | Where | What it shows now | Fix |
|---|---|---|---|
| 1 | **Visit history** (`/patients/visits`) | A placeholder card ("Visit timeline workspace ready") | A real list of visits from the database, with search and filters (doctor, date, diagnosis) |
| 2 | **Calendar** (`/appointments/calendar`) | A placeholder ("Scheduling grid placeholder") | A real week/day calendar of appointments from the database |
| 3 | **Dashboard → Clinical signals** (`CareHighlights.jsx`) | Made-up figures: "12 antenatal diabetic patients", "84% follow-ups", "one village shows a mild spike" | Figures calculated from the database: high-risk patients, follow-up adherence, out-of-range readings, village trend |
| 4 | `ModulePages.jsx` | 10 unused placeholder pages with fixed numbers (not linked from the menu) | Delete the unused code |
| 5 | Clinic and organisation name defaults (`system-setting.service.js`, `tenant.service.js`) | "Rural PHC", "Default Rural Health Organization" in code | Read from the organizations / facilities tables, created by the seed or admin setup |
| 6 | Patient QR codes (patient details and list) | Generated by an outside Google service that has been shut down | Generated inside the app from the patient's stored QR value |
| 7 | Help centre and About page | Fixed text written in the code (About reads like a project report: "Problem statement", "Proposed solution") | Help stays as translated app text (it is content, not data). About becomes a product page showing clinic details from the database |

### Saved only in the browser (not in the database)
Theme, reduced motion, welcome animation and sidebar size: these move to **user_settings**. The sign-in session and the language cache stay in the browser, as they should; language is already saved per account.

### Saved only in server memory
The message preview outbox and rate-limit counters move to **message_outbox** and **rate_limit_hits**.

### Visible "demo / test / mock" wording (35 texts)
| Where | Now | New wording (English; Tamil updated to match) |
|---|---|---|
| Sign-in page | "Default admin is preseeded for the academic demo environment." | Removed |
| Footer | "Academic demonstration project. This application is not an official Government of Tamil Nadu service" | "RHMS – Rural Primary Health and Visit History Management System. Not an official Government of Tamil Nadu service." (the not-official notice stays, so nobody mistakes it for a government service) |
| Patient settings | "Send me a test reminder", "Test reminder sent" | "Check my reminders": sends one now, so the patient can see it arrives |
| Admin → Reminders | "Test tools", "Test mode on", "Run test", "Test outbox", "Mock — goes to the test outbox", "Run `npm run seed:reminders` for demo data" | "Time simulation" (run the engine as of a later time), "Message preview" (messages not sent because no provider key is set), "Preview only (no provider key)". The empty log says "Reminders appear here as they become due." |
| Reminder sent by the check | "Test reminder / This is a test…" | "Reminder check / Your reminders will arrive like this." |
| Unused placeholder pages | "staged", "placeholder", "mock analytics shell" | Deleted with the code |

**Medical words kept:** "lab test", "test name", "collect sample" and "sample collected" are the clinical names for laboratory tests and specimens, not demo wording, so they stay. I can switch them to "investigation" / "specimen" if you prefer.

## 4. Seed data
One command, `npm run db:seed`, replaces the 6 separate scripts. It builds a complete, realistic, fictional clinic:
- 1 organisation, 3 facilities (PHC Kalguddapatti, HSC Mathur and the district hospital), clinic hours Mon–Sat 9:00–1:00 and 4:00–6:00
- 1 admin, 4 doctors with profiles (general medicine, paediatrics, obstetrics, dental), 2 receptionists, a pharmacist, a lab technician and 2 health workers
- About 60 patients with Tamil names across 6 villages, including families linked in the app
- 6 weeks of appointments, queue tokens, visits, prescriptions with real medicines and doses (Metformin 500 mg, Amlodipine 5 mg, Paracetamol 650 mg…), lab requests and results, vaccinations, and next visits
- Medicine stock with batches and expiry dates, and suppliers
- 4 weeks of BP and sugar readings for the patients with long-term conditions, and tracking plans
- Reminders and notification history that match the data

It is safe to run again, refuses to run on production unless `--force` is passed, and nothing in the app shows that data came from it. When a new user has no data, each screen shows a proper empty state ("No visits yet", with what to do next).

## 5. Steps after approval
1. Add `migrate-mongo`. The first migrations create indexes, add soft-delete fields and the new tables, and move the browser-only settings.
2. Connect the missing pieces: Visit history, Calendar, Clinical signals, doctor profiles, user settings, outbox, rate limits, app-generated QR codes and translated staff alerts.
3. Remove the demo wording and the unused placeholder code; add empty states.
4. Write `db:seed`, `docs/DATABASE.md` and `CLAUDE.md`.
5. Test each screen in the browser: create, view, edit and delete. Then refresh, restart the server, and check the data is still there. Re-check reminders, family accounts, Tamil and health tracking.
6. Write the setup commands for a new computer.

## 6. Full schema (current tables, with this plan's changes)

`*` = required. Every table also has `_id` (primary key), `createdAt` and `updatedAt`.

### People and access

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **users**<br> | `fullName`*, `email`*, `phone`, `passwordHash`*, `role`*, `avatarUrl`, `isActive`, `organizationRef`, `primaryFacilityRef`, `allowedFacilities`, `allowedDepartments`, `regionScope`, `tenantRole`, `activeFacilityRef`, `temporaryAssignments`, `loginHistory`, `refreshTokens`, `activeSessions`, `resetPasswordTokenHash`, `resetPasswordExpiresAt`, `permissions`, `patientRef`, `mustChangePassword`, `lastLoginAt` | organizationRef → organizations<br>primaryFacilityRef → facilitys<br>allowedFacilities → facilitys (many)<br>activeFacilityRef → facilitys<br>patientRef → patients | `email`, `role`, `isActive`, `organizationRef`, `primaryFacilityRef`, `patientRef`, `fullName+email+phone` |
| **patients**<br>soft delete ✓ | `patientId`*, `qrCodeValue`*, `photoUrl`, `firstName`*, `lastName`*, `fullName`*, `dateOfBirth`, `age`, `gender`*, `phone`*, `aadhaarNumber`, `bloodGroup`, `email`, `address.village`, `address.district`, `address.state`, `address.pinCode`, `guardianName`, `emergencyContact`, `occupation`, `insurance`, `disability`, `medicalFlags.medicalHistory`, `medicalFlags.allergies`, `medicalFlags.chronicDiseases`, `medicalFlags.currentMedications`, `vitals.heightCm`, `vitals.weightKg`, `vitals.bmi`, `documents`, `organizationRef`, `facilityRef`, `homeFacilityRef`, `status`, `registeredBy`, `createdBy`*, `updatedBy`, `archivedAt`, `deletedAt` | organizationRef → organizations<br>facilityRef → facilitys<br>homeFacilityRef → facilitys | `patientId`, `fullName`, `phone`, `aadhaarNumber`, `address.village`, `organizationRef`, `facilityRef`, `homeFacilityRef`, `deletedAt`, `phone+deletedAt`, `createdAt+deletedAt`, `facilityRef+createdAt+deletedAt`, `fullName+patientId+phone+aadhaarNumber+address.village` |
| **familylinks**<br>**+ soft delete (new)** | `managerUser`*, `managerPatient`*, `memberPatient`*, `relation`, `nickname`, `status`, `origin`*, `notifyManager`, `approvedBy`, `approvedByRole`, `approvedAt`, `endedBy`, `endedAt` | managerUser → users<br>managerPatient → patients<br>memberPatient → patients<br>approvedBy → users<br>endedBy → users | `managerUser`, `memberPatient`, `status`, `managerUser+memberPatient` |
| **households**<br>**+ soft delete (new)** | `householdId`*, `familyName`*, `village`*, `address`, `headOfHousehold`, `contactNumber`, `assignedHealthWorkerRef`, `assignedHealthWorkerName`, `notes`, `members`, `organizationRef`, `facilityRef`, `createdBy`, `updatedBy` | assignedHealthWorkerRef → users<br>organizationRef → organizations<br>facilityRef → facilitys<br>createdBy → users<br>updatedBy → users | `householdId`, `familyName`, `village`, `members.patientId`, `organizationRef`, `facilityRef`, `householdId+familyName+village+headOfHousehold` |
| **pushsubscriptions**<br> | `user`*, `endpointHash`*, `endpoint`*, `subscription`*, `userAgent`, `lastUsedAt`, `activeStatus` | user → users | `user`, `endpointHash` |
| **notificationpreferences**<br> | `user`, `patient`, `emailEnabled`, `smsEnabled`, `pushEnabled`, `inAppEnabled`, `appointmentReminders`, `followUpReminders`, `labNotifications`, `vaccinationReminders`, `pharmacyNotifications`, `securityAlerts`, `preferredLanguage`, `languageChosenAt`, `quietHoursStart`, `quietHoursEnd`, `timezone` | user → users<br>patient → patients | `user` |
| **reminderpreferences**<br> | `patientRef`*, `visitReminders`, `doseReminders`, `refillReminders`, `expiryReminders`, `missedVisitReminders`, `healthCheckReminders`, `channels.push`, `channels.sms`, `channels.whatsapp`, `channels.email`, `slotTimes.morning`, `slotTimes.afternoon`, `slotTimes.night`, `updatedBy` | patientRef → patients<br>updatedBy → users | `patientRef` |

### Clinic setup

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **organizations**<br> | `organizationCode`*, `name`*, `type`, `logo`, `address.line1`, `address.line2`, `address.district`, `address.state`, `address.pinCode`, `contactDetails.phone`, `contactDetails.email`, `registrationDetails`, `defaultLanguage`, `timezone`, `activeStatus`, `dataRetentionPolicy`, `securityPolicy`, `featureFlags`, `createdBy` | createdBy → users | `organizationCode` |
| **facilities**<br> | `facilityCode`*, `organization`*, `parentFacility`, `facilityType`, `name`*, `shortName`, `address.line1`, `address.district`, `address.block`, `address.village`, `address.state`, `address.pinCode`, `latitude`, `longitude`, `phone`, `email`, `workingHours`, `departments`, `services`, `branding`, `tokenConfiguration`, `notificationConfiguration`, `languageConfiguration`, `activeStatus` | organization → organizations<br>parentFacility → facilitys | `facilityCode`, `organization`, `parentFacility`, `organization+name` |
| **doctorschedules**<br> | `doctorRef`*, `workingDays`, `shiftStart`*, `shiftEnd`*, `breakPeriods`, `slotDuration`, `maximumAppointments`, `department`*, `consultationRoom`, `unavailableDates`, `leaveDates`, `activeStatus` | doctorRef → users | `doctorRef` |
| **systemsettings**<br> | `key`*, `value`*, `updatedBy` | updatedBy → users | `key` |
| **featureflags**<br> | `key`*, `description`, `enabled`, `environmentScope`, `organizationScope`, `facilityScope`, `roleScope`, `userScope` | organizationScope → organizations (many)<br>facilityScope → facilitys (many)<br>userScope → users (many) | `key` |
| **integrationconnections**<br> | `provider`*, `environment`, `enabledStatus`, `lastSuccessfulRequest`, `lastFailedRequest`, `errorCategory`, `retryCount`, `queueDepth`, `credentialExpiryWarningAt`, `metadata` | — | `provider` |
| **devices**<br> | `deviceId`*, `organization`*, `facility`*, `deviceType`, `assignedUser`, `name`*, `platform`, `appVersion`, `lastSeen`, `pushToken`, `trustedStatus`, `revokedAt` | organization → organizations<br>facility → facilitys<br>assignedUser → users | `deviceId`, `organization`, `facility` |

### Appointments and queue

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **appointments**<br>**+ soft delete (new)** | `appointmentNumber`*, `patientRef`*, `patientId`*, `organizationRef`, `facilityRef`, `doctorRef`, `doctorName`, `department`*, `appointmentDate`*, `startTime`*, `endTime`*, `appointmentType`, `bookingSource`, `reason`*, `symptomsSummary`, `priority`, `status`, `tokenRef`, `queueEntryRef`, `checkedInAt`, `consultationStartedAt`, `consultationCompletedAt`, `cancelledAt`, `cancellationReason`, `missedAt`, `rescheduledFrom`, `rescheduledTo`, `followUpForVisit`, `createdBy`, `updatedBy`, `notes`, `isArchived`, `slotKey` | patientRef → patients<br>organizationRef → organizations<br>facilityRef → facilitys<br>doctorRef → users<br>tokenRef → queue_entrys<br>queueEntryRef → queue_entrys<br>rescheduledFrom → appointments<br>rescheduledTo → appointments<br>followUpForVisit → visits<br>createdBy → users<br>updatedBy → users | `appointmentNumber`, `patientRef`, `patientId`, `organizationRef`, `facilityRef`, `doctorRef`, `department`, `appointmentDate`, `priority`, `status`, `isArchived`, `doctorRef+appointmentDate+startTime`, `slotKey`, `patientRef+appointmentDate+status`, `patientId+appointmentDate`, `appointmentDate+status`, `facilityRef+appointmentDate+status` |
| **queueentries**<br> | `tokenNumber`*, `displayToken`*, `appointmentRef`, `patientRef`*, `patientId`*, `patientName`*, `doctorRef`, `doctorName`, `department`*, `queueDate`*, `queueType`, `priority`, `status`, `checkedInAt`, `calledAt`, `consultationStartedAt`, `completedAt`, `skippedAt`, `skippedCount`, `estimatedWaitMinutes`, `position`, `createdBy`, `emergencyReason`, `noShowReason` | appointmentRef → appointments<br>patientRef → patients<br>doctorRef → users<br>createdBy → users | `displayToken`, `patientId`, `department`, `queueDate`, `priority`, `status`, `queueDate+department+status`, `doctorRef+queueDate+status`, `patientId+queueDate`, `queueDate+displayToken` |

### Visits and care plan

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **visits**<br>**+ soft delete (new)** | `visitId`*, `patientId`*, `patientRef`*, `organizationRef`, `facilityRef`, `doctorRef`, `doctorName`, `symptoms`, `complaint`, `symptomDuration`, `provisionalDiagnosis`, `diagnosis`, `vitals.heightCm`, `vitals.weightKg`, `vitals.bmi`, `vitals.pulse`, `vitals.temperatureC`, `vitals.bloodPressure`, `vitals.respiratoryRate`, `vitals.spo2`, `vitals.bloodGlucose`, `vitals.painScore`, `advice`, `prescription`, `labRequests`, `notes`, `followUpDate`, `attachments`, `visitDate`, `visitStatus`, `createdBy`, `appointmentRef`, `queueEntryRef` | patientRef → patients<br>organizationRef → organizations<br>facilityRef → facilitys<br>doctorRef → users<br>createdBy → users<br>appointmentRef → appointments<br>queueEntryRef → queue_entrys | `visitId`, `patientId`, `organizationRef`, `facilityRef`, `visitDate`, `patientId+visitDate`, `facilityRef+visitDate` |
| **nextvisits**<br>**+ soft delete (new)** | `patientRef`*, `patientId`*, `facilityRef`, `doctorRef`, `doctorName`, `scheduledAt`*, `reason`, `notes`, `status`, `cancelReason`, `cancelledAt`, `completedAt`, `missedAt`, `rescheduleHistory`, `version`, `createdBy`, `updatedBy` | patientRef → patients<br>facilityRef → facilitys<br>doctorRef → users<br>createdBy → users<br>updatedBy → users | `patientRef`, `patientId`, `facilityRef`, `doctorRef`, `scheduledAt`, `status`, `patientRef+status+scheduledAt` |
| **medicationplans**<br>**+ soft delete (new)** | `patientRef`*, `patientId`*, `facilityRef`, `doctorRef`, `doctorName`, `visitRef`, `name`*, `strength`, `form`, `dose`*, `slots`, `foodTiming`, `instructions`, `startDate`*, `endDate`*, `expiryDate`, `status`, `stopReason`, `stoppedAt`, `version`, `createdBy`, `updatedBy` | patientRef → patients<br>facilityRef → facilitys<br>doctorRef → users<br>visitRef → visits<br>createdBy → users<br>updatedBy → users | `patientRef`, `patientId`, `facilityRef`, `endDate`, `status`, `patientRef+status+endDate` |
| **medicationdoses**<br> | `medicationRef`*, `patientRef`*, `date`*, `slot`*, `scheduledFor`*, `status`, `takenAt`, `remindedAt` | medicationRef → medication_plans<br>patientRef → patients | `medicationRef+scheduledFor`, `patientRef+date`, `status+scheduledFor` |
| **healthreadings**<br>**+ soft delete (new)** | `patientRef`*, `patientId`*, `metric`*, `systolic`, `diastolic`, `value`, `context`, `unit`*, `takenAt`*, `note`, `status`, `enteredBy`*, `enteredByName`, `source` | patientRef → patients<br>enteredBy → users | `patientId`, `patientRef+metric+takenAt`, `patientRef+takenAt` |
| **healthtrackingplans**<br> | `patientRef`*, `patientId`*, `items`, `note`, `status`, `version`, `setBy`, `setByName` | patientRef → patients<br>setBy → users | `patientRef`, `patientId`, `status` |
| **patientreports**<br>**+ soft delete (new)** | `patientRef`*, `patientId`*, `title`*, `category`, `reportDate`*, `notes`, `fileId`*, `fileName`*, `mimeType`*, `size`*, `uploadedBy`*, `uploadedByName`, `uploadedByRole` | patientRef → patients<br>uploadedBy → users | `patientRef`, `patientId`, `category`, `patientRef+reportDate` |
| **referrals**<br>**+ soft delete (new)** | `referralNumber`*, `patient`*, `sourceFacility`*, `sourceDoctor`, `destinationFacility`*, `destinationDepartment`, `destinationDoctor`, `reason`*, `urgency`, `clinicalSummary`, `selectedDocuments`, `consent`, `status`, `sentAt`, `acceptedAt`, `scheduledAt`, `completedAt`, `outcomeSummary`, `createdBy`, `updatedBy` | patient → patients<br>sourceFacility → facilitys<br>sourceDoctor → users<br>destinationFacility → facilitys<br>destinationDoctor → users<br>consent → consents<br>createdBy → users<br>updatedBy → users | `referralNumber`, `patient`, `sourceFacility`, `destinationFacility`, `status` |
| **consents**<br> | `patient`*, `organization`*, `sourceFacility`*, `receivingFacility`*, `consentType`*, `purpose`*, `scope`, `grantedAt`, `expiresAt`, `revokedAt`, `status`, `capturedBy`, `method`, `document`, `metadata` | patient → patients<br>organization → organizations<br>sourceFacility → facilitys<br>receivingFacility → facilitys<br>capturedBy → users | `patient`, `organization`, `sourceFacility`, `receivingFacility`, `status`, `patient+sourceFacility+receivingFacility+consentType+status` |
| **followuptasks**<br>**+ soft delete (new)** | `taskNumber`*, `patientRef`, `patientId`, `patientName`, `householdRef`, `village`, `category`, `reason`*, `dueDate`*, `assignedUserRef`, `assignedToName`, `assignedRole`, `status`, `lastContactAt`, `lastContact`, `notes`, `organizationRef`, `facilityRef`, `createdBy`, `updatedBy` | patientRef → patients<br>householdRef → households<br>assignedUserRef → users<br>organizationRef → organizations<br>facilityRef → facilitys<br>createdBy → users<br>updatedBy → users | `taskNumber`, `patientRef`, `patientId`, `householdRef`, `village`, `category`, `dueDate`, `assignedUserRef`, `status`, `organizationRef`, `facilityRef` |

### Prescriptions and pharmacy

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **prescriptions**<br>**+ soft delete (new)** | `prescriptionNumber`*, `patientId`*, `patientRef`*, `visitRef`*, `doctorRef`, `doctorName`, `items`, `status`, `issuedAt`, `dispensedAt`, `dispensedBy`, `partialDispensingReason`, `pharmacistNotes`, `substitutionRequests` | patientRef → patients<br>visitRef → visits<br>doctorRef → users<br>dispensedBy → users | `prescriptionNumber`, `patientId`, `visitRef`, `status`, `patientId+issuedAt` |
| **dispensingrecords**<br>**+ soft delete (new)** | `prescriptionRef`*, `patientId`*, `patientRef`*, `visitRef`*, `pharmacistRef`, `items`, `dispensedAt`, `notes`, `acknowledgement` | prescriptionRef → prescriptions<br>patientRef → patients<br>visitRef → visits<br>pharmacistRef → users | `prescriptionRef`, `patientId` |
| **medicines**<br> | `genericName`*, `brandName`, `medicineCode`*, `category`, `dosageForm`, `strength`, `unit`, `manufacturer`, `storageConditions`, `prescriptionRequired`, `activeStatus`, `minimumStockLevel`, `reorderLevel`, `createdBy`, `updatedBy` | createdBy → users<br>updatedBy → users | `genericName`, `brandName`, `medicineCode`, `category`, `activeStatus`, `genericName+brandName+manufacturer` |
| **medicinebatches**<br> | `medicineRef`*, `batchNumber`*, `supplierRef`, `manufactureDate`, `expiryDate`*, `purchasePrice`, `unitCost`, `receivedQuantity`*, `availableQuantity`*, `damagedQuantity`, `returnedQuantity`, `storageLocation`, `receivedDate`, `purchaseReference`, `status`, `createdBy`, `updatedBy` | medicineRef → medicines<br>supplierRef → suppliers<br>createdBy → users<br>updatedBy → users | `medicineRef`, `expiryDate`, `status`, `medicineRef+batchNumber` |
| **stockmovements**<br> | `medicineRef`*, `batchRef`, `movementType`*, `quantity`*, `quantityBefore`*, `quantityAfter`*, `referenceType`, `referenceId`, `reason`, `performedBy`, `approvedBy` | medicineRef → medicines<br>batchRef → medicine_batchs<br>performedBy → users<br>approvedBy → users | `medicineRef`, `batchRef`, `movementType`, `referenceId` |
| **suppliers**<br> | `supplierCode`*, `name`*, `contactPerson`, `phone`, `email`, `address.line1`, `address.line2`, `address.city`, `address.state`, `address.pinCode`, `gstNumber`, `licenseNumber`, `activeStatus`, `medicinesSupplied`, `notes` | medicinesSupplied → medicines (many) | `supplierCode`, `activeStatus`, `name+supplierCode+contactPerson` |

### Laboratory

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **labtestcatalogues**<br> | `testCode`*, `testName`*, `category`, `specimenType`, `unit`, `referenceRange`, `preparationInstructions`, `estimatedCompletionTime`, `activeStatus`, `defaultPrice`, `parameters` | — | `testCode`, `testName`, `activeStatus`, `testCode+testName+category` |
| **labrequests**<br>**+ soft delete (new)** | `requestNumber`*, `patientId`*, `patientRef`*, `visitRef`*, `doctorRef`, `doctorName`, `tests`, `priority`, `clinicalNotes`, `requestedAt`, `status`, `acknowledgedBy`, `sampleCollectedAt`, `completedAt`, `verifiedAt`, `doctorReviewedAt` | patientRef → patients<br>visitRef → visits<br>doctorRef → users<br>acknowledgedBy → users | `requestNumber`, `patientId`, `visitRef`, `priority`, `status` |
| **labsamples**<br> | `labRequestRef`*, `sampleId`*, `specimenType`, `collectionDate`, `collectedBy`, `collectionLocation`, `status`, `rejectionReason`, `recollectionRequired` | labRequestRef → lab_requests<br>collectedBy → users | `labRequestRef`, `sampleId` |
| **labresults**<br>**+ soft delete (new)** | `labRequestRef`*, `patientId`*, `patientRef`*, `visitRef`*, `testName`*, `testRef`, `parameters`, `interpretation`, `technicianNotes`, `reportFiles`, `abnormalFlags`, `criticalFlag`, `criticalReason`, `enteredBy`, `verifiedBy`, `verifiedAt`, `doctorReviewedBy`, `doctorReviewedAt`, `reviewNote` | labRequestRef → lab_requests<br>patientRef → patients<br>visitRef → visits<br>testRef → lab_test_catalogues<br>enteredBy → users<br>verifiedBy → users<br>doctorReviewedBy → users | `labRequestRef`, `patientId` |

### Vaccination

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **vaccines**<br> | `vaccineCode`*, `vaccineName`*, `diseaseProtected`, `manufacturer`, `route`, `dosage`, `storageTemperature`, `ageEligibility.minMonths`, `ageEligibility.maxMonths`, `doseSchedule`, `activeStatus` | — | `vaccineCode`, `vaccineName`, `activeStatus`, `vaccineCode+vaccineName+diseaseProtected` |
| **vaccinebatches**<br> | `vaccineRef`*, `batchNumber`*, `manufactureDate`, `expiryDate`*, `receivedQuantity`*, `availableQuantity`*, `storageLocation`, `coldChainStatus`, `supplierRef`, `receivedDate`, `status` | vaccineRef → vaccines<br>supplierRef → suppliers | `vaccineRef`, `expiryDate`, `status`, `vaccineRef+batchNumber` |
| **vaccinationschedules**<br> | `scheduleName`*, `targetGroup`*, `ageFrom`, `ageTo`, `genderRestriction`, `pregnancyRequirement`, `vaccineRef`*, `doseNumber`*, `minimumIntervalDays`, `recommendedIntervalDays`, `nextDoseRules`, `activeStatus` | vaccineRef → vaccines | `vaccineRef`, `activeStatus`, `vaccineRef+doseNumber` |
| **vaccinationrecords**<br>**+ soft delete (new)** | `patientId`*, `patientRef`*, `vaccineRef`*, `batchRef`*, `doseNumber`*, `administeredDate`, `route`, `site`, `administeredBy`, `facility`, `adverseEventObserved`, `adverseEventNotes`, `nextDoseDate`, `scheduleReference`, `certificateNumber`*, `notes`, `village`, `adverseEventRecord` | patientRef → patients<br>vaccineRef → vaccines<br>batchRef → vaccine_batchs<br>administeredBy → users<br>scheduleReference → vaccination_schedules | `patientId`, `vaccineRef`, `administeredDate`, `certificateNumber`, `patientId+vaccineRef+doseNumber` |

### Reminders and notifications

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **reminders**<br> | `type`*, `dedupeKey`*, `patientRef`*, `patientId`, `patientName`, `audience`, `recipientUser`, `sourceType`*, `sourceRef`*, `sourceVersion`, `payload`, `dueAt`*, `status`, `attempts`, `nextAttemptAt`, `lockedUntil`, `lastError`, `skipReason`, `channels`, `deliveries`, `notificationRef`, `sentAt`, `simulated` | patientRef → patients<br>recipientUser → users<br>notificationRef → notifications | `type`, `dedupeKey`, `patientRef`, `patientId`, `status`, `status+nextAttemptAt`, `createdAt` |
| **notifications**<br> | `notificationNumber`*, `recipientUser`, `recipientPatient`, `recipientRole`, `category`, `title`*, `message`*, `priority`, `channels`, `status`, `deliveries`, `relatedEntityType`, `relatedEntityId`, `actionUrl`, `templateCode`, `scheduledFor`, `sentAt`, `deliveredAt`, `readAt`, `failedAt`, `failureReason`, `metadata`, `createdBy` | recipientUser → users<br>recipientPatient → patients<br>createdBy → users | `notificationNumber`, `recipientUser`, `recipientPatient`, `recipientRole`, `category`, `priority`, `status`, `scheduledFor`, `recipientUser+createdAt`, `recipientRole+createdAt`, `status+scheduledFor` |
| **notificationtemplates**<br> | `templateCode`*, `category`*, `channel`*, `language`, `subject`, `body`*, `variables`, `activeStatus`, `version` | — | `templateCode+channel+language` |

### Operations and community

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **alerts**<br> | `alertNumber`*, `category`*, `severity`, `title`*, `description`, `sourceModule`, `sourceRecordId`, `assignedToName`, `status`, `acknowledgedAt`, `resolvedAt`, `organizationRef`, `facilityRef`, `createdBy`, `updatedBy` | organizationRef → organizations<br>facilityRef → facilitys<br>createdBy → users<br>updatedBy → users | `alertNumber`, `category`, `severity`, `status`, `organizationRef`, `facilityRef` |
| **shifthandovers**<br> | `handoverNumber`*, `title`*, `handoverNote`, `priority`, `assignedPerson`, `expectedAction`, `dueTime`, `outgoingStaffRef`, `outgoingStaffName`, `incomingStaffRef`, `incomingStaffName`, `status`, `module`, `relatedRecordId`, `comments`, `acknowledgedAt`, `resolvedAt`, `organizationRef`, `facilityRef`, `createdBy`, `updatedBy` | outgoingStaffRef → users<br>incomingStaffRef → users<br>organizationRef → organizations<br>facilityRef → facilitys<br>createdBy → users<br>updatedBy → users | `handoverNumber`, `priority`, `status`, `organizationRef`, `facilityRef` |
| **outreachcamps**<br> | `campNumber`*, `organization`*, `facility`*, `village`*, `date`*, `team`, `servicesOffered`, `expectedPatients`, `registeredPatients`, `vaccinations`, `screeningsRecorded`, `referrals`, `medicinesIssued`, `stockTransferred`, `summary`, `status`, `createdBy` | organization → organizations<br>facility → facilitys<br>createdBy → users | `campNumber`, `organization`, `facility`, `date` |
| **documentverifications**<br> | `verificationCode`*, `publicToken`*, `documentType`*, `documentNumber`*, `status`, `issuingFacility`, `issueDate`, `patientMaskedIdentifier`, `resourceType`, `resourceId`, `organizationRef`, `facilityRef`, `createdBy` | organizationRef → organizations<br>facilityRef → facilitys<br>createdBy → users | `verificationCode`, `publicToken`, `documentType`, `documentNumber`, `status`, `organizationRef`, `facilityRef` |

### Reports, audit and system

| Table | Columns (FK = foreign key, * = required) | Relations | Indexes |
|---|---|---|---|
| **savedreports**<br> | `reportName`*, `description`, `ownerId`*, `ownerRole`*, `visibility`, `module`*, `filters`, `columns`, `grouping`, `sorting.field`, `sorting.direction`, `chartType`, `exportFormat` | — | `ownerId`, `ownerRole`, `module`, `ownerId+module+updatedAt` |
| **auditlogs**<br> | `actorId`, `actorRole`, `action`*, `resourceType`*, `resourceId`, `metadata`, `ipAddress` | — | `action`, `resourceType`, `createdAt` |
| **aiaudits**<br> | `feature`*, `provider`, `model`, `user`, `role`, `patientReference`, `facility`, `inputDataCategories`, `redactionApplied`, `consentReference`, `promptTemplateVersion`, `outputStatus`, `accepted`, `edited`, `rejected`, `metadata` | user → users<br>patientReference → patients<br>facility → facilitys<br>consentReference → consents | `feature` |
| **backupjobs**<br> | `backupNumber`*, `backupType`, `startedAt`, `completedAt`, `status`, `storageLocation`, `encrypted`, `size`, `checksum`, `triggeredBy`, `retentionUntil`, `failureReason`, `restoreRequestedAt`, `restoreRequestedBy`, `restoreStatus` | triggeredBy → users<br>restoreRequestedBy → users | `backupNumber`, `status` |
