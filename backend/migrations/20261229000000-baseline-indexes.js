/*
 * Baseline: every index the app used when migrations were introduced
 * (29 Dec 2026). Indexes the server used to build on start-up are now made
 * here, so the database shape is set by migrations only. Safe to run on a
 * database that already has them (createIndex is a no-op for an identical index).
 */
const INDEXES = [
  {
    "collection": "aiaudits",
    "key": {
      "feature": 1
    },
    "options": {}
  },
  {
    "collection": "alerts",
    "key": {
      "alertNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "alerts",
    "key": {
      "category": 1
    },
    "options": {}
  },
  {
    "collection": "alerts",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "alerts",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "alerts",
    "key": {
      "severity": 1
    },
    "options": {}
  },
  {
    "collection": "alerts",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "appointmentDate": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "appointmentDate": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "appointmentNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "appointments",
    "key": {
      "department": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "doctorRef": 1,
      "appointmentDate": 1,
      "startTime": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "doctorRef": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "facilityRef": 1,
      "appointmentDate": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "isArchived": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "patientId": 1,
      "appointmentDate": -1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "patientRef": 1,
      "appointmentDate": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "priority": 1
    },
    "options": {}
  },
  {
    "collection": "appointments",
    "key": {
      "slotKey": 1
    },
    "options": {
      "unique": true,
      "sparse": true
    }
  },
  {
    "collection": "appointments",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "auditlogs",
    "key": {
      "action": 1
    },
    "options": {}
  },
  {
    "collection": "auditlogs",
    "key": {
      "createdAt": -1
    },
    "options": {}
  },
  {
    "collection": "auditlogs",
    "key": {
      "resourceType": 1
    },
    "options": {}
  },
  {
    "collection": "backupjobs",
    "key": {
      "backupNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "backupjobs",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "organization": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "patient": 1,
      "sourceFacility": 1,
      "receivingFacility": 1,
      "consentType": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "patient": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "receivingFacility": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "sourceFacility": 1
    },
    "options": {}
  },
  {
    "collection": "consents",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "devices",
    "key": {
      "deviceId": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "devices",
    "key": {
      "facility": 1
    },
    "options": {}
  },
  {
    "collection": "devices",
    "key": {
      "organization": 1
    },
    "options": {}
  },
  {
    "collection": "dispensingrecords",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "dispensingrecords",
    "key": {
      "prescriptionRef": 1
    },
    "options": {}
  },
  {
    "collection": "doctorschedules",
    "key": {
      "doctorRef": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "documentverifications",
    "key": {
      "documentNumber": 1
    },
    "options": {}
  },
  {
    "collection": "documentverifications",
    "key": {
      "documentType": 1
    },
    "options": {}
  },
  {
    "collection": "documentverifications",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "documentverifications",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "documentverifications",
    "key": {
      "publicToken": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "documentverifications",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "documentverifications",
    "key": {
      "verificationCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "facilities",
    "key": {
      "facilityCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "facilities",
    "key": {
      "organization": 1,
      "name": 1
    },
    "options": {}
  },
  {
    "collection": "facilities",
    "key": {
      "organization": 1
    },
    "options": {}
  },
  {
    "collection": "facilities",
    "key": {
      "parentFacility": 1
    },
    "options": {}
  },
  {
    "collection": "familylinks",
    "key": {
      "managerUser": 1,
      "memberPatient": 1
    },
    "options": {
      "unique": true,
      "partialFilterExpression": {
        "status": {
          "$in": [
            "pending",
            "active"
          ]
        }
      }
    }
  },
  {
    "collection": "familylinks",
    "key": {
      "managerUser": 1
    },
    "options": {}
  },
  {
    "collection": "familylinks",
    "key": {
      "memberPatient": 1
    },
    "options": {}
  },
  {
    "collection": "familylinks",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "featureflags",
    "key": {
      "key": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "followuptasks",
    "key": {
      "assignedUserRef": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "category": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "dueDate": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "householdRef": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "followuptasks",
    "key": {
      "taskNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "followuptasks",
    "key": {
      "village": 1
    },
    "options": {}
  },
  {
    "collection": "healthreadings",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "healthreadings",
    "key": {
      "patientRef": 1,
      "metric": 1,
      "takenAt": -1
    },
    "options": {}
  },
  {
    "collection": "healthreadings",
    "key": {
      "patientRef": 1,
      "takenAt": -1
    },
    "options": {}
  },
  {
    "collection": "healthtrackingplans",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "healthtrackingplans",
    "key": {
      "patientRef": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "healthtrackingplans",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "familyName": 1
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "householdId": "text",
      "familyName": "text",
      "village": "text",
      "headOfHousehold": "text"
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "householdId": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "households",
    "key": {
      "members.patientId": 1
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "households",
    "key": {
      "village": 1
    },
    "options": {}
  },
  {
    "collection": "integrationconnections",
    "key": {
      "provider": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "labrequests",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "labrequests",
    "key": {
      "priority": 1
    },
    "options": {}
  },
  {
    "collection": "labrequests",
    "key": {
      "requestNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "labrequests",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "labrequests",
    "key": {
      "visitRef": 1
    },
    "options": {}
  },
  {
    "collection": "labresults",
    "key": {
      "labRequestRef": 1
    },
    "options": {}
  },
  {
    "collection": "labresults",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "labsamples",
    "key": {
      "labRequestRef": 1
    },
    "options": {}
  },
  {
    "collection": "labsamples",
    "key": {
      "sampleId": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "labtestcatalogues",
    "key": {
      "activeStatus": 1
    },
    "options": {}
  },
  {
    "collection": "labtestcatalogues",
    "key": {
      "testCode": "text",
      "testName": "text",
      "category": "text"
    },
    "options": {}
  },
  {
    "collection": "labtestcatalogues",
    "key": {
      "testCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "labtestcatalogues",
    "key": {
      "testName": 1
    },
    "options": {}
  },
  {
    "collection": "medicationdoses",
    "key": {
      "medicationRef": 1,
      "scheduledFor": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "medicationdoses",
    "key": {
      "patientRef": 1,
      "date": 1
    },
    "options": {}
  },
  {
    "collection": "medicationdoses",
    "key": {
      "status": 1,
      "scheduledFor": 1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "endDate": 1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "patientRef": 1,
      "status": 1,
      "endDate": -1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "medicationplans",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "medicinebatches",
    "key": {
      "expiryDate": 1
    },
    "options": {}
  },
  {
    "collection": "medicinebatches",
    "key": {
      "medicineRef": 1,
      "batchNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "medicinebatches",
    "key": {
      "medicineRef": 1
    },
    "options": {}
  },
  {
    "collection": "medicinebatches",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "activeStatus": 1
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "brandName": 1
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "category": 1
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "genericName": "text",
      "brandName": "text",
      "manufacturer": "text"
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "genericName": 1
    },
    "options": {}
  },
  {
    "collection": "medicines",
    "key": {
      "medicineCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "nextvisits",
    "key": {
      "doctorRef": 1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "patientRef": 1,
      "status": 1,
      "scheduledAt": -1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "scheduledAt": 1
    },
    "options": {}
  },
  {
    "collection": "nextvisits",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "notificationpreferences",
    "key": {
      "user": 1
    },
    "options": {
      "unique": true,
      "sparse": true
    }
  },
  {
    "collection": "notifications",
    "key": {
      "category": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "notificationNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "notifications",
    "key": {
      "priority": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "recipientPatient": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "recipientRole": 1,
      "createdAt": -1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "recipientRole": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "recipientUser": 1,
      "createdAt": -1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "recipientUser": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "scheduledFor": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "status": 1,
      "scheduledFor": 1
    },
    "options": {}
  },
  {
    "collection": "notifications",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "notificationtemplates",
    "key": {
      "templateCode": 1,
      "channel": 1,
      "language": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "organizations",
    "key": {
      "organizationCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "outreachcamps",
    "key": {
      "campNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "outreachcamps",
    "key": {
      "date": 1
    },
    "options": {}
  },
  {
    "collection": "outreachcamps",
    "key": {
      "facility": 1
    },
    "options": {}
  },
  {
    "collection": "outreachcamps",
    "key": {
      "organization": 1
    },
    "options": {}
  },
  {
    "collection": "patientreports",
    "key": {
      "category": 1
    },
    "options": {}
  },
  {
    "collection": "patientreports",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "patientreports",
    "key": {
      "patientRef": 1,
      "reportDate": -1
    },
    "options": {}
  },
  {
    "collection": "patientreports",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "aadhaarNumber": 1
    },
    "options": {
      "unique": true,
      "sparse": true
    }
  },
  {
    "collection": "patients",
    "key": {
      "address.village": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "createdAt": -1,
      "deletedAt": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "deletedAt": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "facilityRef": 1,
      "createdAt": -1,
      "deletedAt": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "fullName": "text",
      "patientId": "text",
      "phone": "text",
      "aadhaarNumber": "text",
      "address.village": "text"
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "fullName": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "homeFacilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "patientId": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "patients",
    "key": {
      "phone": 1,
      "deletedAt": 1
    },
    "options": {}
  },
  {
    "collection": "patients",
    "key": {
      "phone": 1
    },
    "options": {}
  },
  {
    "collection": "prescriptions",
    "key": {
      "patientId": 1,
      "issuedAt": -1
    },
    "options": {}
  },
  {
    "collection": "prescriptions",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "prescriptions",
    "key": {
      "prescriptionNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "prescriptions",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "prescriptions",
    "key": {
      "visitRef": 1
    },
    "options": {}
  },
  {
    "collection": "pushsubscriptions",
    "key": {
      "endpointHash": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "pushsubscriptions",
    "key": {
      "user": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "department": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "displayToken": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "doctorRef": 1,
      "queueDate": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "patientId": 1,
      "queueDate": -1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "priority": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "queueDate": 1,
      "department": 1,
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "queueDate": 1,
      "displayToken": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "queueentries",
    "key": {
      "queueDate": 1
    },
    "options": {}
  },
  {
    "collection": "queueentries",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "referrals",
    "key": {
      "destinationFacility": 1
    },
    "options": {}
  },
  {
    "collection": "referrals",
    "key": {
      "patient": 1
    },
    "options": {}
  },
  {
    "collection": "referrals",
    "key": {
      "referralNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "referrals",
    "key": {
      "sourceFacility": 1
    },
    "options": {}
  },
  {
    "collection": "referrals",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "reminderpreferences",
    "key": {
      "patientRef": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "reminders",
    "key": {
      "createdAt": -1
    },
    "options": {}
  },
  {
    "collection": "reminders",
    "key": {
      "dedupeKey": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "reminders",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "reminders",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "reminders",
    "key": {
      "status": 1,
      "nextAttemptAt": 1
    },
    "options": {}
  },
  {
    "collection": "reminders",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "reminders",
    "key": {
      "type": 1
    },
    "options": {}
  },
  {
    "collection": "savedreports",
    "key": {
      "module": 1
    },
    "options": {}
  },
  {
    "collection": "savedreports",
    "key": {
      "ownerId": 1,
      "module": 1,
      "updatedAt": -1
    },
    "options": {}
  },
  {
    "collection": "savedreports",
    "key": {
      "ownerId": 1
    },
    "options": {}
  },
  {
    "collection": "savedreports",
    "key": {
      "ownerRole": 1
    },
    "options": {}
  },
  {
    "collection": "shifthandovers",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "shifthandovers",
    "key": {
      "handoverNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "shifthandovers",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "shifthandovers",
    "key": {
      "priority": 1
    },
    "options": {}
  },
  {
    "collection": "shifthandovers",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "stockmovements",
    "key": {
      "batchRef": 1
    },
    "options": {}
  },
  {
    "collection": "stockmovements",
    "key": {
      "medicineRef": 1
    },
    "options": {}
  },
  {
    "collection": "stockmovements",
    "key": {
      "movementType": 1
    },
    "options": {}
  },
  {
    "collection": "stockmovements",
    "key": {
      "referenceId": 1
    },
    "options": {}
  },
  {
    "collection": "suppliers",
    "key": {
      "activeStatus": 1
    },
    "options": {}
  },
  {
    "collection": "suppliers",
    "key": {
      "name": "text",
      "supplierCode": "text",
      "contactPerson": "text"
    },
    "options": {}
  },
  {
    "collection": "suppliers",
    "key": {
      "supplierCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "systemsettings",
    "key": {
      "key": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "users",
    "key": {
      "email": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "users",
    "key": {
      "fullName": "text",
      "email": "text",
      "phone": "text"
    },
    "options": {}
  },
  {
    "collection": "users",
    "key": {
      "isActive": 1
    },
    "options": {}
  },
  {
    "collection": "users",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "users",
    "key": {
      "patientRef": 1
    },
    "options": {}
  },
  {
    "collection": "users",
    "key": {
      "primaryFacilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "users",
    "key": {
      "role": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinationrecords",
    "key": {
      "administeredDate": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinationrecords",
    "key": {
      "certificateNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "vaccinationrecords",
    "key": {
      "patientId": 1,
      "vaccineRef": 1,
      "doseNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "vaccinationrecords",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinationrecords",
    "key": {
      "vaccineRef": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinationschedules",
    "key": {
      "activeStatus": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinationschedules",
    "key": {
      "vaccineRef": 1,
      "doseNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "vaccinationschedules",
    "key": {
      "vaccineRef": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinebatches",
    "key": {
      "expiryDate": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinebatches",
    "key": {
      "status": 1
    },
    "options": {}
  },
  {
    "collection": "vaccinebatches",
    "key": {
      "vaccineRef": 1,
      "batchNumber": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "vaccinebatches",
    "key": {
      "vaccineRef": 1
    },
    "options": {}
  },
  {
    "collection": "vaccines",
    "key": {
      "activeStatus": 1
    },
    "options": {}
  },
  {
    "collection": "vaccines",
    "key": {
      "vaccineCode": "text",
      "vaccineName": "text",
      "diseaseProtected": "text"
    },
    "options": {}
  },
  {
    "collection": "vaccines",
    "key": {
      "vaccineCode": 1
    },
    "options": {
      "unique": true
    }
  },
  {
    "collection": "vaccines",
    "key": {
      "vaccineName": 1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "facilityRef": 1,
      "visitDate": -1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "facilityRef": 1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "organizationRef": 1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "patientId": 1,
      "visitDate": -1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "patientId": 1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "visitDate": 1
    },
    "options": {}
  },
  {
    "collection": "visits",
    "key": {
      "visitId": 1
    },
    "options": {
      "unique": true
    }
  }
];

export const up = async (db) => {
  for (const { collection, key, options } of INDEXES) {
    await db.collection(collection).createIndex(key, options);
  }
};

export const down = async (db) => {
  for (const { collection, key } of INDEXES) {
    await db.collection(collection).dropIndex(key).catch(() => {});
  }
};
