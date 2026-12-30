/*
 * Seed part 1: the organisation, its facilities, staff accounts, the
 * medicine / lab / vaccine catalogues and the patients (with families).
 */
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { AuditLog } from "../models/audit-log.model.js";
import { DoctorProfile } from "../models/doctor-profile.model.js";
import { DoctorSchedule } from "../models/doctor-schedule.model.js";
import { Facility } from "../models/facility.model.js";
import { FamilyLink } from "../models/family-link.model.js";
import { LabTestCatalogue } from "../models/lab-test-catalogue.model.js";
import { Medicine } from "../models/medicine.model.js";
import { MedicineBatch } from "../models/medicine-batch.model.js";
import { NotificationPreference } from "../models/notification-preference.model.js";
import { Organization } from "../models/organization.model.js";
import { Patient } from "../models/patient.model.js";
import { ReminderPreference } from "../models/reminder-preference.model.js";
import { StockMovement } from "../models/stock-movement.model.js";
import { Supplier } from "../models/supplier.model.js";
import { User } from "../models/user.model.js";
import { VaccinationSchedule } from "../models/vaccination-schedule.model.js";
import { Vaccine } from "../models/vaccine.model.js";
import { VaccineBatch } from "../models/vaccine-batch.model.js";
import { generateMedicineCode, generatePatientId } from "../utils/id-generator.js";
import { CONDITIONS, FACILITIES, LAB_TESTS, MEDICINES, ORGANIZATION, SUPPLIERS, VACCINES } from "./catalogue.js";
import { FAMILIES, KEY_PATIENTS, STAFF } from "./people.js";
import { PROJECT_INFO, PROJECT_INFO_KEY } from "../constants/project-info.js";
import { SystemSetting } from "../models/system-setting.model.js";
import { copyName, formatName } from "../utils/person-name.js";

const BLOOD_GROUPS = ["O+", "O+", "B+", "B+", "A+", "AB+", "O-", "A-"];

const ageOn = (dateOfBirth, today) => {
  const birth = new Date(`${dateOfBirth}T00:00:00Z`);
  const now = new Date(`${today}T00:00:00Z`);
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  if (now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age;
};

export async function buildOrganisationAndStaff(ctx, { staffPassword }) {
  const organization = await Organization.create({ ...ORGANIZATION, defaultLanguage: "en", timezone: ctx.timezone, createdAt: ctx.at(-400, "09:00"), updatedAt: ctx.at(-400, "09:00") });

  const facilities = {};
  for (const spec of FACILITIES) {
    const { key, ...fields } = spec;
    facilities[key] = await Facility.create({
      ...fields,
      organization: organization._id,
      parentFacility: key === "mathur" ? facilities.main?._id : null,
      createdAt: ctx.at(-400, "09:00"),
      updatedAt: ctx.at(-400, "09:00"),
    });
  }
  const homeFacilities = [facilities.main._id, facilities.mathur._id];

  const passwordHash = await bcrypt.hash(staffPassword, 12);
  const staff = {};
  for (const spec of STAFF) {
    const facility = facilities[spec.facility || "main"];
    staff[spec.key] = await User.create({
      ...Object.fromEntries(["title", "firstName", "lastName", "firstNameTa", "lastNameTa", "gender", "designation"].map((field) => [field, spec[field] || ""])),
      email: spec.email,
      phone: spec.phone,
      role: spec.role,
      passwordHash,
      isActive: true,
      mustChangePassword: false,
      organizationRef: organization._id,
      primaryFacilityRef: facility._id,
      activeFacilityRef: facility._id,
      allowedFacilities: homeFacilities,
      lastLoginAt: ctx.at(-1, "09:05"),
      createdAt: ctx.at(-380, "10:00"),
      updatedAt: ctx.at(-2, "10:00"),
    });
    await NotificationPreference.create({ user: staff[spec.key]._id, preferredLanguage: "en", languageChosenAt: ctx.at(-380, "10:00") });
    if (spec.profile) await DoctorProfile.create({ user: staff[spec.key]._id, ...spec.profile, updatedBy: staff[spec.key]._id });
    if (spec.schedule) await DoctorSchedule.create({ doctorRef: staff[spec.key]._id, ...spec.schedule, activeStatus: true });
  }

  await SystemSetting.create({ key: PROJECT_INFO_KEY, value: PROJECT_INFO, updatedBy: null });

  return { organization, facilities, staff };
}

export async function buildCatalogues(ctx, { staff }) {
  const rnd = ctx.rnd;
  const suppliers = await Supplier.insertMany(SUPPLIERS.map((item) => ({ ...item, activeStatus: true })));

  // Medicines, each with one or two batches and the stock movements that explain the balance.
  const medicines = {};
  const batches = [];
  const movements = [];
  for (const [key, spec] of Object.entries(MEDICINES)) {
    const { rx, ...fields } = spec;
    const medicine = await Medicine.create({
      ...fields,
      medicineCode: await generateMedicineCode(ctx.now.toJSDate()),
      unit: spec.dosageForm === "syrup" || spec.dosageForm === "suspension" ? "bottle" : spec.dosageForm === "sachet" ? "sachet" : spec.dosageForm === "inhaler" ? "inhaler" : spec.dosageForm === "cream" ? "tube" : "unit",
      storageConditions: "Store below 25 °C, away from sunlight",
      prescriptionRequired: !["ors", "calamine", "vitaminB"].includes(key),
      activeStatus: true,
      minimumStockLevel: 50,
      reorderLevel: 100,
      createdBy: staff.kannan._id,
    });
    medicines[key] = { ...medicine.toObject(), rx };

    const lowStock = ["salbutamolInhaler", "nitrofurantoin100", "montelukast10"].includes(key);
    const expiringSoon = ["amoxicillin500", "cetirizine10"].includes(key);
    const received = rnd.pick([500, 1000, 1500]);
    const available = lowStock ? rnd.int(20, 45) : rnd.int(Math.round(received * 0.35), Math.round(received * 0.8));
    const batch = {
      _id: undefined,
      medicineRef: medicine._id,
      batchNumber: `${fields.genericName.slice(0, 3).toUpperCase()}${rnd.int(2401, 2612)}${String.fromCharCode(65 + rnd.int(0, 5))}`,
      supplierRef: suppliers[key === "ifa" || key === "ors" ? 0 : rnd.int(0, 1)]._id,
      manufactureDate: new Date(`${ctx.day(-rnd.int(150, 300))}T00:00:00Z`),
      expiryDate: new Date(`${ctx.day(expiringSoon ? rnd.int(20, 45) : rnd.int(240, 700))}T00:00:00Z`),
      purchasePrice: rnd.around(2.5, 2, 2),
      unitCost: rnd.around(2.5, 2, 2),
      receivedQuantity: received,
      availableQuantity: available,
      storageLocation: `Rack ${String.fromCharCode(65 + rnd.int(0, 4))}-${rnd.int(1, 6)}`,
      receivedDate: new Date(`${ctx.day(-rnd.int(40, 90))}T00:00:00Z`),
      purchaseReference: `PO-${rnd.int(10200, 10999)}`,
      status: lowStock ? "low_stock" : "active",
      createdBy: staff.kannan._id,
    };
    delete batch._id;
    batches.push(batch);
  }
  const savedBatches = await MedicineBatch.insertMany(batches);
  for (const batch of savedBatches) {
    movements.push({
      medicineRef: batch.medicineRef,
      batchRef: batch._id,
      movementType: "purchase",
      quantity: batch.receivedQuantity,
      quantityBefore: 0,
      quantityAfter: batch.receivedQuantity,
      referenceType: "purchase_order",
      referenceId: batch.purchaseReference,
      reason: "Stock received from supplier",
      performedBy: staff.kannan._id,
      createdAt: batch.receivedDate,
      updatedAt: batch.receivedDate,
    });
    const used = batch.receivedQuantity - batch.availableQuantity;
    if (used) {
      movements.push({
        medicineRef: batch.medicineRef,
        batchRef: batch._id,
        movementType: "dispensing",
        quantity: used,
        quantityBefore: batch.receivedQuantity,
        quantityAfter: batch.availableQuantity,
        referenceType: "dispensing_summary",
        referenceId: `DISP-${ctx.day(-1)}`,
        reason: "Dispensed to patients",
        performedBy: staff.kannan._id,
        createdAt: ctx.at(-1, "18:00"),
        updatedAt: ctx.at(-1, "18:00"),
      });
    }
  }
  await StockMovement.insertMany(movements);
  const batchByMedicine = new Map(savedBatches.map((batch) => [String(batch.medicineRef), batch]));

  // Laboratory test catalogue.
  const labTests = {};
  for (const [testCode, spec] of Object.entries(LAB_TESTS)) {
    const { parameters, ...fields } = spec;
    const test = await LabTestCatalogue.create({
      ...fields,
      testCode,
      activeStatus: true,
      preparationInstructions: ["FBS", "LIPID"].includes(testCode) ? "Do not eat for 8–10 hours before the test. Water is fine." : "",
      parameters: parameters.map(([name, unit, referenceRange]) => ({ name, unit, referenceRange, valueType: /Nil|Negative/.test(referenceRange) ? "text" : "number" })),
    });
    labTests[testCode] = { ...test.toObject(), resultParameters: parameters };
  }

  // Vaccines, batches and the national schedule.
  const vaccines = {};
  for (const spec of VACCINES) {
    const { code: vaccineCode, target, doses, ...fields } = spec;
    const vaccine = await Vaccine.create({ ...fields, vaccineCode, activeStatus: true });
    const batch = await VaccineBatch.create({
      vaccineRef: vaccine._id,
      batchNumber: `${vaccineCode}${rnd.int(2410, 2611)}`,
      manufactureDate: new Date(`${ctx.day(-rnd.int(60, 180))}T00:00:00Z`),
      expiryDate: new Date(`${ctx.day(rnd.int(120, 400))}T00:00:00Z`),
      receivedQuantity: 200,
      availableQuantity: vaccineCode === "MR" ? 18 : rnd.int(60, 160),
      storageLocation: "ILR fridge 1",
      coldChainStatus: "2–8 °C maintained",
      supplierRef: suppliers[0]._id,
      receivedDate: new Date(`${ctx.day(-30)}T00:00:00Z`),
      status: vaccineCode === "MR" ? "low_stock" : "active",
    });
    for (let dose = 1; dose <= doses; dose += 1) {
      await VaccinationSchedule.create({
        scheduleName: `${fields.vaccineName} dose ${dose}`,
        targetGroup: target,
        ageFrom: fields.ageEligibility.minMonths,
        ageTo: fields.ageEligibility.maxMonths,
        genderRestriction: target === "pregnant" ? "female" : "any",
        pregnancyRequirement: target === "pregnant",
        vaccineRef: vaccine._id,
        doseNumber: dose,
        minimumIntervalDays: dose === 1 ? 0 : 28,
        recommendedIntervalDays: dose === 1 ? 0 : 28,
        nextDoseRules: fields.doseSchedule[dose - 1] || "",
        activeStatus: true,
      });
    }
    vaccines[vaccineCode] = { ...vaccine.toObject(), batch, doses };
  }

  return { medicines, batchByMedicine, labTests, vaccines };
}

export async function buildPatients(ctx, { organization, facilities, staff, patientPassword }) {
  const rnd = ctx.rnd;
  const usedPhones = new Set(KEY_PATIENTS.map((item) => item.phone));
  const newPhone = () => {
    let phone;
    do phone = `9${rnd.pick(["4", "5", "6", "7", "8"])}${String(rnd.int(10000000, 99999999))}`;
    while (usedPhones.has(phone));
    usedPhones.add(phone);
    return phone;
  };

  const thisYear = Number(ctx.today.slice(0, 4));
  const generated = FAMILIES.flatMap(([village, members], home) => {
    const headPhone = newPhone();
    return members.map(([firstName, firstNameTa, lastName, lastNameTa, gender, age, relationship, occupation, more = {}], index) => ({
      key: `f${home}-${index}`,
      home: `f${home}`,
      firstName,
      firstNameTa,
      lastName,
      lastNameTa,
      gender,
      relationship,
      occupation,
      village,
      dateOfBirth: `${thisYear - age}-${String(rnd.int(1, age < 3 ? 6 : 12)).padStart(2, "0")}-${String(rnd.int(1, 28)).padStart(2, "0")}`,
      phone: index === 0 || age < 18 ? headPhone : newPhone(),
      conditions: more.conditions || [],
      pregnant: Boolean(more.pregnant),
    }));
  });

  const specs = [...KEY_PATIENTS, ...generated];
  /** The rest of the household, each with how they are related to this person. */
  const relativesOf = (spec) => {
    if (spec.nextOfKin) return [{ item: specs.find((item) => item.key === spec.nextOfKin[0]), relation: spec.nextOfKin[1] }];
    const ageNow = (item) => ageOn(item.dateOfBirth, ctx.today);
    const relation = (item) => {
      const older = ageNow(item) - ageNow(spec);
      const givesInitial = item.firstName.startsWith(spec.lastName);
      const takesInitial = spec.firstName.startsWith(item.lastName);
      if (Math.abs(older) <= 12 && item.gender !== spec.gender) {
        if (item.gender === "male" && givesInitial) return "Husband";
        if (item.gender === "female" && takesInitial) return "Wife";
      }
      if (older >= 18 && older <= 45 && (givesInitial || spec.relationship === "son" || spec.relationship === "daughter")) return item.gender === "male" ? "Father" : "Mother";
      if (older <= -18 && takesInitial) return item.gender === "male" ? "Son" : "Daughter";
      return "";
    };
    const order = ["Husband", "Wife", "Father", "Mother", "Son", "Daughter"];
    return specs
      .filter((item) => item.home === spec.home && item !== spec && ageNow(item) >= 18)
      .map((item) => ({ item, relation: relation(item) }))
      .filter((row) => row.relation)
      .sort((left, right) => order.indexOf(left.relation) - order.indexOf(right.relation));
  };
  const guardianOf = (child) => relativesOf(child).find((row) => ["Father", "Mother"].includes(row.relation)).item;
  /** Who to call in an emergency: someone else from the house, else a brother who lives elsewhere. */
  const emergencyOf = (spec) => {
    const [nearest] = relativesOf(spec);
    if (!nearest) return { emergencyContact: newPhone(), emergencyContactName: formatName({ firstName: spec.gender === "female" ? "Ravi" : "Mani", lastName: spec.lastName }), emergencyContactRelation: "Brother" };
    return { emergencyContact: nearest.item.phone, emergencyContactName: formatName(nearest.item), emergencyContactRelation: nearest.relation };
  };
  const patients = {};
  for (const spec of specs) {
    const age = ageOn(spec.dateOfBirth, ctx.today);
    const heightCm = age < 13 ? Math.round(72 + age * 6 + rnd.int(-3, 3)) : spec.gender === "female" ? rnd.int(148, 165) : rnd.int(158, 178);
    const weightKg = age < 13 ? Math.round(8 + age * 2.4 + rnd.int(-1, 1)) : rnd.int(48, 82);
    const registeredDaysAgo = spec.family ? rnd.int(110, 130) : rnd.int(110, 700);
    const facility = ["Mathur", "Uthangarai"].includes(spec.village) ? facilities.mathur : facilities.main;
    const conditions = (spec.conditions || []).map((key) => CONDITIONS[key].label);
    const patient = await Patient.create({
      patientId: await generatePatientId(ctx.now.toJSDate()),
      qrCodeValue: `rhms-card:${randomUUID()}`,
      firstName: spec.firstName,
      lastName: spec.lastName,
      firstNameTa: spec.firstNameTa,
      lastNameTa: spec.lastNameTa,
      dateOfBirth: new Date(`${spec.dateOfBirth}T00:00:00Z`),
      age,
      gender: spec.gender,
      phone: spec.phone,
      bloodGroup: spec.bloodGroup || rnd.pick(BLOOD_GROUPS),
      address: { village: spec.village, district: "Krishnagiri", state: "Tamil Nadu", pinCode: "" },
      guardianName: age < 18 ? formatName(guardianOf(spec)) : "",
      ...emergencyOf(spec),
      occupation: spec.occupation,
      medicalFlags: {
        chronicDiseases: conditions,
        allergies: rnd.chance(0.08) ? [rnd.pick(["Penicillin", "Sulpha drugs", "Dust"])] : [],
        medicalHistory: spec.pregnant ? ["G2P1, previous normal delivery"] : age > 55 && rnd.chance(0.2) ? ["Cataract surgery (right eye)"] : [],
        currentMedications: [],
      },
      vitals: { heightCm, weightKg, bmi: Number((weightKg / (heightCm / 100) ** 2).toFixed(1)) },
      organizationRef: organization._id,
      facilityRef: facility._id,
      homeFacilityRef: facility._id,
      status: "active",
      registeredBy: spec.family ? "family" : "clinic",
      createdBy: staff[rnd.pick(["lakshmi", "gopal", "nandhini"])]._id,
      createdAt: ctx.at(-registeredDaysAgo, "10:15"),
      updatedAt: ctx.at(-rnd.int(1, 20), "11:00"),
    });
    patients[spec.key] = { ...patient.toObject(), conditions: spec.conditions || [], pregnant: Boolean(spec.pregnant), spec };
  }

  // One archived patient (registered twice by mistake, then archived by the
  // administrator). Not in `patients`, so no other record refers to it.
  const archivedAt = ctx.at(-15, "12:20");
  const archived = await Patient.create({
    patientId: await generatePatientId(ctx.now.toJSDate()),
    qrCodeValue: `rhms-card:${randomUUID()}`,
    firstName: "Kannan",
    lastName: "R",
    firstNameTa: "கண்ணன்",
    lastNameTa: "இரா",
    dateOfBirth: new Date("1959-11-15T00:00:00Z"),
    age: ageOn("1959-11-15", ctx.today),
    gender: "male",
    phone: "9876500004",
    address: { village: "Bargur", district: "Krishnagiri", state: "Tamil Nadu", pinCode: "" },
    occupation: "Farmer",
    organizationRef: organization._id,
    facilityRef: facilities.main._id,
    homeFacilityRef: facilities.main._id,
    createdBy: staff.gopal._id,
    createdAt: ctx.at(-16, "10:40"),
    updatedAt: archivedAt,
    deletedAt: archivedAt,
    deletedBy: staff.admin._id,
  });
  await AuditLog.create({ actorId: String(staff.admin._id), actorRole: "admin", action: "patient_archived", resourceType: "patient", resourceId: archived.patientId, metadata: {}, ipAddress: "10.0.0.10", createdAt: archivedAt, updatedAt: archivedAt });

  // App logins (patients sign in with phone or patient ID).
  const logins = {};
  const passwordHash = await bcrypt.hash(patientPassword, 12);
  for (const spec of KEY_PATIENTS.filter((item) => item.login)) {
    const patient = patients[spec.key];
    logins[spec.key] = await User.create({
      ...copyName({}, patient),
      email: `${patient.patientId.toLowerCase()}@patient.rhms.local`,
      phone: spec.phone,
      role: "patient",
      passwordHash,
      patientRef: patient._id,
      isActive: true,
      mustChangePassword: false,
      organizationRef: organization._id,
      primaryFacilityRef: patient.facilityRef,
      activeFacilityRef: patient.facilityRef,
      allowedFacilities: [patient.facilityRef],
      lastLoginAt: ctx.at(-1, "19:40"),
      createdAt: ctx.at(-109, "11:00"),
      updatedAt: ctx.at(-1, "19:40"),
    });
    await NotificationPreference.create({ user: logins[spec.key]._id, patient: patient._id, preferredLanguage: "en", languageChosenAt: ctx.at(-109, "11:00") });
    await ReminderPreference.create({ patientRef: patient._id, updatedBy: logins[spec.key]._id });
  }

  // Family: Selvi looks after her mother, father and daughter; she has also asked
  // to link K. Murugan (already a clinic patient), which staff still have to approve.
  const selvi = patients.selvi;
  for (const key of ["amma", "appa", "kavya"]) {
    const member = patients[key];
    await Patient.updateOne({ _id: member._id }, { $set: { createdBy: logins.selvi._id } });
    await FamilyLink.create({
      managerUser: logins.selvi._id,
      managerPatient: selvi._id,
      memberPatient: member._id,
      relation: member.spec.family.relation,
      nickname: member.spec.family.nickname,
      status: "active",
      origin: "created",
      notifyManager: true,
      approvedAt: member.createdAt,
      createdAt: member.createdAt,
      updatedAt: member.createdAt,
    });
  }
  await FamilyLink.create({
    managerUser: logins.selvi._id,
    managerPatient: selvi._id,
    memberPatient: patients.murugan._id,
    relation: "other",
    nickname: "Murugan uncle",
    status: "pending",
    origin: "linked",
    notifyManager: true,
    createdAt: ctx.at(-2, "18:30"),
    updatedAt: ctx.at(-2, "18:30"),
  });

  return { patients, logins };
}
