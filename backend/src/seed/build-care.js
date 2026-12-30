/*
 * Seed part 2: about fourteen weeks of clinic work and two weeks of bookings ahead —
 * appointments, queue tokens, visits, prescriptions and dispensing, lab
 * requests and results, next visits, medicine courses with dose history,
 * vaccinations, home health readings and tracking plans.
 */
import { DateTime } from "luxon";
import { UNITS } from "../constants/health.js";
import { Appointment } from "../models/appointment.model.js";
import { DispensingRecord } from "../models/dispensing-record.model.js";
import { HealthReading } from "../models/health-reading.model.js";
import { HealthTrackingPlan } from "../models/health-tracking-plan.model.js";
import { LabRequest } from "../models/lab-request.model.js";
import { LabResult } from "../models/lab-result.model.js";
import { LabSample } from "../models/lab-sample.model.js";
import { MedicationDose } from "../models/medication-dose.model.js";
import { MedicationPlan } from "../models/medication-plan.model.js";
import { NextVisit } from "../models/next-visit.model.js";
import { Prescription } from "../models/prescription.model.js";
import { QueueEntry } from "../models/queue-entry.model.js";
import { VaccinationRecord } from "../models/vaccination-record.model.js";
import { Visit } from "../models/visit.model.js";
import { buildDoseMoments } from "../services/care-plan.service.js";
import { classifyReading } from "../services/health-tracking.service.js";
import { generateAppointmentNumber, generateCertificateNumber, generateLabRequestNumber, generatePrescriptionNumber, generateSampleId, generateVisitId } from "../utils/id-generator.js";
import { ACUTE_VISITS, ANTENATAL_VISIT, CHILD_VISITS, CONDITIONS, DENTAL_VISITS, SPECIALIST_VISITS } from "./catalogue.js";
import { promisedSlots } from "./keep-sign-ups.js";
import { STAFF } from "./people.js";

/** How far back the visit history goes, in days. */
const HISTORY_DAYS = 98;

const SLOT_LABEL = { morning: "Morning", afternoon: "Afternoon", night: "Night" };
const FOOD_LABEL = { before_food: "before food", after_food: "after food", with_food: "with food", any_time: "" };
const PLAN_FORMS = new Set(["tablet", "capsule", "syrup", "injection", "drops", "ointment", "inhaler"]);
const addMinutes = (time, minutes) => DateTime.fromFormat(time, "HH:mm").plus({ minutes }).toFormat("HH:mm");

/** Every bookable start time of a doctor's day, in order. */
function slotTimes(schedule) {
  const times = [];
  for (let time = schedule.shiftStart; time < schedule.shiftEnd; time = addMinutes(time, schedule.slotDuration)) {
    const inBreak = schedule.breakPeriods.some((item) => time >= item.start && time < item.end);
    if (!inBreak) times.push(time);
  }
  return times;
}

export async function buildCare(ctx, { facilities, staff, patients, logins, medicines, batchByMedicine, labTests, vaccines }) {
  const rnd = ctx.rnd;
  const doctors = STAFF.filter((item) => item.role === "doctor").map((item) => ({ ...item, user: staff[item.key], times: slotTimes(item.schedule) }));
  const byKey = Object.fromEntries(doctors.map((item) => [item.key, item]));
  const all = Object.values(patients);
  const adults = all.filter((patient) => patient.age >= 13 && !patient.pregnant);
  // Selvi and Kannan follow a fixed story (see next visits below), so no random visits for them.
  const walkIns = adults.filter((patient) => !["selvi", "kannan"].includes(patient.spec.key));
  const children = all.filter((patient) => patient.age < 13);
  const pregnant = all.filter((patient) => patient.pregnant);
  const chronic = all.filter((patient) => patient.conditions.length);
  const worksOn = (doctor, isoDate) => doctor.schedule.workingDays.includes(DateTime.fromISO(isoDate).toFormat("cccc"));
  const nextWorkingDay = (doctor, offset, direction = 1) => {
    let day = offset;
    while (!worksOn(doctor, ctx.day(day))) day += direction;
    return day;
  };

  // ---- 1. Decide who comes when ------------------------------------------
  const bookings = []; // { offset, doctor, patient, kind, template }
  const book = (offset, doctor, patient, kind, template, extra = {}) => bookings.push({ offset, doctor, patient, kind, template, ...extra });

  // Long-term conditions: a review every four weeks, each patient with the same doctor.
  for (const [index, patient] of chronic.entries()) {
    const template = CONDITIONS[patient.conditions[0]];
    const doctor = ["selvi", "kannan"].includes(patient.spec.key) || index % 3 ? byKey.priya : byKey.senthil;
    if (patient.spec.key === "selvi") {
      for (const offset of [-91, -63, -35, -7]) book(nextWorkingDay(doctor, offset), doctor, patient, "chronic", template);
      book(1, doctor, patient, "chronic", template, { time: "10:30" }); // matches her next visit
      continue;
    }
    if (patient.spec.key === "kannan") {
      for (const offset of [-86, -58, -30]) book(nextWorkingDay(doctor, offset), doctor, patient, "chronic", template);
      continue; // his next visit (yesterday) was missed — see next visits below
    }
    let offset = nextWorkingDay(doctor, -rnd.int(HISTORY_DAYS - 14, HISTORY_DAYS));
    while (offset <= 13) {
      book(offset, doctor, patient, "chronic", template, { missed: offset < 0 && rnd.chance(0.06) });
      offset = nextWorkingDay(doctor, offset + 28);
    }
  }
  // Antenatal visits every two weeks with the women's health doctors.
  for (const [index, patient] of pregnant.entries()) {
    const doctor = index % 2 ? byKey.shanthi : byKey.meenakshi;
    for (let offset = -rnd.int(HISTORY_DAYS - 13, HISTORY_DAYS); offset <= 13; offset += 14) {
      book(nextWorkingDay(doctor, offset), doctor, patient, "anc", ANTENATAL_VISIT);
    }
  }
  // Day-to-day illness, children, specialists and dental care: busier in the last two weeks.
  const women = walkIns.filter((patient) => patient.gender === "female");
  const everyone = [...walkIns, ...children];
  const cases = (offset, busy, quiet, ahead) => (offset > 0 ? rnd.int(...ahead) : offset >= -12 ? rnd.int(...busy) : rnd.int(...quiet));
  const walkInTo = (offset, doctor, people, kind, visits, count) => {
    if (!worksOn(doctor, ctx.day(offset))) return;
    for (let i = 0; i < count; i += 1) book(offset, doctor, rnd.pick(people), kind, rnd.pick(visits));
  };
  for (let offset = -HISTORY_DAYS; offset <= 13; offset += 1) {
    if (DateTime.fromISO(ctx.day(offset)).weekday === 7) continue; // closed on Sundays
    walkInTo(offset, byKey.priya, walkIns, "acute", ACUTE_VISITS, cases(offset, [2, 4], [0, 1], [1, 2]));
    walkInTo(offset, byKey.senthil, walkIns, "acute", ACUTE_VISITS, cases(offset, [1, 2], [0, 1], [0, 1]));
    walkInTo(offset, byKey.kavitha, walkIns, "acute", ACUTE_VISITS, cases(offset, [1, 2], [0, 1], [0, 1]));
    for (const key of ["karthik", "revathi"]) walkInTo(offset, byKey[key], children, "child", CHILD_VISITS, cases(offset, [2, 3], [0, 1], [0, 1]));
    for (const key of ["meenakshi", "shanthi"]) walkInTo(offset, byKey[key], women, "acute", ACUTE_VISITS, cases(offset, [0, 1], [0, 1], [0, 0]));
    for (const doctor of doctors) {
      const visits = SPECIALIST_VISITS[doctor.schedule.department];
      if (visits) walkInTo(offset, doctor, everyone, "specialist", visits, cases(offset, [1, 3], [0, 2], [0, 2]));
    }
    walkInTo(offset, byKey.arun, everyone, "dental", DENTAL_VISITS, cases(offset, [1, 2], [0, 1], [0, 1]));
  }
  // Day by day; bookings with a fixed time go first so their slot is free.
  bookings.sort((a, b) => a.offset - b.offset || Number(Boolean(b.time)) - Number(Boolean(a.time)));

  // ---- 2. Appointments, queue tokens and visits --------------------------
  const taken = new Set(); // doctor|date|time
  const promised = await promisedSlots();
  const busyPatient = new Set(); // patient|date
  const nowTime = ctx.now.toFormat("HH:mm");
  const tokenCounters = new Map(); // date|prefix -> n
  const lastVisit = new Map(); // patientId -> { visit, appointment, booking, prescriptionItems }
  const created = { appointments: 0, visits: 0, prescriptions: 0, labRequests: 0, queue: 0 };

  for (const booking of bookings) {
    const isoDate = ctx.day(booking.offset);
    const patientDayKey = `${booking.patient._id}|${isoDate}`;
    if (busyPatient.has(patientDayKey)) continue;
    const isFree = (item) => !taken.has(`${booking.doctor.key}|${isoDate}|${item}`) && !promised.has(`${booking.doctor.user._id}|${isoDate}|${item}`);
    const time = booking.time && isFree(booking.time) ? booking.time : booking.doctor.times.find(isFree);
    if (!time) continue;
    taken.add(`${booking.doctor.key}|${isoDate}|${time}`);
    busyPatient.add(patientDayKey);

    const isPast = booking.offset < 0;
    const isToday = booking.offset === 0;
    let status;
    if (isPast) status = booking.missed ? "missed" : booking.kind === "acute" && rnd.chance(0.06) ? "cancelled" : booking.kind !== "chronic" && rnd.chance(0.05) ? "missed" : "completed";
    else if (isToday) status = addMinutes(time, 25) <= nowTime ? "completed" : time <= nowTime ? "in_consultation" : addMinutes(time, -60) <= nowTime ? "waiting" : rnd.chance(0.6) ? "confirmed" : "scheduled";
    else status = rnd.chance(0.4) ? "confirmed" : "scheduled";

    const doctor = booking.doctor;
    const startAt = ctx.at(booking.offset, time);
    const priority = booking.patient.pregnant ? "pregnant" : booking.patient.age >= 60 ? "senior_citizen" : booking.patient.age < 13 ? "child" : "normal";
    const bookedDaysBefore = booking.kind === "chronic" || booking.kind === "anc" ? rnd.int(7, 28) : rnd.int(0, 2);
    const appointment = await Appointment.create({
      appointmentNumber: await generateAppointmentNumber(ctx.at(Math.min(booking.offset - bookedDaysBefore, 0), "11:20")),
      patientRef: booking.patient._id,
      patientId: booking.patient.patientId,
      organizationRef: booking.patient.organizationRef,
      facilityRef: facilities.main._id,
      doctorRef: doctor.user._id,
      doctorName: doctor.user.fullName,
      department: doctor.schedule.department,
      appointmentDate: new Date(`${isoDate}T00:00:00.000Z`),
      startTime: time,
      endTime: addMinutes(time, doctor.schedule.slotDuration),
      appointmentType: booking.kind === "chronic" || booking.kind === "anc" ? "follow_up" : "consultation",
      bookingSource: booking.kind === "chronic" || booking.kind === "anc" ? "follow_up" : rnd.pick(["reception", "reception", "walk_in", "online"]),
      reason: booking.template.complaint || rnd.pick(booking.template.complaints),
      priority,
      status,
      checkedInAt: ["completed", "in_consultation", "waiting"].includes(status) ? new Date(startAt.getTime() - 20 * 60000) : null,
      consultationStartedAt: ["completed", "in_consultation"].includes(status) ? startAt : null,
      consultationCompletedAt: status === "completed" ? new Date(startAt.getTime() + 12 * 60000) : null,
      cancelledAt: status === "cancelled" ? ctx.at(booking.offset - 1, "17:00") : null,
      cancellationReason: status === "cancelled" ? rnd.pick(["Feeling better", "Travelling out of town", "Could not get leave from work"]) : "",
      missedAt: status === "missed" ? ctx.at(booking.offset, "18:30") : null,
      slotKey: ["cancelled", "missed"].includes(status) ? undefined : `${doctor.user._id}|${isoDate}|${time}`,
      createdBy: staff[rnd.pick(["lakshmi", "gopal", "nandhini"])]._id,
      createdAt: ctx.at(booking.offset - bookedDaysBefore, "11:20"),
      updatedAt: status === "completed" ? new Date(startAt.getTime() + 12 * 60000) : ctx.at(Math.min(booking.offset, 0), "08:00"),
    });
    created.appointments += 1;

    // Queue tokens for today and the last week.
    if (["completed", "in_consultation", "waiting"].includes(status) && booking.offset >= -7) {
      const prefix = priority === "emergency" ? "E" : /dental/i.test(doctor.schedule.department) ? "D" : "G";
      const counterKey = `${isoDate}|${prefix}`;
      const tokenNumber = (tokenCounters.get(counterKey) || 0) + 1;
      tokenCounters.set(counterKey, tokenNumber);
      const queueDate = ctx.localMidnight(booking.offset);
      const entry = await QueueEntry.create({
        tokenNumber,
        displayToken: `${prefix}${String(tokenNumber).padStart(3, "0")}`,
        appointmentRef: appointment._id,
        patientRef: booking.patient._id,
        patientId: booking.patient.patientId,
        patientName: booking.patient.fullName,
        doctorRef: doctor.user._id,
        doctorName: doctor.user.fullName,
        department: doctor.schedule.department,
        queueDate,
        queueType: appointment.bookingSource === "walk_in" ? "walk_in" : appointment.appointmentType === "follow_up" ? "follow_up" : "appointment",
        priority,
        status: status === "waiting" ? "waiting" : status === "in_consultation" ? "in_consultation" : "completed",
        checkedInAt: appointment.checkedInAt,
        calledAt: status === "waiting" ? null : startAt,
        consultationStartedAt: appointment.consultationStartedAt,
        completedAt: appointment.consultationCompletedAt,
        estimatedWaitMinutes: status === "waiting" ? 12 * tokenNumber : 0,
        position: tokenNumber,
        createdBy: staff.lakshmi._id,
        createdAt: appointment.checkedInAt,
        updatedAt: appointment.checkedInAt,
      });
      await Appointment.updateOne({ _id: appointment._id }, { $set: { queueEntryRef: entry._id, tokenRef: entry._id } });
      created.queue += 1;
    }

    if (status !== "completed") continue;

    // ---- the consultation itself
    const template = booking.template;
    const patient = booking.patient;
    const highBp = patient.conditions.includes("hypertension") && rnd.chance(0.35);
    const systolic = patient.age < 13 ? null : highBp ? rnd.int(142, 162) : rnd.int(112, 136);
    const vitals = {
      heightCm: patient.vitals?.heightCm,
      weightKg: Number(((patient.vitals?.weightKg || 50) + rnd.around(0, 1.2, 1)).toFixed(1)),
      pulse: rnd.int(68, 96),
      temperatureC: /fever/i.test(template.diagnosis + (template.complaint || "")) ? rnd.around(38.4, 0.5, 1) : rnd.around(36.8, 0.3, 1),
      bloodPressure: systolic ? `${systolic}/${highBp ? rnd.int(90, 100) : rnd.int(72, 86)}` : "",
      respiratoryRate: rnd.int(14, 20),
      spo2: rnd.int(96, 99),
      bloodGlucose: patient.conditions.includes("diabetes") ? rnd.int(128, 210) : null,
    };
    vitals.bmi = vitals.heightCm ? Number((vitals.weightKg / (vitals.heightCm / 100) ** 2).toFixed(1)) : null;

    const medicineKeys = [...(template.medicines || [])];
    if (patient.conditions.length > 1) medicineKeys.push(...CONDITIONS[patient.conditions[1]].medicines.slice(0, 1));
    if (patient.conditions.includes("hypertension") && patient.conditions.includes("diabetes")) medicineKeys.push("atorvastatin10");
    const items = [...new Set(medicineKeys)].map((key) => {
      const medicine = medicines[key];
      const days = medicine.rx.days;
      const perDay = medicine.rx.slots.length;
      const countable = ["tablet", "capsule"].includes(medicine.dosageForm);
      return {
        medicineRef: medicine._id,
        name: medicine.genericName,
        strength: medicine.strength,
        form: medicine.dosageForm,
        dose: medicine.rx.dose,
        frequency: medicine.rx.slots.map((slot) => SLOT_LABEL[slot]).join(" – "),
        route: medicine.dosageForm === "inhaler" ? "Inhalation" : ["cream", "suspension"].includes(medicine.dosageForm) && key !== "ors" ? "Topical" : "Oral",
        duration: `${days} day${days > 1 ? "s" : ""}`,
        instructions: FOOD_LABEL[medicine.rx.food] ? `Take ${FOOD_LABEL[medicine.rx.food]}` : "",
        quantity: countable ? perDay * days : 1,
        key,
      };
    });

    const followUpDays = booking.kind === "chronic" ? 28 : booking.kind === "anc" ? 14 : 0;
    const labCodes = (template.labs || []).filter(() => booking.kind !== "acute" || rnd.chance(0.5)).slice(0, 2);
    const visitAt = new Date(startAt.getTime() + 2 * 60000);
    const visit = await Visit.create({
      visitId: await generateVisitId(startAt),
      patientId: patient.patientId,
      patientRef: patient._id,
      organizationRef: patient.organizationRef,
      facilityRef: facilities.main._id,
      doctorRef: doctor.user._id,
      doctorName: doctor.user.fullName,
      symptoms: [(template.complaint || appointment.reason).split(/ for | since |,/)[0]],
      complaint: appointment.reason,
      symptomDuration: booking.kind === "acute" ? rnd.pick(["2 days", "3 days", "1 week"]) : "",
      provisionalDiagnosis: template.diagnosis,
      diagnosis: template.diagnosis,
      vitals,
      advice: template.advice,
      prescription: items.map(({ key, medicineRef, ...item }) => item),
      labRequests: labCodes.map((code) => ({ testName: labTests[code].testName, priority: "routine", clinicalNotes: "", requestedDate: visitAt, status: "requested" })),
      notes: "",
      followUpDate: followUpDays ? ctx.at(booking.offset + followUpDays, "10:00") : null,
      visitDate: visitAt,
      visitStatus: "completed",
      createdBy: doctor.user._id,
      appointmentRef: appointment._id,
      queueEntryRef: appointment.queueEntryRef || null,
      createdAt: visitAt,
      updatedAt: new Date(visitAt.getTime() + 10 * 60000),
    });
    created.visits += 1;

    // Prescription and what the pharmacy handed over.
    if (items.length) {
      const issuedAt = new Date(visitAt.getTime() + 10 * 60000);
      const dispensedToday = !isToday || rnd.chance(0.5);
      const pharmacist = rnd.chance(0.6) ? staff.kannan : staff.deepa;
      const partly = dispensedToday && rnd.chance(0.06);
      const prescription = await Prescription.create({
        prescriptionNumber: await generatePrescriptionNumber(startAt),
        patientId: patient.patientId,
        patientRef: patient._id,
        visitRef: visit._id,
        doctorRef: doctor.user._id,
        doctorName: doctor.user.fullName,
        items: items.map(({ key, ...item }, index) => ({
          ...item,
          dispensedQuantity: dispensedToday ? (partly && index === 0 ? Math.floor(item.quantity / 2) : item.quantity) : 0,
          status: dispensedToday ? (partly && index === 0 ? "partially_dispensed" : "dispensed") : "pending",
        })),
        status: !dispensedToday ? "pending_pharmacy" : partly ? "partially_dispensed" : "fully_dispensed",
        issuedAt,
        dispensedAt: dispensedToday ? new Date(issuedAt.getTime() + 25 * 60000) : null,
        dispensedBy: dispensedToday ? pharmacist._id : null,
        partialDispensingReason: partly ? "Short supply; balance to be collected next week" : "",
        createdAt: issuedAt,
        updatedAt: issuedAt,
      });
      created.prescriptions += 1;
      if (dispensedToday) {
        await DispensingRecord.create({
          prescriptionRef: prescription._id,
          patientId: patient.patientId,
          patientRef: patient._id,
          visitRef: visit._id,
          pharmacistRef: pharmacist._id,
          items: prescription.items.map((item) => ({
            prescribedMedicineName: `${item.name} ${item.strength}`.trim(),
            prescribedQuantity: item.quantity,
            dispensedQuantity: item.dispensedQuantity,
            medicineRef: item.medicineRef,
            batchRef: batchByMedicine.get(String(item.medicineRef))?._id,
          })),
          dispensedAt: prescription.dispensedAt,
          notes: "Explained timing and food instructions.",
          acknowledgement: true,
        });
      }
    }

    // Laboratory work ordered at this visit.
    for (const code of labCodes) {
      const test = labTests[code];
      const requestedAt = new Date(visitAt.getTime() + 8 * 60000);
      const finished = !isToday;
      const labStatus = isToday ? rnd.pick(["sample_pending", "sample_collected", "processing"]) : booking.offset > -3 ? "verified" : "doctor_reviewed";
      const request = await LabRequest.create({
        requestNumber: await generateLabRequestNumber(startAt),
        patientId: patient.patientId,
        patientRef: patient._id,
        visitRef: visit._id,
        doctorRef: doctor.user._id,
        doctorName: doctor.user.fullName,
        tests: [{ testName: test.testName, testRef: test._id, priority: "routine", requestedDate: requestedAt, status: labStatus }],
        priority: "routine",
        clinicalNotes: template.diagnosis,
        requestedAt,
        status: labStatus,
        acknowledgedBy: staff.meena._id,
        sampleCollectedAt: labStatus === "sample_pending" ? null : new Date(requestedAt.getTime() + 15 * 60000),
        completedAt: finished ? new Date(requestedAt.getTime() + test.estimatedCompletionTime * 3600000) : null,
        verifiedAt: finished ? new Date(requestedAt.getTime() + (test.estimatedCompletionTime + 1) * 3600000) : null,
        doctorReviewedAt: labStatus === "doctor_reviewed" ? ctx.at(booking.offset + 1, "12:00") : null,
        createdAt: requestedAt,
        updatedAt: requestedAt,
      });
      created.labRequests += 1;
      if (labStatus !== "sample_pending") {
        await LabSample.create({
          labRequestRef: request._id,
          sampleId: await generateSampleId(startAt),
          specimenType: test.specimenType,
          collectionDate: request.sampleCollectedAt,
          collectedBy: staff.meena._id,
          collectionLocation: "Laboratory, PHC Kalguddapatti",
          status: finished ? "completed" : "processing",
        });
      }
      if (!finished) continue;
      const parameters = test.resultParameters.map(([name, unit, referenceRange, low, high]) => {
        if (low === null) {
          const abnormal = rnd.chance(0.1);
          return { name, unit, referenceRange, value: abnormal ? (/Malaria/.test(name) ? "Negative" : "Trace") : referenceRange === "Negative" ? "Negative" : "Nil", flag: abnormal && !/Malaria/.test(name) ? "high" : "normal" };
        }
        const conditionPushesUp = (code === "FBS" || code === "PPBS" || code === "HBA1C") && patient.conditions.includes("diabetes");
        const value = conditionPushesUp ? rnd.around(high * 0.82, high * 0.12, high > 20 ? 0 : 1) : rnd.around((low + high) / 2, (high - low) / 3, high > 20 ? 0 : 1);
        const [lo, hi] = referenceRange.includes("–") ? referenceRange.split("–").map((part) => Number(part.trim())) : referenceRange.startsWith("Below") ? [-Infinity, Number(referenceRange.split(" ")[1])] : [Number(referenceRange.split(" ")[1]), Infinity];
        const flag = value > hi ? (code === "FBS" && value > 250 ? "critical" : "high") : value < lo ? "low" : "normal";
        return { name, unit, referenceRange, value: String(value), flag };
      });
      const abnormal = parameters.filter((item) => ["high", "low", "critical"].includes(item.flag));
      await LabResult.create({
        labRequestRef: request._id,
        patientId: patient.patientId,
        patientRef: patient._id,
        visitRef: visit._id,
        testName: test.testName,
        testRef: test._id,
        parameters,
        interpretation: abnormal.length ? `${abnormal.map((item) => item.name).join(", ")} outside the reference range.` : "Within normal limits.",
        technicianNotes: "",
        abnormalFlags: abnormal.map((item) => item.name),
        criticalFlag: abnormal.some((item) => item.flag === "critical"),
        criticalReason: abnormal.some((item) => item.flag === "critical") ? "Very high fasting sugar" : "",
        enteredBy: staff.meena._id,
        verifiedBy: staff.meena._id,
        verifiedAt: request.verifiedAt,
        doctorReviewedBy: request.doctorReviewedAt ? doctor.user._id : null,
        doctorReviewedAt: request.doctorReviewedAt,
        reviewNote: request.doctorReviewedAt ? (abnormal.length ? "Discussed with the patient; treatment adjusted." : "Normal. No change.") : "",
        createdAt: request.completedAt,
        updatedAt: request.verifiedAt,
      });
    }

    lastVisit.set(String(patient._id), { visit, appointment, booking, items });
  }

  // ---- 3. Next visits (the doctor's "come back on…") ---------------------
  let nextVisits = 0;
  const futureByPatient = new Map();
  const upcoming = await Appointment.find({ appointmentDate: { $gt: new Date(`${ctx.today}T00:00:00.000Z`) }, status: { $in: ["scheduled", "confirmed"] }, appointmentType: "follow_up" }).lean();
  for (const item of upcoming) if (!futureByPatient.has(String(item.patientRef))) futureByPatient.set(String(item.patientRef), item);

  for (const [patientRef, last] of lastVisit) {
    const followUpDays = last.booking.kind === "chronic" ? 28 : last.booking.kind === "anc" ? 14 : 0;
    if (!followUpDays) continue;
    const patient = last.booking.patient;
    if (["selvi", "kannan"].includes(patient.spec.key)) continue; // set below
    const future = futureByPatient.get(patientRef);
    const scheduledAt = future ? ctx.at(Math.round(DateTime.fromISO(future.appointmentDate.toISOString().slice(0, 10)).diff(DateTime.fromISO(ctx.today), "days").days), future.startTime) : ctx.at(last.booking.offset + followUpDays, "10:00");
    const isPast = scheduledAt < ctx.now.toJSDate();
    await NextVisit.create({
      patientRef: patient._id,
      patientId: patient.patientId,
      facilityRef: facilities.main._id,
      doctorRef: last.booking.doctor.user._id,
      doctorName: last.booking.doctor.user.fullName,
      scheduledAt,
      reason: last.booking.kind === "anc" ? "Antenatal check-up" : `${CONDITIONS[patient.conditions[0]]?.label || "Condition"} review`,
      notes: last.booking.kind === "chronic" && patient.conditions.includes("diabetes") ? "Come fasting. Bring your sugar readings." : "",
      status: isPast ? "missed" : "scheduled",
      missedAt: isPast ? new Date(scheduledAt.getTime() + 8 * 3600000) : null,
      createdBy: last.booking.doctor.user._id,
      createdAt: last.visit.visitDate,
      updatedAt: last.visit.visitDate,
    });
    nextVisits += 1;
  }
  // Earlier next visits that were kept (history), one per chronic patient seen twice.
  const keptVisits = await Visit.aggregate([{ $match: { visitStatus: "completed" } }, { $sort: { visitDate: 1 } }, { $group: { _id: "$patientRef", visits: { $push: { at: "$visitDate", doctor: "$doctorRef", doctorName: "$doctorName" } } } }, { $match: { "visits.1": { $exists: true } } }]);
  for (const row of keptVisits) {
    const patient = all.find((item) => String(item._id) === String(row._id));
    if (!patient?.conditions.length && !patient?.pregnant) continue;
    const second = row.visits[1];
    await NextVisit.create({
      patientRef: patient._id,
      patientId: patient.patientId,
      facilityRef: facilities.main._id,
      doctorRef: second.doctor,
      doctorName: second.doctorName,
      scheduledAt: second.at,
      reason: patient.pregnant ? "Antenatal check-up" : `${CONDITIONS[patient.conditions[0]].label} review`,
      status: "completed",
      completedAt: second.at,
      createdBy: second.doctor,
      createdAt: row.visits[0].at,
      updatedAt: second.at,
    });
    nextVisits += 1;
  }
  // Selvi: sugar review tomorrow at 10:30. Kannan: a review yesterday that he did not attend
  // (the reminder engine marks it missed and alerts the doctor on its next run).
  const priya = byKey.priya.user;
  await NextVisit.create({ patientRef: patients.selvi._id, patientId: patients.selvi.patientId, facilityRef: facilities.main._id, doctorRef: priya._id, doctorName: priya.fullName, scheduledAt: ctx.at(1, "10:30"), reason: "Sugar and BP review", notes: "Come fasting. Bring your sugar readings.", createdBy: priya._id, createdAt: ctx.at(-7, "10:00"), updatedAt: ctx.at(-7, "10:00") });
  await NextVisit.create({ patientRef: patients.kannan._id, patientId: patients.kannan.patientId, facilityRef: facilities.main._id, doctorRef: priya._id, doctorName: priya.fullName, scheduledAt: ctx.at(-1, "11:00"), reason: "BP review", createdBy: priya._id, createdAt: ctx.at(-30, "10:00"), updatedAt: ctx.at(-30, "10:00") });
  nextVisits += 2;

  // ---- 4. Medicine courses with dose history (patients using the app) -----
  const careTargets = ["selvi", "amma", "appa", "murugan", "kannan"].map((key) => patients[key]);
  for (const extra of chronic.filter((item) => !careTargets.includes(item)).slice(0, 10)) careTargets.push(extra);
  let plans = 0;
  for (const patient of careTargets) {
    const last = lastVisit.get(String(patient._id));
    const doctor = last?.booking.doctor.user || priya;
    // Long-term medicines: a course that has been running for at least three weeks.
    const startOffset = last ? Math.min(last.booking.offset, -21) : -21;
    let keys = [...new Set(patient.conditions.flatMap((condition) => CONDITIONS[condition].medicines.slice(0, 1)))];
    if (patient.spec.key === "appa") keys = ["metformin500", "glimepiride1"];
    for (const key of keys) {
      const medicine = medicines[key];
      // Selvi's Metformin runs out tomorrow, so her refill reminder is due.
      const endOffset = patient.spec.key === "selvi" && key === "metformin500" ? 1 : startOffset + 45;
      const plan = await MedicationPlan.create({
        patientRef: patient._id,
        patientId: patient.patientId,
        facilityRef: facilities.main._id,
        doctorRef: doctor._id,
        doctorName: doctor.fullName,
        visitRef: last && last.booking.offset === startOffset ? last.visit._id : null,
        name: medicine.genericName,
        strength: medicine.strength,
        form: PLAN_FORMS.has(medicine.dosageForm) ? medicine.dosageForm : "other",
        dose: medicine.rx.dose,
        slots: medicine.rx.slots,
        foodTiming: medicine.rx.food,
        instructions: key === "amlodipine5" ? "For BP. Do not stop without asking the doctor." : key === "metformin500" ? "Take with a full glass of water." : "",
        startDate: ctx.day(startOffset),
        endDate: ctx.day(endOffset),
        status: endOffset < 0 ? "completed" : "active",
        createdBy: doctor._id,
        createdAt: ctx.at(startOffset, "10:30"),
        updatedAt: ctx.at(startOffset, "10:30"),
      });
      plans += 1;
      const doses = buildDoseMoments(plan, { fromMoment: DateTime.fromISO(plan.startDate, { zone: ctx.timezone }).minus({ minutes: 1 }) }).map((dose) => {
        const past = dose.scheduledFor < new Date(ctx.now.toMillis() - 3 * 3600000);
        const missed = past && rnd.chance(0.1);
        return {
          ...dose,
          medicationRef: plan._id,
          patientRef: patient._id,
          ...(past ? { status: missed ? "missed" : "taken", takenAt: missed ? null : new Date(dose.scheduledFor.getTime() + rnd.int(2, 40) * 60000), remindedAt: dose.scheduledFor } : {}),
        };
      });
      await MedicationDose.insertMany(doses, { ordered: false }).catch(() => {});
    }
  }

  // ---- 5. Vaccinations ---------------------------------------------------
  let vaccinations = 0;
  const give = async (patient, code, doseNumber, offset, nextDoseOffset = null) => {
    const vaccine = vaccines[code];
    await VaccinationRecord.create({
      patientId: patient.patientId,
      patientRef: patient._id,
      vaccineRef: vaccine._id,
      batchRef: vaccine.batch._id,
      doseNumber,
      administeredDate: ctx.at(offset, "10:30"),
      route: vaccine.route,
      site: vaccine.route === "Oral" ? "Mouth" : code === "BCG" ? "Left upper arm" : "Left thigh",
      administeredBy: staff[rnd.pick(["amutha", "geetha", "saraswathi"])]._id,
      facility: facilities.main.name,
      adverseEventObserved: false,
      nextDoseDate: nextDoseOffset === null ? null : ctx.at(nextDoseOffset, "10:00"),
      certificateNumber: await generateCertificateNumber(ctx.at(offset, "10:30")),
      village: patient.address?.village || "",
      createdAt: ctx.at(offset, "10:30"),
      updatedAt: ctx.at(offset, "10:30"),
    });
    vaccinations += 1;
  };
  for (const child of children) {
    const ageDays = DateTime.fromISO(ctx.today).diff(DateTime.fromJSDate(child.dateOfBirth), "days").days;
    const birth = -Math.round(ageDays);
    if (ageDays < 400) {
      await give(child, "BCG", 1, birth + 1);
      await give(child, "HEPB", 1, birth + 1);
      await give(child, "OPV", 1, birth + 1);
      for (const [dose, week] of [[1, 6], [2, 10], [3, 14]]) {
        const offset = birth + week * 7;
        if (offset >= 0) break;
        await give(child, "PENTA", dose, offset, dose < 3 ? offset + 28 : null);
        await give(child, "OPV", dose + 1, offset);
        await give(child, "ROTA", dose, offset);
      }
      if (birth + 270 < 0) await give(child, "MR", 1, birth + 270, birth + 480);
    } else {
      await give(child, "MR", 1, birth + 270, birth + 480);
      if (birth + 480 < 0) await give(child, "MR", 2, birth + 480);
    }
  }
  for (const woman of pregnant) {
    await give(woman, "TD", 1, -rnd.int(50, 70), -rnd.int(20, 40));
    if (rnd.chance(0.7)) await give(woman, "TD", 2, -rnd.int(15, 25));
  }

  // ---- 6. Home readings and the doctors' tracking plans ------------------
  const readings = [];
  const reading = (patient, enteredBy, metric, numbers, offset, time, extra = {}) => {
    const takenAt = ctx.at(offset, time);
    if (takenAt > ctx.now.toJSDate()) return;
    const doc = {
      patientRef: patient._id,
      patientId: patient.patientId,
      metric,
      systolic: metric === "bp" ? numbers[0] : null,
      diastolic: metric === "bp" ? numbers[1] : null,
      value: metric === "bp" ? null : numbers,
      context: null,
      unit: UNITS[metric],
      takenAt,
      note: "",
      enteredBy: enteredBy._id,
      enteredByName: enteredBy.fullName,
      source: enteredBy.role === "patient" ? (String(enteredBy.patientRef) === String(patient._id) ? "patient" : "family") : "staff",
      createdAt: takenAt,
      updatedAt: takenAt,
      ...extra,
    };
    doc.status = classifyReading(doc);
    readings.push(doc);
  };
  const selviLogin = logins.selvi;
  for (let offset = -83; offset <= 0; offset += 1) {
    // Selvi: BP morning and night, fasting sugar daily, after-lunch sugar every other day.
    const spike = [-71, -52, -33, -12, -4].includes(offset);
    reading(patients.selvi, selviLogin, "bp", [spike ? rnd.int(142, 150) : rnd.int(122, 136), spike ? rnd.int(90, 94) : rnd.int(76, 86)], offset, "08:05");
    reading(patients.selvi, selviLogin, "bp", [rnd.int(124, 138), rnd.int(78, 88)], offset, "20:10");
    reading(patients.selvi, selviLogin, "sugar", Math.round(rnd.around(offset > -10 ? 108 : offset > -40 ? 120 : 134, 10)), offset, "07:35", { context: "fasting" });
    if (offset % 2 === 0) reading(patients.selvi, selviLogin, "sugar", offset === -8 ? 214 : Math.round(rnd.around(168, 18)), offset, "14:30", { context: "after_meal", note: offset === -8 ? "Festival lunch" : "" });
    if (offset % 7 === 0) reading(patients.selvi, selviLogin, "weight", Number((65.2 + offset * 0.04).toFixed(1)), offset, "07:40");
    if (offset >= -28) {
      reading(patients.amma, selviLogin, "bp", [rnd.int(136, 152), rnd.int(84, 94)], offset, "08:30");
      reading(patients.appa, selviLogin, "sugar", Math.round(rnd.around(132, 14)), offset, "07:30", { context: "fasting" });
    }
    if (offset % 7 === 0) {
      reading(patients.divya, logins.divya, "weight", Number((54.5 + (offset + 84) * 0.06).toFixed(1)), offset, "07:15");
      reading(patients.divya, logins.divya, "bp", [rnd.int(104, 118), rnd.int(66, 76)], offset, "07:20");
    }
  }
  reading(patients.selvi, selviLogin, "temperature", 98.4, -3, "09:00");
  reading(patients.selvi, selviLogin, "pulse", 78, -1, "08:06");
  reading(patients.kavya, selviLogin, "temperature", 100.6, -9, "21:00", { note: "Mild fever, gave syrup" });
  // Readings the nurses took at the clinic, for people with a long-term condition or expecting a baby.
  const nurses = Object.values(staff).filter((user) => user.role === "nurse");
  const seen = await Visit.find({ patientRef: { $in: [...chronic, ...pregnant].map((item) => item._id) }, visitStatus: "completed" }, "patientRef vitals visitDate").lean();
  for (const visit of seen) {
    const patient = all.find((item) => String(item._id) === String(visit.patientRef));
    const nurse = rnd.pick(nurses);
    const at = DateTime.fromJSDate(visit.visitDate).setZone(ctx.timezone);
    const offset = Math.round(at.startOf("day").diff(DateTime.fromISO(ctx.today, { zone: ctx.timezone }), "days").days);
    const time = at.minus({ minutes: 6 }).toFormat("HH:mm");
    if (visit.vitals.bloodPressure) reading(patient, nurse, "bp", visit.vitals.bloodPressure.split("/").map(Number), offset, time);
    if (visit.vitals.bloodGlucose) reading(patient, nurse, "sugar", visit.vitals.bloodGlucose, offset, time, { context: "random" });
    reading(patient, nurse, "weight", visit.vitals.weightKg, offset, time);
  }
  await HealthReading.insertMany(readings);

  const plansFor = [
    { patient: patients.selvi, items: [{ metric: "bp", frequency: "daily", times: ["08:00", "20:00"] }, { metric: "sugar", frequency: "daily", times: ["07:30"], context: "fasting" }, { metric: "weight", frequency: "weekly", weekday: 7, times: ["07:30"] }], note: "Check BP before your morning tablet. Sit and rest 5 minutes first." },
    { patient: patients.amma, items: [{ metric: "bp", frequency: "daily", times: ["08:30"] }], note: "Morning BP after resting for 5 minutes." },
    { patient: patients.appa, items: [{ metric: "sugar", frequency: "daily", times: ["07:30"], context: "fasting" }], note: "Fasting sugar before breakfast." },
    { patient: patients.divya, items: [{ metric: "weight", frequency: "weekly", weekday: 7, times: ["07:15"] }, { metric: "bp", frequency: "weekly", weekday: 7, times: ["07:20"] }], note: "Weekly weight and BP during pregnancy." },
  ];
  for (const { patient, items, note } of plansFor) {
    await HealthTrackingPlan.create({
      patientRef: patient._id,
      patientId: patient.patientId,
      items: items.map((item) => ({ weekday: null, context: null, ...item })),
      note,
      status: "active",
      version: 1,
      setBy: patient.pregnant ? byKey.meenakshi.user._id : priya._id,
      setByName: patient.pregnant ? byKey.meenakshi.user.fullName : priya.fullName,
      createdAt: ctx.at(-84, "10:30"),
      updatedAt: ctx.at(-84, "10:30"),
    });
  }

  return { ...created, nextVisits, medicationPlans: plans, vaccinations, healthReadings: readings.length, lastVisit };
}
