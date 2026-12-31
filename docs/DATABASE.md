# Database

RHMS stores everything in **MongoDB** (one database, named in `MONGODB_URI` in `backend/.env`).
The schema is defined by the Mongoose models in `backend/src/models`; indexes and data changes
are applied only by **migrations** in `backend/migrations` (tool: `migrate-mongo`).

## Conventions

| Topic | Rule |
| --- | --- |
| Primary key | Every document has `_id` (ObjectId). Human IDs such as `patientId` (`RPHC-PAT-2026-000184`), `appointmentNumber`, `visitId` are unique indexed fields. |
| Record numbers | Made by `backend/src/utils/id-generator.js` from the `counters` collection: one atomic counter per sequence and year (`_id` such as `VIS-2026`). A number may be skipped when a save fails, but never repeats. |
| Foreign keys | Fields ending in `Ref` (and a few named after the target, e.g. `patient`, `user`) hold the `_id` of a document in another collection. The tables below show where each one points. Many records also keep a copy of a readable value (e.g. `patientId`, `doctorName`) so lists load without joins. |
| Timestamps | Almost every collection has `createdAt` and `updatedAt`, maintained automatically. |
| Soft delete | Medical records (and users) are never removed. Deleting sets `deletedAt` / `deletedBy`; normal queries hide those rows (`models/plugins/soft-delete.js`). |
| Indexes | Declared on the model **and** created by a migration. Models never build indexes themselves (`autoIndex` is off). `npm run db:check` fails if a model index has no migration. |
| Expiring data | `message_outbox` (30 days) and `rate_limit_hits` (end of window) clean themselves up with TTL indexes. |
| Files | Uploaded reports are stored in GridFS (`patientReports.files` / `patientReports.chunks`); `patientreports` holds their details. |
| Secrets | The connection string and all keys live in `backend/.env` only. |

## How the main pieces fit together

```
organizations ─┬─ facilities ─── users (staff) ── doctor_profiles, doctorschedules
               │                    │
               │                    ├── user_settings, notificationpreferences
               │                    └── users (role "patient") ── patientRef ─┐
               │                                                               ▼
               └──────────────────────────────────────────────────────── patients
                                                                               │
   familylinks (managerUser → users, memberPatient → patients) ────────────────┤
   households.members[].patientRef ────────────────────────────────────────────┤
                                                                               │
   appointments ── queueentries                                                │
        └── visits ── prescriptions ── dispensingrecords ── medicinebatches    │
              ├── labrequests ── labsamples, labresults                        │  all point
              ├── nextvisits                                                   │  to the
              └── medicationplans ── medicationdoses                           │  patient
   vaccinationrecords (→ vaccines, vaccinebatches)                             │
   healthreadings, healthtrackingplans, patientreports                         │
   reminders ── notifications                                                  │
   referrals, followuptasks ───────────────────────────────────────────────────┘
```

* **Patient app logins** are `users` with role `patient` and a `patientRef`.
* **Family accounts**: a `familylinks` row lets one patient login manage another patient's record
  (`status` pending → active; staff approve links to existing patients).
* **Reminders** are queued in `reminders` (one per dose / visit / refill, `dedupeKey` unique) and
  delivered as `notifications` (bell, push, SMS, WhatsApp, email).
* **Languages**: each user's language is `notificationpreferences.preferredLanguage`; display
  settings (theme, motion, sidebar, welcome screen) are in `user_settings`.

## Changing the schema

1. Change the model in `backend/src/models`.
2. `npm run db:new -w backend -- <short-name>` and write `up` / `down` in the new file in `backend/migrations`. Never edit a migration that has already run.
3. `npm run db:migrate` then `npm run db:check`.
4. Update the seed builders in `backend/src/seed` so `npm run db:seed -- --reset` still works.
5. `npm run db:docs` to refresh the reference below.

## Migrations so far

| File | What it does |
| --- | --- |
| `20261229000000-baseline-indexes.js` | Creates every index the models declared at the time. |
| `20261229000100-soft-delete-medical-records.js` | Adds `deletedAt` / `deletedBy` to medical records and users. |
| `20261229000200-doctor-profiles-settings-outbox-rate-limits.js` | New collections: `doctor_profiles`, `user_settings`, `message_outbox`, `rate_limit_hits`. |
| `20261229000300-translatable-staff-alerts.js` | `titleKey` / `messageKey` / `vars` on notifications so staff alerts show in each reader's language. |
| `20261229200921-record-number-counters.js` | New collection `counters`, started at the highest record number already in use. |
| `20261229201345-appointment-number-counter.js` | Adds appointment numbers to `counters`, started at the highest number already in use. |

## Reference

<!-- GENERATED:START (npm run db:docs) -->

_64 collections. Generated from `backend/src/models`; do not edit by hand._

### Collections

| Collection | Model | Soft delete | Points to |
| --- | --- | --- | --- |
| [`aiaudits`](#aiaudits) | AiAudit |  | Consent, Facility, Patient, User |
| [`alerts`](#alerts) | Alert |  | Facility, Organization, User |
| [`app_releases`](#app_releases) | AppRelease |  | User |
| [`appointments`](#appointments) | Appointment | yes | Appointment, Facility, Organization, Patient, QueueEntry, User, Visit |
| [`auditlogs`](#auditlogs) | AuditLog |  |  |
| [`backupjobs`](#backupjobs) | BackupJob |  | User |
| [`consents`](#consents) | Consent |  | Facility, Organization, Patient, User |
| [`contact_blocks`](#contact_blocks) | ContactBlock |  | User |
| [`counters`](#counters) | Counter |  |  |
| [`devices`](#devices) | Device |  | Facility, Organization, User |
| [`dispensingrecords`](#dispensingrecords) | DispensingRecord | yes | Medicine, MedicineBatch, Patient, Prescription, User, Visit |
| [`doctor_profiles`](#doctor_profiles) | DoctorProfile | yes | User |
| [`doctorschedules`](#doctorschedules) | DoctorSchedule |  | User |
| [`documentverifications`](#documentverifications) | DocumentVerification |  | Facility, Organization, User |
| [`facilities`](#facilities) | Facility |  | Facility, Organization |
| [`familylinks`](#familylinks) | FamilyLink | yes | Patient, User |
| [`featureflags`](#featureflags) | FeatureFlag |  |  |
| [`followuptasks`](#followuptasks) | FollowUpTask | yes | Facility, Household, Organization, Patient, User |
| [`healthreadings`](#healthreadings) | HealthReading | yes | Patient, User |
| [`healthtrackingplans`](#healthtrackingplans) | HealthTrackingPlan |  | Patient, User |
| [`households`](#households) | Household | yes | Facility, Organization, Patient, User |
| [`integrationconnections`](#integrationconnections) | IntegrationConnection |  |  |
| [`invoices`](#invoices) | Invoice | yes | Facility, Patient, User, Visit |
| [`labrequests`](#labrequests) | LabRequest | yes | LabTestCatalogue, Patient, User, Visit |
| [`labresults`](#labresults) | LabResult | yes | LabRequest, LabTestCatalogue, Patient, User, Visit |
| [`labsamples`](#labsamples) | LabSample |  | LabRequest, User |
| [`labtestcatalogues`](#labtestcatalogues) | LabTestCatalogue |  |  |
| [`medicationdoses`](#medicationdoses) | MedicationDose |  | MedicationPlan, Patient |
| [`medicationplans`](#medicationplans) | MedicationPlan | yes | Facility, Patient, User, Visit |
| [`medicinebatches`](#medicinebatches) | MedicineBatch |  | Medicine, Supplier, User |
| [`medicines`](#medicines) | Medicine |  | User |
| [`message_campaigns`](#message_campaigns) | MessageCampaign |  | User |
| [`message_logs`](#message_logs) | MessageLog |  | MessageCampaign, MessageLog, Notification, Patient, Reminder, User |
| [`message_outbox`](#message_outbox) | MessageOutbox |  |  |
| [`nextvisits`](#nextvisits) | NextVisit | yes | Facility, Patient, User |
| [`notificationpreferences`](#notificationpreferences) | NotificationPreference |  | Patient, User |
| [`notifications`](#notifications) | Notification |  | Patient, User |
| [`notificationtemplates`](#notificationtemplates) | NotificationTemplate |  | User |
| [`organizations`](#organizations) | Organization |  | User |
| [`otp_codes`](#otp_codes) | OtpCode |  | User |
| [`outreachcamps`](#outreachcamps) | OutreachCamp |  | Facility, Organization, User |
| [`patientreports`](#patientreports) | PatientReport | yes | Patient, User |
| [`patients`](#patients) | Patient | yes | Facility, Organization, User |
| [`prescriptions`](#prescriptions) | Prescription | yes | Medicine, Patient, User, Visit |
| [`pushsubscriptions`](#pushsubscriptions) | PushSubscription |  | User |
| [`queueentries`](#queueentries) | QueueEntry |  | Appointment, Patient, User |
| [`rate_limit_hits`](#rate_limit_hits) | RateLimitHit |  |  |
| [`referrals`](#referrals) | Referral | yes | Consent, Facility, Patient, User |
| [`reminderpreferences`](#reminderpreferences) | ReminderPreference |  | Patient, User |
| [`reminders`](#reminders) | Reminder |  | Notification, Patient, User |
| [`savedreports`](#savedreports) | SavedReport |  |  |
| [`service_prices`](#service_prices) | ServicePrice |  | User |
| [`shifthandovers`](#shifthandovers) | ShiftHandover |  | Facility, Organization, User |
| [`stockmovements`](#stockmovements) | StockMovement |  | Medicine, MedicineBatch, User |
| [`suppliers`](#suppliers) | Supplier |  |  |
| [`systemsettings`](#systemsettings) | SystemSetting |  | User |
| [`user_settings`](#user_settings) | UserSetting |  | User |
| [`users`](#users) | User | yes | Facility, Organization, Patient, User |
| [`vaccinationrecords`](#vaccinationrecords) | VaccinationRecord | yes | Patient, User, VaccinationSchedule, Vaccine, VaccineBatch |
| [`vaccinationschedules`](#vaccinationschedules) | VaccinationSchedule |  | Vaccine |
| [`vaccinebatches`](#vaccinebatches) | VaccineBatch |  | Supplier, Vaccine |
| [`vaccines`](#vaccines) | Vaccine |  |  |
| [`visit_feedback`](#visit_feedback) | VisitFeedback |  | Patient, User, Visit |
| [`visits`](#visits) | Visit | yes | Appointment, Facility, Organization, Patient, QueueEntry, User |

### aiaudits

Model `AiAudit`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| feature | String | yes |  |  |
| provider | String |  | "mock" |  |
| model | String |  | "review-only" |  |
| user | ObjectId |  | null | → User |
| role | String |  | "" |  |
| patientReference | ObjectId |  | null | → Patient |
| facility | ObjectId |  | null | → Facility |
| inputDataCategories | Array[] |  |  |  |
| redactionApplied | Boolean |  | true |  |
| consentReference | ObjectId |  | null | → Consent |
| promptTemplateVersion | String |  | "v1" |  |
| outputStatus | String |  | "generated" | `generated`, `accepted`, `edited`, `rejected` |
| accepted | Boolean |  | false |  |
| edited | Boolean |  | false |  |
| rejected | Boolean |  | false |  |
| metadata | Mixed |  | (computed) |  |

Indexes:

- `{"feature":1}`

### alerts

Model `Alert`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| alertNumber | String | yes |  |  |
| category | String | yes |  | `emergency_workflow`, `lab_critical`, `low_medicine_stock`, `expiring_batch`, `vaccine_stock`, `failed_sync`, `failed_notification_delivery`, `pending_referral`, `overdue_follow_up`, `data_quality` |
| severity | String |  | "medium" | `low`, `medium`, `high`, `critical` |
| title | String | yes |  |  |
| description | String |  | "" |  |
| sourceModule | String |  | "" |  |
| sourceRecordId | String |  | "" |  |
| assignedToName | String |  | "" |  |
| status | String |  | "open" | `open`, `acknowledged`, `resolved` |
| acknowledgedAt | Date |  | null |  |
| resolvedAt | Date |  | null |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"alertNumber":1}` — unique
- `{"category":1}`
- `{"severity":1}`
- `{"status":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`

### app_releases

Model `AppRelease`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| platform | String | yes |  | `android`, `web` |
| version | String | yes |  |  |
| versionCode | Number | yes |  |  |
| downloadUrl | String |  | "" |  |
| fileSizeBytes | Number |  | 0 |  |
| releasedAt | Date | yes |  |  |
| notes | String |  | "" |  |
| notesTa | String |  | "" |  |
| published | Boolean |  | true |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"platform":1,"versionCode":-1}` — unique

### appointments

Model `Appointment`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| appointmentNumber | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| department | String | yes |  |  |
| appointmentDate | Date | yes |  |  |
| startTime | String | yes |  |  |
| endTime | String | yes |  |  |
| appointmentType | String |  | "general_consultation" |  |
| bookingSource | String |  | "reception" | `reception`, `doctor`, `health_worker`, `follow_up`, `online`, `walk_in` |
| reason | String | yes |  |  |
| symptomsSummary | String |  | "" |  |
| priority | String |  | "normal" | `normal`, `senior_citizen`, `pregnant`, `child`, `disability`, `emergency` |
| status | String |  | "scheduled" | `scheduled`, `confirmed`, `checked_in`, `waiting`, `called`, `in_consultation`, `completed`, `cancelled`, `missed`, `rescheduled` |
| tokenRef | ObjectId |  | null | → QueueEntry |
| queueEntryRef | ObjectId |  | null | → QueueEntry |
| checkedInAt | Date |  | null |  |
| consultationStartedAt | Date |  | null |  |
| consultationCompletedAt | Date |  | null |  |
| cancelledAt | Date |  | null |  |
| cancellationReason | String |  | "" |  |
| missedAt | Date |  | null |  |
| rescheduledFrom | ObjectId |  | null | → Appointment |
| rescheduledTo | ObjectId |  | null | → Appointment |
| followUpForVisit | ObjectId |  | null | → Visit |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |
| notes | String |  | "" |  |
| isArchived | Boolean |  | false |  |
| slotKey | String |  |  |  |

Indexes:

- `{"appointmentNumber":1}` — unique
- `{"patientRef":1}`
- `{"patientId":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`
- `{"doctorRef":1}`
- `{"department":1}`
- `{"appointmentDate":1}`
- `{"priority":1}`
- `{"status":1}`
- `{"isArchived":1}`
- `{"doctorRef":1,"appointmentDate":1,"startTime":1}`
- `{"slotKey":1}` — unique, sparse
- `{"patientRef":1,"appointmentDate":1,"status":1}`
- `{"patientId":1,"appointmentDate":-1}`
- `{"appointmentDate":1,"status":1}`
- `{"facilityRef":1,"appointmentDate":1,"status":1}`
- `{"deletedAt":1}`

### auditlogs

Model `AuditLog`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| actorId | String |  | "" |  |
| actorRole | String |  | "" |  |
| action | String | yes |  |  |
| resourceType | String | yes |  |  |
| resourceId | String |  | "" |  |
| metadata | Mixed |  | (computed) |  |
| ipAddress | String |  | "" |  |

Indexes:

- `{"action":1}`
- `{"resourceType":1}`
- `{"createdAt":-1}`

### backupjobs

Model `BackupJob`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| backupNumber | String | yes |  |  |
| backupType | String |  | "manual" | `manual`, `scheduled`, `pre_restore` |
| startedAt | Date |  | now |  |
| completedAt | Date |  | null |  |
| status | String |  | "queued" | `queued`, `running`, `completed`, `failed`, `deleted` |
| storageLocation | String |  | "" |  |
| fileVersion | Number |  | 2 |  |
| encrypted | Boolean |  | true |  |
| collectionCount | Number |  | 0 |  |
| recordCount | Number |  | 0 |  |
| size | Number |  | 0 |  |
| checksum | String |  | "" |  |
| triggeredBy | ObjectId |  | null | → User |
| retentionUntil | Date |  | null |  |
| failureReason | String |  | "" |  |
| restoreRequestedAt | Date |  | null |  |
| restoreRequestedBy | ObjectId |  | null | → User |
| restoreStatus | String |  | "none" | `none`, `requested`, `blocked`, `completed` |

Indexes:

- `{"backupNumber":1}` — unique
- `{"status":1}`

### consents

Model `Consent`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patient | ObjectId | yes |  | → Patient |
| organization | ObjectId | yes |  | → Organization |
| sourceFacility | ObjectId | yes |  | → Facility |
| receivingFacility | ObjectId | yes |  | → Facility |
| consentType | String | yes |  | `referral`, `cross-facility-record-access`, `lab-report-sharing`, `prescription-sharing`, `vaccination-sharing`, `research-aggregation`, `notification`, `external-integration` |
| purpose | String | yes |  |  |
| scope | String |  | "summary" |  |
| grantedAt | Date |  | now |  |
| expiresAt | Date |  | null |  |
| revokedAt | Date |  | null |  |
| status | String |  | "active" | `active`, `expired`, `revoked`, `denied`, `pending` |
| capturedBy | ObjectId |  | null | → User |
| method | String |  | "written" |  |
| document | String |  | "" |  |
| metadata | Mixed |  | (computed) |  |

Indexes:

- `{"patient":1}`
- `{"organization":1}`
- `{"sourceFacility":1}`
- `{"receivingFacility":1}`
- `{"status":1}`
- `{"patient":1,"sourceFacility":1,"receivingFacility":1,"consentType":1,"status":1}`

### contact_blocks

Model `ContactBlock`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| address | String | yes |  |  |
| reason | String |  | "" |  |
| createdBy | ObjectId |  | null | → User |

Indexes:

- `{"address":1}` — unique

### counters

Model `Counter`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| value | Number | yes | 0 |  |

### devices

Model `Device`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| deviceId | String | yes |  |  |
| organization | ObjectId | yes |  | → Organization |
| facility | ObjectId | yes |  | → Facility |
| deviceType | String |  | "workstation" |  |
| assignedUser | ObjectId |  | null | → User |
| name | String | yes |  |  |
| platform | String |  | "" |  |
| appVersion | String |  | "" |  |
| lastSeen | Date |  | now |  |
| pushToken | String |  | "" |  |
| trustedStatus | Boolean |  | true |  |
| revokedAt | Date |  | null |  |

Indexes:

- `{"deviceId":1}` — unique
- `{"organization":1}`
- `{"facility":1}`

### dispensingrecords

Model `DispensingRecord`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| prescriptionRef | ObjectId | yes |  | → Prescription |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| visitRef | ObjectId | yes |  | → Visit |
| pharmacistRef | ObjectId |  | null | → User |
| items | object[] |  | [] |  |
| items[].medicineRef | ObjectId |  | null | → Medicine |
| items[].prescribedMedicineName | String | yes |  |  |
| items[].batchRef | ObjectId |  | null | → MedicineBatch |
| items[].prescribedQuantity | Number | yes |  |  |
| items[].dispensedQuantity | Number | yes |  |  |
| items[].remainingQuantity | Number |  | 0 |  |
| items[].expiryDate | Date |  | null |  |
| items[].substitutionDetails.approved | Boolean |  | false |  |
| items[].substitutionDetails.requestedMedicineName | String |  | "" |  |
| items[].substitutionDetails.dispensedMedicineName | String |  | "" |  |
| items[].substitutionDetails.reason | String |  | "" |  |
| items[].instructions | String |  | "" |  |
| dispensedAt | Date |  | now |  |
| notes | String |  | "" |  |
| acknowledgement | Boolean |  | true |  |

Indexes:

- `{"prescriptionRef":1}`
- `{"patientId":1}`
- `{"deletedAt":1}`

### doctor_profiles

Model `DoctorProfile`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| user | ObjectId | yes |  | → User |
| registrationNumber | String |  | "" |  |
| qualification | String |  | "" |  |
| specialization | String |  | "" |  |
| languages | Array[] |  | [] |  |
| experienceYears | Number |  | null |  |
| bio | String |  | "" |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"user":1}` — unique
- `{"deletedAt":1}`

### doctorschedules

Model `DoctorSchedule`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| doctorRef | ObjectId | yes |  | → User |
| workingDays | Array[] |  |  |  |
| shiftStart | String | yes |  |  |
| shiftEnd | String | yes |  |  |
| breakPeriods | object[] |  |  |  |
| breakPeriods[].start | String |  |  |  |
| breakPeriods[].end | String |  |  |  |
| slotDuration | Number |  | 15 |  |
| maximumAppointments | Number |  | 24 |  |
| department | String | yes |  |  |
| consultationRoom | String |  | "" |  |
| unavailableDates | Array[] |  |  |  |
| leaveDates | Array[] |  |  |  |
| activeStatus | Boolean |  | true |  |

Indexes:

- `{"doctorRef":1}` — unique

### documentverifications

Model `DocumentVerification`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| verificationCode | String | yes |  |  |
| publicToken | String | yes |  |  |
| documentType | String | yes |  | `prescription`, `lab_report`, `vaccination_certificate`, `referral_letter`, `patient_health_card`, `medical_certificate` |
| documentNumber | String | yes |  |  |
| status | String |  | "valid" | `valid`, `invalid`, `revoked` |
| issuingFacility | String |  | "" |  |
| issueDate | Date |  | now |  |
| patientMaskedIdentifier | String |  | "" |  |
| resourceType | String |  | "" |  |
| resourceId | String |  | "" |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| createdBy | ObjectId |  | null | → User |

Indexes:

- `{"verificationCode":1}` — unique
- `{"publicToken":1}` — unique
- `{"documentType":1}`
- `{"documentNumber":1}`
- `{"status":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`

### facilities

Model `Facility`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| facilityCode | String | yes |  |  |
| organization | ObjectId | yes |  | → Organization |
| parentFacility | ObjectId |  | null | → Facility |
| facilityType | String |  | "PHC" | `PHC`, `sub_centre`, `urban_PHC`, `district_hospital`, `outreach_camp`, `mobile_unit`, `referral_centre` |
| name | String | yes |  |  |
| shortName | String |  | "" |  |
| address.line1 | String |  | "" |  |
| address.line2 | String |  | "" |  |
| address.district | String |  | "" |  |
| address.block | String |  | "" |  |
| address.village | String |  | "" |  |
| address.state | String |  | "" |  |
| address.pinCode | String |  | "" |  |
| address.country | String |  | "India" |  |
| latitude | Number |  | null |  |
| longitude | Number |  | null |  |
| phone | String |  | "" |  |
| email | String |  | "" |  |
| upiId | String |  | "" |  |
| workingHours | String |  | "09:00 - 16:00" |  |
| departments | Array[] |  |  |  |
| services | Array[] |  |  |  |
| branding | Mixed |  | (computed) |  |
| tokenConfiguration | Mixed |  | (computed) |  |
| notificationConfiguration | Mixed |  | (computed) |  |
| languageConfiguration | Mixed |  | (computed) |  |
| activeStatus | Boolean |  | true |  |

Indexes:

- `{"facilityCode":1}` — unique
- `{"organization":1}`
- `{"parentFacility":1}`
- `{"organization":1,"name":1}`

### familylinks

Model `FamilyLink`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| managerUser | ObjectId | yes |  | → User |
| managerPatient | ObjectId | yes |  | → Patient |
| memberPatient | ObjectId | yes |  | → Patient |
| relation | String |  | "other" | `mother`, `father`, `spouse`, `son`, `daughter`, `grandmother`, `grandfather`, `sibling`, `other` |
| nickname | String |  | "" |  |
| status | String |  | "pending" | `pending`, `active`, `declined`, `removed` |
| origin | String | yes |  | `created`, `linked` |
| notifyManager | Boolean |  | true |  |
| approvedBy | ObjectId |  | null | → User |
| approvedByRole | String |  | "" |  |
| approvedAt | Date |  | null |  |
| endedBy | ObjectId |  | null | → User |
| endedAt | Date |  | null |  |

Indexes:

- `{"managerUser":1}`
- `{"memberPatient":1}`
- `{"status":1}`
- `{"managerUser":1,"memberPatient":1}` — unique, only where {"status":{"$in":["pending","active"]}}
- `{"deletedAt":1}`

### featureflags

Model `FeatureFlag`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| key | String | yes |  |  |
| description | String |  | "" |  |
| enabled | Boolean |  | false |  |
| environmentScope | Array[] |  | [] |  |
| organizationScope | Array[] |  |  |  |
| facilityScope | Array[] |  |  |  |
| roleScope | Array[] |  |  |  |
| userScope | Array[] |  |  |  |

Indexes:

- `{"key":1}` — unique

### followuptasks

Model `FollowUpTask`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| taskNumber | String | yes |  |  |
| patientRef | ObjectId |  | null | → Patient |
| patientId | String |  | "" |  |
| patientName | String |  | "" |  |
| householdRef | ObjectId |  | null | → Household |
| village | String |  | "" |  |
| category | String |  | "due_today" | `due_today`, `due_this_week`, `overdue`, `missed_once`, `missed_multiple_times`, `lab_review_pending`, `vaccination_due`, `prescription_follow_up`, `referral_follow_up` |
| reason | String | yes |  |  |
| dueDate | Date | yes |  |  |
| assignedUserRef | ObjectId |  | null | → User |
| assignedToName | String |  | "" |  |
| assignedRole | String |  | "" |  |
| status | String |  | "open" | `open`, `in_progress`, `completed`, `missed`, `rescheduled` |
| lastContactAt | Date |  | null |  |
| lastContact | String |  | "" |  |
| notes | String |  | "" |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"taskNumber":1}` — unique
- `{"patientRef":1}`
- `{"patientId":1}`
- `{"householdRef":1}`
- `{"village":1}`
- `{"category":1}`
- `{"dueDate":1}`
- `{"assignedUserRef":1}`
- `{"status":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`
- `{"deletedAt":1}`

### healthreadings

Model `HealthReading`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| metric | String | yes |  | `bp`, `sugar`, `weight`, `temperature`, `pulse` |
| systolic | Number |  | null |  |
| diastolic | Number |  | null |  |
| value | Number |  | null |  |
| context | String |  | null | `fasting`, `after_meal`, `random`, `null` |
| unit | String | yes |  |  |
| takenAt | Date | yes |  |  |
| note | String |  | "" |  |
| status | String |  | "normal" | `normal`, `low`, `high`, `urgent` |
| enteredBy | ObjectId | yes |  | → User |
| enteredByName | String |  | "" |  |
| source | String |  | "patient" | `patient`, `family`, `staff` |

Indexes:

- `{"patientId":1}`
- `{"patientRef":1,"metric":1,"takenAt":-1}`
- `{"patientRef":1,"takenAt":-1}`
- `{"deletedAt":1}`

### healthtrackingplans

Model `HealthTrackingPlan`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| items | object[] |  | [] |  |
| items[].metric | String | yes |  | `bp`, `sugar`, `weight`, `temperature`, `pulse` |
| items[].frequency | String |  | "daily" | `daily`, `weekly` |
| items[].weekday | Number |  | null |  |
| items[].times | Array[] |  |  |  |
| items[].context | String |  | null | `fasting`, `after_meal`, `random`, `null` |
| note | String |  | "" |  |
| status | String |  | "active" | `active`, `stopped` |
| version | Number |  | 1 |  |
| setBy | ObjectId |  | null | → User |
| setByName | String |  | "" |  |

Indexes:

- `{"patientRef":1}` — unique
- `{"patientId":1}`
- `{"status":1}`

### households

Model `Household`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| householdId | String | yes |  |  |
| familyName | String | yes |  |  |
| village | String | yes |  |  |
| address | String |  | "" |  |
| headOfHousehold | String |  | "" |  |
| contactNumber | String |  | "" |  |
| assignedHealthWorkerRef | ObjectId |  | null | → User |
| assignedHealthWorkerName | String |  | "" |  |
| notes | String |  | "" |  |
| members | object[] |  |  |  |
| members[].patientRef | ObjectId |  | null | → Patient |
| members[].patientId | String | yes |  |  |
| members[].name | String | yes |  |  |
| members[].relationship | String |  | "other" | `father`, `mother`, `spouse`, `son`, `daughter`, `guardian`, `grandparent`, `other` |
| members[].lastVisitAt | Date |  | null |  |
| members[].vaccinationStatus | String |  | "unknown" |  |
| members[].followUpStatus | String |  | "clear" |  |
| members[].chronicConditionsSummary | Array[] |  |  |  |
| members[].upcomingAppointmentAt | Date |  | null |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"householdId":1}` — unique
- `{"familyName":1}`
- `{"village":1}`
- `{"members.patientId":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`
- `{"householdId":"text","familyName":"text","village":"text","headOfHousehold":"text"}`
- `{"deletedAt":1}`

### integrationconnections

Model `IntegrationConnection`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| provider | String | yes |  |  |
| environment | String |  | "sandbox" | `sandbox`, `production` |
| enabledStatus | Boolean |  | false |  |
| lastSuccessfulRequest | Date |  | null |  |
| lastFailedRequest | Date |  | null |  |
| errorCategory | String |  | "" |  |
| retryCount | Number |  | 0 |  |
| queueDepth | Number |  | 0 |  |
| credentialExpiryWarningAt | Date |  | null |  |
| metadata | Mixed |  | (computed) |  |

Indexes:

- `{"provider":1}` — unique

### invoices

Model `Invoice`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| invoiceNumber | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| patientName | String |  | "" |  |
| visitRef | ObjectId |  | null | → Visit |
| facilityRef | ObjectId |  | null | → Facility |
| items | object[] |  |  |  |
| items[].description | String | yes |  |  |
| items[].quantity | Number | yes |  |  |
| items[].unitPaise | Number | yes |  |  |
| items[].amountPaise | Number | yes |  |  |
| subtotalPaise | Number | yes |  |  |
| discountPaise | Number |  | 0 |  |
| discountReason | String |  | "" |  |
| totalPaise | Number | yes |  |  |
| paidPaise | Number |  | 0 |  |
| status | String |  | "unpaid" | `unpaid`, `partly_paid`, `paid`, `cancelled` |
| payments | object[] |  |  |  |
| payments[].receiptNumber | String | yes |  |  |
| payments[].amountPaise | Number | yes |  |  |
| payments[].method | String | yes |  | `cash`, `upi`, `card`, `insurance` |
| payments[].reference | String |  | "" |  |
| payments[].receivedBy | ObjectId |  | null | → User |
| payments[].receivedByName | String |  | "" |  |
| payments[].paidAt | Date |  | now |  |
| notes | String |  | "" |  |
| cancelReason | String |  | "" |  |
| issuedAt | Date |  | now |  |
| createdBy | ObjectId |  | null | → User |
| createdByName | String |  | "" |  |

Indexes:

- `{"invoiceNumber":1}` — unique
- `{"deletedAt":1}`
- `{"patientRef":1,"issuedAt":-1}`
- `{"status":1,"issuedAt":-1}`
- `{"issuedAt":-1}`
- `{"visitRef":1}`

### labrequests

Model `LabRequest`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| requestNumber | String | yes |  |  |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| visitRef | ObjectId | yes |  | → Visit |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| tests | object[] |  | [] |  |
| tests[].testName | String | yes |  |  |
| tests[].testRef | ObjectId |  | null | → LabTestCatalogue |
| tests[].priority | String |  | "routine" | `routine`, `urgent`, `emergency` |
| tests[].clinicalNotes | String |  | "" |  |
| tests[].requestedDate | Date |  | now |  |
| tests[].status | String |  | "requested" |  |
| priority | String |  | "routine" | `routine`, `urgent`, `emergency` |
| clinicalNotes | String |  | "" |  |
| requestedAt | Date |  | now |  |
| status | String |  | "requested" | `requested`, `acknowledged`, `sample_pending`, `sample_collected`, `processing`, `completed`, `verified`, `doctor_reviewed`, `recollection_required`, `cancelled` |
| acknowledgedBy | ObjectId |  | null | → User |
| sampleCollectedAt | Date |  | null |  |
| completedAt | Date |  | null |  |
| verifiedAt | Date |  | null |  |
| doctorReviewedAt | Date |  | null |  |

Indexes:

- `{"requestNumber":1}` — unique
- `{"patientId":1}`
- `{"visitRef":1}`
- `{"priority":1}`
- `{"status":1}`
- `{"deletedAt":1}`

### labresults

Model `LabResult`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| labRequestRef | ObjectId | yes |  | → LabRequest |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| visitRef | ObjectId | yes |  | → Visit |
| testName | String | yes |  |  |
| testRef | ObjectId |  | null | → LabTestCatalogue |
| parameters | object[] |  | [] |  |
| parameters[].name | String | yes |  |  |
| parameters[].value | String |  | "" |  |
| parameters[].unit | String |  | "" |  |
| parameters[].referenceRange | String |  | "" |  |
| parameters[].flag | String |  | "not_applicable" | `normal`, `low`, `high`, `critical`, `not_applicable` |
| parameters[].note | String |  | "" |  |
| interpretation | String |  | "" |  |
| technicianNotes | String |  | "" |  |
| reportFiles | object[] |  |  |  |
| reportFiles[].label | String |  |  |  |
| reportFiles[].url | String |  |  |  |
| reportFiles[].fileType | String |  |  |  |
| abnormalFlags | Array[] |  |  |  |
| criticalFlag | Boolean |  | false |  |
| criticalReason | String |  | "" |  |
| enteredBy | ObjectId |  | null | → User |
| verifiedBy | ObjectId |  | null | → User |
| verifiedAt | Date |  | null |  |
| doctorReviewedBy | ObjectId |  | null | → User |
| doctorReviewedAt | Date |  | null |  |
| reviewNote | String |  | "" |  |

Indexes:

- `{"labRequestRef":1}`
- `{"patientId":1}`
- `{"deletedAt":1}`

### labsamples

Model `LabSample`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| labRequestRef | ObjectId | yes |  | → LabRequest |
| sampleId | String | yes |  |  |
| specimenType | String |  | "" |  |
| collectionDate | Date |  | now |  |
| collectedBy | ObjectId |  | null | → User |
| collectionLocation | String |  | "" |  |
| status | String |  | "sample_collected" | `sample_collected`, `rejected`, `processing`, `completed` |
| rejectionReason | String |  | "" |  |
| recollectionRequired | Boolean |  | false |  |

Indexes:

- `{"labRequestRef":1}`
- `{"sampleId":1}` — unique

### labtestcatalogues

Model `LabTestCatalogue`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| testCode | String | yes |  |  |
| testName | String | yes |  |  |
| category | String |  | "other" | `hematology`, `biochemistry`, `microbiology`, `pathology`, `urine`, `serology`, `imaging`, `cardiology`, `other` |
| specimenType | String |  | "" |  |
| unit | String |  | "" |  |
| referenceRange | String |  | "" |  |
| preparationInstructions | String |  | "" |  |
| estimatedCompletionTime | Number |  | 24 |  |
| activeStatus | Boolean |  | true |  |
| defaultPrice | Number |  | 0 |  |
| parameters | object[] |  | [] |  |
| parameters[].name | String | yes |  |  |
| parameters[].unit | String |  | "" |  |
| parameters[].referenceRange | String |  | "" |  |
| parameters[].valueType | String |  | "number" | `number`, `text`, `boolean`, `dropdown` |
| parameters[].options | Array[] |  |  |  |

Indexes:

- `{"testCode":1}` — unique
- `{"testName":1}`
- `{"activeStatus":1}`
- `{"testCode":"text","testName":"text","category":"text"}`

### medicationdoses

Model `MedicationDose`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| medicationRef | ObjectId | yes |  | → MedicationPlan |
| patientRef | ObjectId | yes |  | → Patient |
| date | String | yes |  |  |
| slot | String | yes |  | `morning`, `afternoon`, `night` |
| scheduledFor | Date | yes |  |  |
| status | String |  | "pending" | `pending`, `taken`, `missed`, `skipped`, `cancelled` |
| takenAt | Date |  | null |  |
| remindedAt | Date |  | null |  |

Indexes:

- `{"medicationRef":1,"scheduledFor":1}` — unique
- `{"patientRef":1,"date":1}`
- `{"status":1,"scheduledFor":1}`

### medicationplans

Model `MedicationPlan`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| facilityRef | ObjectId |  | null | → Facility |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| visitRef | ObjectId |  | null | → Visit |
| name | String | yes |  |  |
| strength | String |  | "" |  |
| form | String |  | "tablet" | `tablet`, `capsule`, `syrup`, `injection`, `drops`, `ointment`, `inhaler`, `other` |
| dose | String | yes |  |  |
| slots | Array[] |  |  |  |
| foodTiming | String |  | "after_food" | `before_food`, `after_food`, `with_food`, `any_time` |
| instructions | String |  | "" |  |
| startDate | String | yes |  |  |
| endDate | String | yes |  |  |
| expiryDate | String |  | "" |  |
| status | String |  | "active" | `active`, `completed`, `stopped` |
| stopReason | String |  | "" |  |
| stoppedAt | Date |  | null |  |
| version | Number |  | 1 |  |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"patientRef":1}`
- `{"patientId":1}`
- `{"facilityRef":1}`
- `{"endDate":1}`
- `{"status":1}`
- `{"patientRef":1,"status":1,"endDate":-1}`
- `{"deletedAt":1}`

### medicinebatches

Model `MedicineBatch`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| medicineRef | ObjectId | yes |  | → Medicine |
| batchNumber | String | yes |  |  |
| supplierRef | ObjectId |  | null | → Supplier |
| manufactureDate | Date |  | null |  |
| expiryDate | Date | yes |  |  |
| purchasePrice | Number |  | 0 |  |
| unitCost | Number |  | 0 |  |
| receivedQuantity | Number | yes |  |  |
| availableQuantity | Number | yes |  |  |
| damagedQuantity | Number |  | 0 |  |
| returnedQuantity | Number |  | 0 |  |
| storageLocation | String |  | "" |  |
| receivedDate | Date |  | now |  |
| purchaseReference | String |  | "" |  |
| status | String |  | "active" | `active`, `low_stock`, `expired`, `quarantined`, `exhausted`, `recalled` |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"medicineRef":1}`
- `{"expiryDate":1}`
- `{"status":1}`
- `{"medicineRef":1,"batchNumber":1}` — unique

### medicines

Model `Medicine`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| genericName | String | yes |  |  |
| brandName | String |  | "" |  |
| medicineCode | String | yes |  |  |
| category | String |  | "General" |  |
| dosageForm | String |  | "tablet" | `tablet`, `capsule`, `syrup`, `injection`, `cream`, `ointment`, `drops`, `inhaler`, `powder`, `sachet`, `suspension`, `device` |
| strength | String |  | "" |  |
| unit | String |  | "unit" |  |
| manufacturer | String |  | "" |  |
| storageConditions | String |  | "" |  |
| prescriptionRequired | Boolean |  | true |  |
| activeStatus | Boolean |  | true |  |
| minimumStockLevel | Number |  | 0 |  |
| reorderLevel | Number |  | 0 |  |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"genericName":1}`
- `{"brandName":1}`
- `{"medicineCode":1}` — unique
- `{"category":1}`
- `{"activeStatus":1}`
- `{"genericName":"text","brandName":"text","manufacturer":"text"}`

### message_campaigns

Model `MessageCampaign`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| title | String | yes |  |  |
| message | String | yes |  |  |
| titleTa | String |  | "" |  |
| messageTa | String |  | "" |  |
| channels | Array[] |  |  |  |
| audience.type | String | yes |  | `patient`, `condition`, `village`, `everyone` |
| audience.value | String |  | "" |  |
| scheduledFor | Date | yes |  |  |
| status | String |  | "scheduled" | `scheduled`, `sending`, `sent`, `cancelled` |
| lockedUntil | Date |  | null |  |
| recipientCount | Number |  | 0 |  |
| startedAt | Date |  | null |  |
| finishedAt | Date |  | null |  |
| createdBy | ObjectId | yes |  | → User |
| createdByName | String |  | "" |  |

Indexes:

- `{"status":1,"scheduledFor":1}`
- `{"createdAt":-1}`

### message_logs

Model `MessageLog`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| channel | String | yes |  | `email`, `sms`, `whatsapp`, `push` |
| templateCode | String |  | "" |  |
| category | String |  | "system" |  |
| language | String |  | "en" |  |
| recipientName | String |  | "" |  |
| address | String |  | "" |  |
| patientRef | ObjectId |  | null | → Patient |
| userRef | ObjectId |  | null | → User |
| subject | String |  | "" |  |
| body | String |  | "" |  |
| buttonLabel | String |  | "" |  |
| buttonUrl | String |  | "" |  |
| optOutUrl | String |  | "" |  |
| variables | Mixed |  | (computed) |  |
| providerTemplateId | String |  | "" |  |
| status | String |  | "queued" | `queued`, `sending`, `sent`, `delivered`, `failed`, `not_sent`, `cancelled` |
| attempts | Number |  | 0 |  |
| nextAttemptAt | Date |  | null |  |
| expiresAt | Date |  | null |  |
| lockedUntil | Date |  | null |  |
| urgent | Boolean |  | false |  |
| provider | String |  | "" |  |
| providerMessageId | String |  | "" |  |
| sentAt | Date |  | null |  |
| deliveredAt | Date |  | null |  |
| failedAt | Date |  | null |  |
| error | String |  | "" |  |
| fallbackPhone | String |  | "" |  |
| fallbackOf | ObjectId |  | null | → MessageLog |
| resendOf | ObjectId |  | null | → MessageLog |
| notificationRef | ObjectId |  | null | → Notification |
| reminderRef | ObjectId |  | null | → Reminder |
| campaignRef | ObjectId |  | null | → MessageCampaign |
| createdBy | ObjectId |  | null | → User |
| dedupeKey | String |  |  |  |

Indexes:

- `{"status":1,"nextAttemptAt":1}`
- `{"createdAt":-1}`
- `{"channel":1,"status":1,"createdAt":-1}`
- `{"patientRef":1,"createdAt":-1}`
- `{"campaignRef":1,"status":1}`
- `{"providerMessageId":1}`
- `{"dedupeKey":1}` — unique, sparse

### message_outbox

Model `MessageOutbox`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| channel | String | yes |  | `sms`, `whatsapp`, `email`, `push` |
| provider | String |  | "" |  |
| addressMasked | String |  | "" |  |
| title | String |  | "" |  |
| body | String |  | "" |  |

Indexes:

- `{"createdAt":1}` — expires after 2592000s

### nextvisits

Model `NextVisit`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| facilityRef | ObjectId |  | null | → Facility |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| scheduledAt | Date | yes |  |  |
| reason | String |  | "" |  |
| notes | String |  | "" |  |
| status | String |  | "scheduled" | `scheduled`, `completed`, `missed`, `cancelled` |
| cancelReason | String |  | "" |  |
| cancelledAt | Date |  | null |  |
| completedAt | Date |  | null |  |
| missedAt | Date |  | null |  |
| rescheduleHistory | object[] |  |  |  |
| rescheduleHistory[].from | Date |  |  |  |
| rescheduleHistory[].to | Date |  |  |  |
| rescheduleHistory[].changedAt | Date |  |  |  |
| rescheduleHistory[].changedByName | String |  |  |  |
| version | Number |  | 1 |  |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"patientRef":1}`
- `{"patientId":1}`
- `{"facilityRef":1}`
- `{"doctorRef":1}`
- `{"scheduledAt":1}`
- `{"status":1}`
- `{"patientRef":1,"status":1,"scheduledAt":-1}`
- `{"deletedAt":1}`

### notificationpreferences

Model `NotificationPreference`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| user | ObjectId |  | null | → User |
| patient | ObjectId |  | null | → Patient |
| emailEnabled | Boolean |  | true |  |
| smsEnabled | Boolean |  | false |  |
| pushEnabled | Boolean |  | false |  |
| inAppEnabled | Boolean |  | true |  |
| appointmentReminders | Boolean |  | true |  |
| followUpReminders | Boolean |  | true |  |
| labNotifications | Boolean |  | true |  |
| vaccinationReminders | Boolean |  | true |  |
| pharmacyNotifications | Boolean |  | true |  |
| securityAlerts | Boolean |  | true |  |
| preferredLanguage | String |  | "en" | `en`, `ta` |
| languageChosenAt | Date |  | null |  |
| quietHoursStart | String |  | "21:00" |  |
| quietHoursEnd | String |  | "07:00" |  |
| timezone | String |  | "Asia/Kolkata" |  |

Indexes:

- `{"user":1}` — unique, sparse

### notifications

Model `Notification`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| notificationNumber | String | yes |  |  |
| recipientUser | ObjectId |  | null | → User |
| recipientPatient | ObjectId |  | null | → Patient |
| recipientRole | String |  | "" |  |
| category | String |  | "system" | `appointment`, `queue`, `follow_up`, `pharmacy`, `laboratory`, `vaccination`, `stock`, `system`, `security`, `emergency`, `administrative` |
| title | String | yes |  |  |
| message | String | yes |  |  |
| titleKey | String |  | "" |  |
| messageKey | String |  | "" |  |
| vars | Mixed |  | (computed) |  |
| priority | String |  | "normal" | `low`, `normal`, `high`, `critical` |
| channels | Array[] |  |  |  |
| status | String |  | "queued" | `queued`, `sent`, `delivered`, `read`, `failed`, `cancelled` |
| deliveries | object[] |  |  |  |
| deliveries[].channel | String | yes |  | `in_app`, `email`, `sms`, `push`, `whatsapp` |
| deliveries[].status | String |  | "queued" | `queued`, `sent`, `delivered`, `read`, `failed`, `cancelled` |
| deliveries[].providerMessageId | String |  | "" |  |
| deliveries[].deliveredAt | Date |  | null |  |
| deliveries[].failedAt | Date |  | null |  |
| deliveries[].failureReason | String |  | "" |  |
| deliveries[].attempts | Number |  | 0 |  |
| relatedEntityType | String |  | "" |  |
| relatedEntityId | String |  | "" |  |
| actionUrl | String |  | "" |  |
| templateCode | String |  | "" |  |
| scheduledFor | Date |  | null |  |
| sentAt | Date |  | null |  |
| deliveredAt | Date |  | null |  |
| readAt | Date |  | null |  |
| failedAt | Date |  | null |  |
| failureReason | String |  | "" |  |
| metadata | Mixed |  | (computed) |  |
| createdBy | ObjectId |  | null | → User |

Indexes:

- `{"notificationNumber":1}` — unique
- `{"recipientUser":1}`
- `{"recipientPatient":1}`
- `{"recipientRole":1}`
- `{"category":1}`
- `{"priority":1}`
- `{"status":1}`
- `{"scheduledFor":1}`
- `{"recipientUser":1,"createdAt":-1}`
- `{"recipientRole":1,"createdAt":-1}`
- `{"status":1,"scheduledFor":1}`

### notificationtemplates

Model `NotificationTemplate`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| templateCode | String | yes |  |  |
| category | String | yes |  |  |
| channel | String | yes |  | `in_app`, `email`, `sms`, `push`, `whatsapp` |
| language | String |  | "en" | `en`, `ta` |
| subject | String |  | "" |  |
| body | String | yes |  |  |
| buttonLabel | String |  | "" |  |
| providerTemplateId | String |  | "" |  |
| variables | Array[] |  |  |  |
| activeStatus | Boolean |  | true |  |
| version | Number |  | 1 |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"templateCode":1,"channel":1,"language":1}` — unique

### organizations

Model `Organization`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| organizationCode | String | yes |  |  |
| name | String | yes |  |  |
| type | String |  | "government" | `government`, `trust`, `private`, `academic`, `ngo`, `demonstration` |
| logo | String |  | "" |  |
| address.line1 | String |  | "" |  |
| address.line2 | String |  | "" |  |
| address.district | String |  | "" |  |
| address.state | String |  | "" |  |
| address.pinCode | String |  | "" |  |
| contactDetails.phone | String |  | "" |  |
| contactDetails.email | String |  | "" |  |
| registrationDetails | Mixed |  | (computed) |  |
| defaultLanguage | String |  | "en" | `en`, `ta` |
| timezone | String |  | "Asia/Kolkata" |  |
| activeStatus | Boolean |  | true |  |
| dataRetentionPolicy | Mixed |  | (computed) |  |
| securityPolicy | Mixed |  | (computed) |  |
| featureFlags | Mixed |  | (computed) |  |
| createdBy | ObjectId |  | null | → User |

Indexes:

- `{"organizationCode":1}` — unique

### otp_codes

Model `OtpCode`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| purpose | String | yes |  | `login`, `reset`, `signup` |
| identifierHash | String | yes |  |  |
| user | ObjectId |  | null | → User |
| codeHash | String | yes |  |  |
| channel | String |  | "sms" | `sms`, `email` |
| attempts | Number |  | 0 |  |
| expiresAt | Date | yes |  |  |
| usedAt | Date |  | null |  |

Indexes:

- `{"identifierHash":1,"purpose":1,"createdAt":-1}`
- `{"expiresAt":1}` — expires after 3600s

### outreachcamps

Model `OutreachCamp`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| campNumber | String | yes |  |  |
| organization | ObjectId | yes |  | → Organization |
| facility | ObjectId | yes |  | → Facility |
| village | String | yes |  |  |
| date | Date | yes |  |  |
| team | Array[] |  |  |  |
| servicesOffered | Array[] |  |  |  |
| expectedPatients | Number |  | 0 |  |
| registeredPatients | Number |  | 0 |  |
| vaccinations | Number |  | 0 |  |
| screeningsRecorded | Number |  | 0 |  |
| referrals | Number |  | 0 |  |
| medicinesIssued | Number |  | 0 |  |
| stockTransferred | Number |  | 0 |  |
| summary | String |  | "" |  |
| status | String |  | "planned" | `planned`, `active`, `completed`, `cancelled` |
| createdBy | ObjectId |  | null | → User |

Indexes:

- `{"campNumber":1}` — unique
- `{"organization":1}`
- `{"facility":1}`
- `{"date":1}`

### patientreports

Model `PatientReport`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| title | String | yes |  |  |
| category | String |  | "other" | `lab_result`, `scan`, `xray`, `ecg`, `discharge_summary`, `referral_letter`, `other` |
| reportDate | String | yes |  |  |
| notes | String |  | "" |  |
| fileId | ObjectId | yes |  |  |
| fileName | String | yes |  |  |
| mimeType | String | yes |  | `application/pdf`, `image/jpeg`, `image/png` |
| size | Number | yes |  |  |
| uploadedBy | ObjectId | yes |  | → User |
| uploadedByName | String |  | "" |  |
| uploadedByRole | String |  | "" |  |

Indexes:

- `{"patientRef":1}`
- `{"patientId":1}`
- `{"category":1}`
- `{"patientRef":1,"reportDate":-1}`
- `{"deletedAt":1}`

### patients

Model `Patient`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientId | String | yes |  |  |
| qrCodeValue | String | yes |  |  |
| photoUrl | String |  | "" |  |
| firstName | String | yes |  |  |
| lastName | String | yes |  |  |
| fullName | String | yes |  |  |
| dateOfBirth | Date |  |  |  |
| age | Number |  | null |  |
| gender | String | yes |  | `male`, `female`, `other` |
| phone | String | yes |  |  |
| aadhaarNumber | String |  |  |  |
| bloodGroup | String |  |  |  |
| email | String |  | "" |  |
| address.village | String |  | "" |  |
| address.district | String |  | "" |  |
| address.state | String |  | "" |  |
| address.pinCode | String |  | "" |  |
| guardianName | String |  | "" |  |
| emergencyContact | String |  | "" |  |
| emergencyContactName | String |  | "" |  |
| emergencyContactRelation | String |  | "" |  |
| preferredLanguage | String |  | "en" | `en`, `ta` |
| occupation | String |  | "" |  |
| insurance | String |  | "" |  |
| disability | String |  | "" |  |
| medicalFlags.medicalHistory | Array[] |  |  |  |
| medicalFlags.allergies | Array[] |  |  |  |
| medicalFlags.chronicDiseases | Array[] |  |  |  |
| medicalFlags.currentMedications | Array[] |  |  |  |
| vitals.heightCm | Number |  | null |  |
| vitals.weightKg | Number |  | null |  |
| vitals.bmi | Number |  | null |  |
| documents | object[] |  |  |  |
| documents[].label | String |  |  |  |
| documents[].url | String |  |  |  |
| documents[].fileType | String |  |  |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| homeFacilityRef | ObjectId |  | null | → Facility |
| status | String |  | "active" | `active`, `archived`, `inactive` |
| registeredBy | String |  | "clinic" | `clinic`, `family`, `self` |
| createdBy | ObjectId | yes |  |  |
| updatedBy | ObjectId |  | null |  |
| archivedAt | Date |  | null |  |
| firstNameTa | String |  | "" |  |
| lastNameTa | String |  | "" |  |
| fullNameTa | String |  | "" |  |

Indexes:

- `{"patientId":1}` — unique
- `{"fullName":1}`
- `{"phone":1}`
- `{"aadhaarNumber":1}` — unique, sparse
- `{"address.village":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`
- `{"homeFacilityRef":1}`
- `{"deletedAt":1}`
- `{"phone":1,"deletedAt":1}`
- `{"createdAt":-1,"deletedAt":1}`
- `{"facilityRef":1,"createdAt":-1,"deletedAt":1}`
- `{"fullName":"text","patientId":"text","phone":"text","aadhaarNumber":"text","address.village":"text"}`

### prescriptions

Model `Prescription`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| prescriptionNumber | String | yes |  |  |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| visitRef | ObjectId | yes |  | → Visit |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| items | object[] |  | [] |  |
| items[].medicineRef | ObjectId |  | null | → Medicine |
| items[].name | String | yes |  |  |
| items[].strength | String |  | "" |  |
| items[].form | String |  | "" |  |
| items[].dose | String |  | "" |  |
| items[].frequency | String |  | "" |  |
| items[].route | String |  | "" |  |
| items[].duration | String |  | "" |  |
| items[].instructions | String |  | "" |  |
| items[].quantity | Number | yes |  |  |
| items[].dispensedQuantity | Number |  | 0 |  |
| items[].notes | String |  | "" |  |
| items[].status | String |  | "pending" | `pending`, `dispensed`, `partially_dispensed`, `out_of_stock`, `substituted`, `cancelled` |
| status | String |  | "pending_pharmacy" | `created`, `pending_pharmacy`, `partially_dispensed`, `fully_dispensed`, `cancelled`, `expired` |
| issuedAt | Date |  | now |  |
| dispensedAt | Date |  | null |  |
| dispensedBy | ObjectId |  | null | → User |
| partialDispensingReason | String |  | "" |  |
| pharmacistNotes | String |  | "" |  |
| substitutionRequests | object[] |  | [] |  |
| substitutionRequests[].itemIndex | Number | yes |  |  |
| substitutionRequests[].requestedMedicineName | String |  | "" |  |
| substitutionRequests[].suggestedMedicineRef | ObjectId |  | null | → Medicine |
| substitutionRequests[].reason | String |  | "" |  |
| substitutionRequests[].status | String |  | "pending" | `pending`, `approved`, `rejected` |
| substitutionRequests[].requestedBy | ObjectId |  | null | → User |
| substitutionRequests[].reviewedBy | ObjectId |  | null | → User |
| substitutionRequests[].reviewedAt | Date |  | null |  |

Indexes:

- `{"prescriptionNumber":1}` — unique
- `{"patientId":1}`
- `{"visitRef":1}`
- `{"status":1}`
- `{"patientId":1,"issuedAt":-1}`
- `{"deletedAt":1}`

### pushsubscriptions

Model `PushSubscription`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| user | ObjectId | yes |  | → User |
| endpointHash | String | yes |  |  |
| endpoint | String | yes |  |  |
| subscription | Mixed | yes |  |  |
| userAgent | String |  | "" |  |
| lastUsedAt | Date |  | now |  |
| activeStatus | Boolean |  | true |  |

Indexes:

- `{"user":1}`
- `{"endpointHash":1}` — unique

### queueentries

Model `QueueEntry`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| tokenNumber | Number | yes |  |  |
| displayToken | String | yes |  |  |
| appointmentRef | ObjectId |  | null | → Appointment |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String | yes |  |  |
| patientName | String | yes |  |  |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| department | String | yes |  |  |
| queueDate | Date | yes |  |  |
| queueType | String |  | "appointment" | `appointment`, `walk_in`, `follow_up`, `emergency` |
| priority | String |  | "normal" | `normal`, `senior_citizen`, `pregnant`, `child`, `disability`, `emergency` |
| status | String |  | "waiting" | `waiting`, `called`, `in_consultation`, `skipped`, `completed`, `cancelled`, `no_show` |
| checkedInAt | Date |  | null |  |
| calledAt | Date |  | null |  |
| consultationStartedAt | Date |  | null |  |
| completedAt | Date |  | null |  |
| skippedAt | Date |  | null |  |
| skippedCount | Number |  | 0 |  |
| estimatedWaitMinutes | Number |  | 0 |  |
| position | Number |  | 0 |  |
| createdBy | ObjectId |  | null | → User |
| emergencyReason | String |  | "" |  |
| noShowReason | String |  | "" |  |

Indexes:

- `{"displayToken":1}`
- `{"patientId":1}`
- `{"department":1}`
- `{"queueDate":1}`
- `{"priority":1}`
- `{"status":1}`
- `{"queueDate":1,"department":1,"status":1}`
- `{"doctorRef":1,"queueDate":1,"status":1}`
- `{"patientId":1,"queueDate":-1}`
- `{"queueDate":1,"displayToken":1}` — unique

### rate_limit_hits

Model `RateLimitHit`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| key | String | yes |  |  |
| windowStart | Date | yes |  |  |
| count | Number |  | 0 |  |
| expiresAt | Date | yes |  |  |

Indexes:

- `{"key":1,"windowStart":1}` — unique
- `{"expiresAt":1}` — expires after 0s

### referrals

Model `Referral`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| referralNumber | String | yes |  |  |
| patient | ObjectId | yes |  | → Patient |
| sourceFacility | ObjectId | yes |  | → Facility |
| sourceDoctor | ObjectId |  | null | → User |
| destinationFacility | ObjectId | yes |  | → Facility |
| destinationDepartment | String |  | "" |  |
| destinationDoctor | ObjectId |  | null | → User |
| reason | String | yes |  |  |
| urgency | String |  | "routine" | `routine`, `priority`, `urgent`, `emergency-transfer` |
| clinicalSummary | String |  | "" |  |
| selectedDocuments | Array[] |  |  |  |
| consent | ObjectId |  | null | → Consent |
| status | String |  | "draft" | `draft`, `pending_consent`, `sent`, `accepted`, `rejected`, `scheduled`, `patient_arrived`, `in_review`, `completed`, `cancelled` |
| sentAt | Date |  | null |  |
| acceptedAt | Date |  | null |  |
| scheduledAt | Date |  | null |  |
| completedAt | Date |  | null |  |
| outcomeSummary | String |  | "" |  |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"referralNumber":1}` — unique
- `{"patient":1}`
- `{"sourceFacility":1}`
- `{"destinationFacility":1}`
- `{"status":1}`
- `{"deletedAt":1}`

### reminderpreferences

Model `ReminderPreference`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientRef | ObjectId | yes |  | → Patient |
| visitReminders | Boolean |  | true |  |
| doseReminders | Boolean |  | true |  |
| refillReminders | Boolean |  | true |  |
| expiryReminders | Boolean |  | true |  |
| missedVisitReminders | Boolean |  | true |  |
| healthCheckReminders | Boolean |  | true |  |
| appointmentMessages | Boolean |  | true |  |
| recordUpdates | Boolean |  | true |  |
| greetings | Boolean |  | true |  |
| yearlyCheckup | Boolean |  | true |  |
| announcements | Boolean |  | true |  |
| channels.push | Boolean |  | true |  |
| channels.sms | Boolean |  | false |  |
| channels.whatsapp | Boolean |  | false |  |
| channels.email | Boolean |  | true |  |
| smsFallback | Boolean |  | true |  |
| optOutToken | String |  |  |  |
| slotTimes.morning | String |  | "08:00" |  |
| slotTimes.afternoon | String |  | "13:00" |  |
| slotTimes.night | String |  | "20:00" |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"patientRef":1}` — unique
- `{"optOutToken":1}` — unique, sparse

### reminders

Model `Reminder`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| type | String | yes |  | `visit_day_before`, `visit_morning`, `dose`, `refill`, `expiry`, `missed_visit_patient`, `missed_visit_doctor`, `health_check`, `birthday`, `yearly_checkup`, `visit_feedback` |
| dedupeKey | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| patientId | String |  | "" |  |
| patientName | String |  | "" |  |
| audience | String |  | "patient" | `patient`, `staff` |
| recipientUser | ObjectId |  | null | → User |
| sourceType | String | yes |  | `next_visit`, `appointment`, `medication`, `dose`, `health_plan`, `patient`, `visit` |
| sourceRef | ObjectId | yes |  |  |
| sourceVersion | Number |  | 1 |  |
| payload | Mixed |  | (computed) |  |
| dueAt | Date | yes |  |  |
| status | String |  | "pending" | `pending`, `processing`, `sent`, `skipped`, `failed` |
| attempts | Number |  | 0 |  |
| nextAttemptAt | Date |  | null |  |
| lockedUntil | Date |  | null |  |
| lastError | String |  | "" |  |
| skipReason | String |  | "" |  |
| channels | Array[] |  |  |  |
| deliveries | object[] |  |  |  |
| deliveries[].channel | String |  |  |  |
| deliveries[].status | String |  |  |  |
| deliveries[].failureReason | String |  |  |  |
| deliveries[].recipient | String |  | "patient" |  |
| deliveries[].messageId | String |  | "" |  |
| notificationRef | ObjectId |  | null | → Notification |
| sentAt | Date |  | null |  |
| simulated | Boolean |  | false |  |

Indexes:

- `{"type":1}`
- `{"dedupeKey":1}` — unique
- `{"patientRef":1}`
- `{"patientId":1}`
- `{"status":1}`
- `{"status":1,"nextAttemptAt":1}`
- `{"createdAt":-1}`

### savedreports

Model `SavedReport`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| reportName | String | yes |  |  |
| description | String |  | "" |  |
| ownerId | String | yes |  |  |
| ownerRole | String | yes |  |  |
| visibility | String |  | "private" | `private`, `role`, `organization` |
| module | String | yes |  |  |
| filters | Mixed |  | (computed) |  |
| columns | Array[] |  |  |  |
| grouping | String |  | "" |  |
| sorting.field | String |  | "" |  |
| sorting.direction | String |  | "desc" | `asc`, `desc` |
| chartType | String |  | "table" |  |
| exportFormat | String |  | "pdf" | `pdf`, `xlsx`, `csv` |

Indexes:

- `{"ownerId":1}`
- `{"ownerRole":1}`
- `{"module":1}`
- `{"ownerId":1,"module":1,"updatedAt":-1}`

### service_prices

Model `ServicePrice`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| name | String | yes |  |  |
| category | String |  | "other" | `consultation`, `laboratory`, `pharmacy`, `vaccination`, `procedure`, `other` |
| pricePaise | Number | yes |  |  |
| activeStatus | Boolean |  | true |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"name":1}` — unique

### shifthandovers

Model `ShiftHandover`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| handoverNumber | String | yes |  |  |
| title | String | yes |  |  |
| handoverNote | String |  | "" |  |
| priority | String |  | "medium" | `low`, `medium`, `high`, `critical` |
| assignedPerson | String |  | "" |  |
| expectedAction | String |  | "" |  |
| dueTime | Date |  | null |  |
| outgoingStaffRef | ObjectId |  | null | → User |
| outgoingStaffName | String |  | "" |  |
| incomingStaffRef | ObjectId |  | null | → User |
| incomingStaffName | String |  | "" |  |
| status | String |  | "open" | `open`, `acknowledged`, `resolved` |
| module | String |  | "operations" |  |
| relatedRecordId | String |  | "" |  |
| comments | object[] |  |  |  |
| comments[].authorRef | ObjectId |  | null | → User |
| comments[].authorName | String |  | "" |  |
| comments[].message | String | yes |  |  |
| comments[].createdAt | Date |  | now |  |
| acknowledgedAt | Date |  | null |  |
| resolvedAt | Date |  | null |  |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| createdBy | ObjectId |  | null | → User |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"handoverNumber":1}` — unique
- `{"priority":1}`
- `{"status":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`

### stockmovements

Model `StockMovement`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| medicineRef | ObjectId | yes |  | → Medicine |
| batchRef | ObjectId |  | null | → MedicineBatch |
| movementType | String | yes |  | `purchase`, `dispensing`, `return`, `adjustment`, `damaged`, `expired`, `transfer_in`, `transfer_out`, `recall` |
| quantity | Number | yes |  |  |
| quantityBefore | Number | yes |  |  |
| quantityAfter | Number | yes |  |  |
| referenceType | String |  | "" |  |
| referenceId | String |  | "" |  |
| reason | String |  | "" |  |
| performedBy | ObjectId |  | null | → User |
| approvedBy | ObjectId |  | null | → User |

Indexes:

- `{"medicineRef":1}`
- `{"batchRef":1}`
- `{"movementType":1}`
- `{"referenceId":1}`

### suppliers

Model `Supplier`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| supplierCode | String | yes |  |  |
| name | String | yes |  |  |
| contactPerson | String |  | "" |  |
| phone | String |  | "" |  |
| email | String |  | "" |  |
| address.line1 | String |  | "" |  |
| address.line2 | String |  | "" |  |
| address.city | String |  | "" |  |
| address.state | String |  | "" |  |
| address.pinCode | String |  | "" |  |
| gstNumber | String |  | "" |  |
| licenseNumber | String |  | "" |  |
| activeStatus | Boolean |  | true |  |
| medicinesSupplied | Array[] |  |  |  |
| notes | String |  | "" |  |

Indexes:

- `{"supplierCode":1}` — unique
- `{"activeStatus":1}`
- `{"name":"text","supplierCode":"text","contactPerson":"text"}`

### systemsettings

Model `SystemSetting`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| key | String | yes |  |  |
| value | Mixed | yes |  |  |
| updatedBy | ObjectId |  | null | → User |

Indexes:

- `{"key":1}` — unique

### user_settings

Model `UserSetting`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| user | ObjectId | yes |  | → User |
| theme | String |  | "system" | `light`, `dark`, `system` |
| reduceMotion | Boolean |  | false |  |
| showWelcome | Boolean |  | true |  |
| sidebarCompact | Boolean |  | false |  |

Indexes:

- `{"user":1}` — unique

### users

Model `User`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| title | String |  | "" | ``, `Dr.` |
| firstName | String |  | "" |  |
| lastName | String |  | "" |  |
| fullName | String | yes |  |  |
| gender | String |  | "" | ``, `male`, `female`, `other` |
| designation | String |  | "" |  |
| email | String | yes |  |  |
| phone | String |  | "" |  |
| passwordHash | String | yes |  |  |
| role | String | yes |  | `admin`, `doctor`, `nurse`, `receptionist`, `pharmacist`, `lab_technician`, `health_worker`, `patient` |
| avatarUrl | String |  | "" |  |
| isActive | Boolean |  | true |  |
| organizationRef | ObjectId |  | null | → Organization |
| primaryFacilityRef | ObjectId |  | null | → Facility |
| allowedFacilities | Array[] |  |  |  |
| allowedDepartments | Array[] |  |  |  |
| regionScope | Array[] |  |  |  |
| tenantRole | String |  | "" |  |
| activeFacilityRef | ObjectId |  | null | → Facility |
| temporaryAssignments | object[] |  |  |  |
| temporaryAssignments[].facilityRef | ObjectId |  | null | → Facility |
| temporaryAssignments[].role | String |  | "" |  |
| temporaryAssignments[].expiresAt | Date |  | null |  |
| loginHistory | object[] |  |  |  |
| loginHistory[].at | Date |  | now |  |
| loginHistory[].ipAddress | String |  | "" |  |
| loginHistory[].userAgent | String |  | "" |  |
| refreshTokens | object[] |  |  |  |
| refreshTokens[].token | String | yes |  |  |
| refreshTokens[].sessionId | String |  | "" |  |
| refreshTokens[].expiresAt | Date | yes |  |  |
| activeSessions | object[] |  |  |  |
| activeSessions[].sessionId | String | yes |  |  |
| activeSessions[].refreshTokenId | String | yes |  |  |
| activeSessions[].ipAddress | String |  | "" |  |
| activeSessions[].userAgent | String |  | "" |  |
| activeSessions[].deviceName | String |  | "" |  |
| activeSessions[].createdAt | Date |  | now |  |
| activeSessions[].lastActiveAt | Date |  | now |  |
| activeSessions[].revokedAt | Date |  | null |  |
| resetPasswordTokenHash | String |  | "" |  |
| resetPasswordExpiresAt | Date |  | null |  |
| permissions | Array[] |  |  |  |
| patientRef | ObjectId |  | null | → Patient |
| mustChangePassword | Boolean |  | false |  |
| lastLoginAt | Date |  | null |  |
| firstNameTa | String |  | "" |  |
| lastNameTa | String |  | "" |  |
| fullNameTa | String |  | "" |  |

Indexes:

- `{"email":1}` — unique
- `{"role":1}`
- `{"isActive":1}`
- `{"organizationRef":1}`
- `{"primaryFacilityRef":1}`
- `{"patientRef":1}`
- `{"fullName":1}`
- `{"fullName":"text","email":"text","phone":"text"}`
- `{"deletedAt":1}`

### vaccinationrecords

Model `VaccinationRecord`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| vaccineRef | ObjectId | yes |  | → Vaccine |
| batchRef | ObjectId | yes |  | → VaccineBatch |
| doseNumber | Number | yes |  |  |
| administeredDate | Date |  | now |  |
| route | String |  | "" |  |
| site | String |  | "" |  |
| administeredBy | ObjectId |  | null | → User |
| facility | String |  | "" |  |
| adverseEventObserved | Boolean |  | false |  |
| adverseEventNotes | String |  | "" |  |
| nextDoseDate | Date |  | null |  |
| scheduleReference | ObjectId |  | null | → VaccinationSchedule |
| certificateNumber | String | yes |  |  |
| notes | String |  | "" |  |
| village | String |  | "" |  |
| adverseEventRecord | object |  | null |  |
| adverseEventRecord.eventType | String |  | "" |  |
| adverseEventRecord.severity | String |  | "" |  |
| adverseEventRecord.onsetTime | String |  | "" |  |
| adverseEventRecord.description | String |  | "" |  |
| adverseEventRecord.actionTaken | String |  | "" |  |
| adverseEventRecord.recordedBy | ObjectId |  | null | → User |
| adverseEventRecord.referralInformation | String |  | "" |  |
| adverseEventRecord.followUpRequired | Boolean |  | false |  |

Indexes:

- `{"patientId":1}`
- `{"vaccineRef":1}`
- `{"administeredDate":1}`
- `{"certificateNumber":1}` — unique
- `{"patientId":1,"vaccineRef":1,"doseNumber":1}` — unique
- `{"deletedAt":1}`

### vaccinationschedules

Model `VaccinationSchedule`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| scheduleName | String | yes |  |  |
| targetGroup | String | yes |  | `infant`, `child`, `adolescent`, `adult`, `pregnant`, `senior_citizen`, `high_risk` |
| ageFrom | Number |  | 0 |  |
| ageTo | Number |  | 1200 |  |
| genderRestriction | String |  | "any" | `male`, `female`, `other`, `any` |
| pregnancyRequirement | Boolean |  | false |  |
| vaccineRef | ObjectId | yes |  | → Vaccine |
| doseNumber | Number | yes |  |  |
| minimumIntervalDays | Number |  | 0 |  |
| recommendedIntervalDays | Number |  | 0 |  |
| nextDoseRules | String |  | "" |  |
| activeStatus | Boolean |  | true |  |

Indexes:

- `{"vaccineRef":1}`
- `{"activeStatus":1}`
- `{"vaccineRef":1,"doseNumber":1}` — unique

### vaccinebatches

Model `VaccineBatch`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| vaccineRef | ObjectId | yes |  | → Vaccine |
| batchNumber | String | yes |  |  |
| manufactureDate | Date |  | null |  |
| expiryDate | Date | yes |  |  |
| receivedQuantity | Number | yes |  |  |
| availableQuantity | Number | yes |  |  |
| storageLocation | String |  | "" |  |
| coldChainStatus | String |  | "maintained" |  |
| supplierRef | ObjectId |  | null | → Supplier |
| receivedDate | Date |  | now |  |
| status | String |  | "active" | `active`, `low_stock`, `expired`, `quarantined`, `exhausted`, `recalled` |

Indexes:

- `{"vaccineRef":1}`
- `{"expiryDate":1}`
- `{"status":1}`
- `{"vaccineRef":1,"batchNumber":1}` — unique

### vaccines

Model `Vaccine`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| vaccineCode | String | yes |  |  |
| vaccineName | String | yes |  |  |
| diseaseProtected | String |  | "" |  |
| manufacturer | String |  | "" |  |
| route | String |  | "" |  |
| dosage | String |  | "" |  |
| storageTemperature | String |  | "" |  |
| ageEligibility.minMonths | Number |  | 0 |  |
| ageEligibility.maxMonths | Number |  | 1200 |  |
| doseSchedule | Array[] |  |  |  |
| activeStatus | Boolean |  | true |  |

Indexes:

- `{"vaccineCode":1}` — unique
- `{"vaccineName":1}`
- `{"activeStatus":1}`
- `{"vaccineCode":"text","vaccineName":"text","diseaseProtected":"text"}`

### visit_feedback

Model `VisitFeedback`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| visitRef | ObjectId | yes |  | → Visit |
| patientRef | ObjectId | yes |  | → Patient |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| visitDate | Date | yes |  |  |
| rating | Number | yes |  |  |
| topics | Array[] |  |  |  |
| comment | String |  | "" |  |
| submittedBy | ObjectId |  | null | → User |

Indexes:

- `{"visitRef":1}` — unique
- `{"createdAt":-1}`
- `{"doctorRef":1,"createdAt":-1}`

### visits

Model `Visit`. Primary key `_id` (ObjectId). Has `createdAt` / `updatedAt`. Soft delete: `deletedAt`, `deletedBy`.

| Field | Type | Required | Default | Allowed values / refers to |
| --- | --- | --- | --- | --- |
| visitId | String | yes |  |  |
| patientId | String | yes |  |  |
| patientRef | ObjectId | yes |  | → Patient |
| organizationRef | ObjectId |  | null | → Organization |
| facilityRef | ObjectId |  | null | → Facility |
| doctorRef | ObjectId |  | null | → User |
| doctorName | String |  | "" |  |
| symptoms | Array[] |  |  |  |
| complaint | String |  | "" |  |
| symptomDuration | String |  | "" |  |
| provisionalDiagnosis | String |  | "" |  |
| diagnosis | String |  | "" |  |
| vitals.heightCm | Number |  | null |  |
| vitals.weightKg | Number |  | null |  |
| vitals.bmi | Number |  | null |  |
| vitals.pulse | Number |  | null |  |
| vitals.temperatureC | Number |  | null |  |
| vitals.bloodPressure | String |  | "" |  |
| vitals.respiratoryRate | Number |  | null |  |
| vitals.spo2 | Number |  | null |  |
| vitals.bloodGlucose | Number |  | null |  |
| vitals.painScore | Number |  | null |  |
| advice | String |  | "" |  |
| prescription | object[] |  |  |  |
| prescription[].name | String |  |  |  |
| prescription[].strength | String |  |  |  |
| prescription[].form | String |  |  |  |
| prescription[].dose | String |  |  |  |
| prescription[].frequency | String |  |  |  |
| prescription[].route | String |  |  |  |
| prescription[].duration | String |  |  |  |
| prescription[].instructions | String |  |  |  |
| prescription[].quantity | Number |  |  |  |
| prescription[].notes | String |  |  |  |
| labRequests | object[] |  |  |  |
| labRequests[].testName | String |  |  |  |
| labRequests[].priority | String |  |  |  |
| labRequests[].clinicalNotes | String |  |  |  |
| labRequests[].requestedDate | Date |  |  |  |
| labRequests[].status | String |  |  |  |
| notes | String |  | "" |  |
| followUpDate | Date |  | null |  |
| attachments | object[] |  |  |  |
| attachments[].label | String |  |  |  |
| attachments[].url | String |  |  |  |
| attachments[].fileType | String |  |  |  |
| visitDate | Date |  | now |  |
| visitStatus | String |  | "draft" | `draft`, `in_progress`, `completed`, `follow_up_due`, `cancelled` |
| createdBy | ObjectId |  | null | → User |
| appointmentRef | ObjectId |  | null | → Appointment |
| queueEntryRef | ObjectId |  | null | → QueueEntry |

Indexes:

- `{"visitId":1}` — unique
- `{"patientId":1}`
- `{"organizationRef":1}`
- `{"facilityRef":1}`
- `{"visitDate":1}`
- `{"patientId":1,"visitDate":-1}`
- `{"facilityRef":1,"visitDate":-1}`
- `{"deletedAt":1}`

<!-- GENERATED:END -->
