/*
 * Messaging, billing and feedback: message wording, the price list, bills
 * with payments, what patients said about their visits, past messages,
 * announcements and the do-not-contact list.
 */
import { DateTime } from "luxon";
import { MESSAGE_LINKS } from "../constants/messages.js";
import { templateRows } from "../constants/message-templates.js";
import { ContactBlock } from "../models/contact-block.model.js";
import { Invoice } from "../models/invoice.model.js";
import { LabRequest } from "../models/lab-request.model.js";
import { MessageCampaign } from "../models/message-campaign.model.js";
import { MessageLog } from "../models/message-log.model.js";
import { NotificationTemplate } from "../models/notification-template.model.js";
import { Patient } from "../models/patient.model.js";
import { Prescription } from "../models/prescription.model.js";
import { ServicePrice } from "../models/service-price.model.js";
import { User } from "../models/user.model.js";
import { Visit } from "../models/visit.model.js";
import { VisitFeedback } from "../models/visit-feedback.model.js";
import { fillTemplate } from "../services/notification-template.service.js";
import { generateInvoiceNumber, generateReceiptNumber } from "../utils/id-generator.js";

/** [name, category, rupees] */
const PRICES = [
  ["General consultation", "consultation", 50],
  ["Specialist consultation", "consultation", 100],
  ["Follow-up consultation", "consultation", 30],
  ["Blood sugar (fasting)", "laboratory", 40],
  ["HbA1c", "laboratory", 250],
  ["Complete blood count", "laboratory", 120],
  ["Lipid profile", "laboratory", 200],
  ["Urine routine", "laboratory", 40],
  ["ECG", "procedure", 100],
  ["Wound dressing", "procedure", 60],
  ["Nebulisation", "procedure", 50],
  ["Injection charge", "procedure", 20],
  ["Medicines", "pharmacy", 80],
  ["Travel vaccine service", "vaccination", 150],
  ["Medical certificate", "other", 50],
];

const COMMENTS = {
  5: ["The doctor explained everything clearly. Thank you.", "Very kind staff.", "Quick and clean. Very happy.", ""],
  4: ["Good care, short wait.", "Doctor was patient with my mother.", ""],
  3: ["Had to wait almost an hour.", "Pharmacy counter was crowded."],
  2: ["Waited too long even with an appointment."],
};

export async function buildEngagement(ctx, { staff, patients, facilities }) {
  const rnd = ctx.rnd;
  const now = ctx.now.toJSDate();
  await NotificationTemplate.insertMany(templateRows());

  // ---- Patients: emergency contact names and message language ------------
  const relations = { female: ["Husband", "Son", "Brother", "Daughter"], male: ["Wife", "Son", "Brother", "Daughter"] };
  const names = { Husband: "Murugesan", Wife: "Lakshmi", Son: "Karthik", Brother: "Ravi", Daughter: "Priya" };
  for (const patient of Object.values(patients)) {
    const child = patient.age < 18;
    const relation = child ? "Father" : rnd.pick(relations[patient.gender] || ["Friend"]);
    await Patient.updateOne(
      { _id: patient._id },
      {
        $set: {
          emergencyContactRelation: relation,
          emergencyContactName: child ? patient.guardianName : `${names[relation] || "Selvam"} ${patient.lastName}`,
          preferredLanguage: patient.spec.family || rnd.chance(0.6) ? "ta" : "en",
        },
      },
      { timestamps: false },
    );
  }

  // ---- Price list --------------------------------------------------------
  await ServicePrice.insertMany(PRICES.map(([name, category, rupees]) => ({ name, category, pricePaise: rupees * 100, updatedBy: staff.admin._id })));
  const price = Object.fromEntries(PRICES.map(([name, , rupees]) => [name, rupees * 100]));

  // ---- Bills for recent visits -------------------------------------------
  const visits = await Visit.find({ visitDate: { $gte: ctx.at(-60, "00:00"), $lte: now }, visitStatus: { $in: ["completed", "follow_up_due"] } }).sort({ visitDate: 1 }).lean();
  const [prescribed, tested] = await Promise.all([Prescription.distinct("visitRef"), LabRequest.distinct("visitRef")]);
  const hasMedicines = new Set(prescribed.map(String));
  const hasTests = new Set(tested.map(String));
  const cashiers = [staff.lakshmi, staff.gopal];
  const byRef = new Map(Object.values(patients).map((patient) => [String(patient._id), patient]));
  const invoices = [];
  for (const visit of visits) {
    const patient = byRef.get(String(visit.patientRef));
    if (!patient || !rnd.chance(0.75)) continue; // the rest had free scheme care
    const lines = [[rnd.chance(0.3) ? "Specialist consultation" : "General consultation", 1]];
    if (hasTests.has(String(visit._id))) lines.push([rnd.pick(["Complete blood count", "Blood sugar (fasting)", "HbA1c", "Lipid profile"]), 1]);
    if (hasMedicines.has(String(visit._id))) lines.push(["Medicines", rnd.int(1, 3)]);
    if (rnd.chance(0.1)) lines.push([rnd.pick(["ECG", "Wound dressing", "Nebulisation"]), 1]);
    const items = lines.map(([description, quantity]) => ({ description, quantity, unitPaise: price[description], amountPaise: price[description] * quantity }));
    const subtotalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
    const senior = patient.age >= 60;
    const discountPaise = senior ? Math.round(subtotalPaise * 0.1) : 0;
    const totalPaise = subtotalPaise - discountPaise;
    const issued = DateTime.fromJSDate(visit.visitDate).plus({ minutes: 35 });
    const issuedAt = issued.toMillis() > now.getTime() ? now : issued.toJSDate();
    const cashier = rnd.pick(cashiers);
    const recent = visit.visitDate > ctx.at(-12, "00:00");
    const paidPaise = recent && rnd.chance(0.25) ? 0 : recent && rnd.chance(0.12) ? Math.floor(totalPaise / 200) * 100 : totalPaise;
    const payments = paidPaise
      ? [{ receiptNumber: await generateReceiptNumber(issuedAt), amountPaise: paidPaise, method: rnd.pick(["cash", "cash", "upi", "upi", "upi", "card"]), reference: "", receivedBy: cashier._id, receivedByName: cashier.fullName, paidAt: issuedAt }]
      : [];
    invoices.push({
      invoiceNumber: await generateInvoiceNumber(issuedAt),
      patientRef: patient._id,
      patientId: patient.patientId,
      patientName: patient.fullName,
      visitRef: visit._id,
      facilityRef: facilities.kallur._id,
      items,
      subtotalPaise,
      discountPaise,
      discountReason: senior ? "Senior citizen" : "",
      totalPaise,
      paidPaise,
      status: paidPaise >= totalPaise ? "paid" : paidPaise ? "partly_paid" : "unpaid",
      payments,
      issuedAt,
      createdBy: cashier._id,
      createdByName: cashier.fullName,
      createdAt: issuedAt,
      updatedAt: issuedAt,
    });
  }
  await Invoice.insertMany(invoices);

  // ---- Feedback ----------------------------------------------------------
  const feedback = [];
  for (const visit of visits) {
    // The newest visits stay unanswered so patients can still rate them.
    if (visit.visitDate > ctx.at(-3, "00:00") || !rnd.chance(0.45)) continue;
    const rating = rnd.pick([5, 5, 5, 4, 4, 4, 3, 2]);
    feedback.push({
      visitRef: visit._id,
      patientRef: visit.patientRef,
      doctorRef: visit.doctorRef,
      doctorName: visit.doctorName,
      visitDate: visit.visitDate,
      rating,
      topics: rating >= 4 ? [rnd.pick(["staff", "explanation", "cleanliness"])] : ["waiting_time"],
      comment: rnd.pick(COMMENTS[rating]),
      createdAt: DateTime.fromJSDate(visit.visitDate).plus({ hours: 5 }).toJSDate(),
      updatedAt: DateTime.fromJSDate(visit.visitDate).plus({ hours: 5 }).toJSDate(),
    });
  }
  await VisitFeedback.insertMany(feedback);

  // ---- Announcements -----------------------------------------------------
  const announce = (fields) => ({ createdBy: staff.admin._id, createdByName: staff.admin.fullName, channels: ["in_app", "sms"], ...fields });
  const diabetic = Object.values(patients).filter((patient) => patient.conditions.includes("diabetes"));
  const [camp] = await MessageCampaign.insertMany([
    announce({
      title: "Free diabetes check-up day",
      message: "Free sugar and eye check for diabetes patients this Saturday, 9 AM to 1 PM, at PHC Kallur.",
      titleTa: "இலவச நீரிழிவு பரிசோதனை",
      messageTa: "இந்த சனிக்கிழமை காலை 9 முதல் 1 மணி வரை கல்லூர் ஆரம்ப சுகாதார நிலையத்தில் இலவச சர்க்கரை மற்றும் கண் பரிசோதனை.",
      audience: { type: "condition", value: "Diabetes" },
      scheduledFor: ctx.at(-9, "10:00"),
      status: "sent",
      recipientCount: diabetic.length,
      startedAt: ctx.at(-9, "10:00"),
      finishedAt: ctx.at(-9, "10:02"),
      createdAt: ctx.at(-10, "15:20"),
      updatedAt: ctx.at(-9, "10:02"),
    }),
    announce({
      title: "Health camp at Pallikonda",
      message: "BP and sugar screening camp at Pallikonda panchayat hall. Bring your health card.",
      titleTa: "பள்ளிகொண்டா மருத்துவ முகாம்",
      messageTa: "பள்ளிகொண்டா ஊராட்சி மண்டபத்தில் இரத்த அழுத்தம், சர்க்கரை பரிசோதனை முகாம். உங்கள் அட்டையைக் கொண்டு வாருங்கள்.",
      audience: { type: "village", value: "Pallikonda" },
      channels: ["in_app"],
      scheduledFor: ctx.at(10, "09:00"),
      status: "scheduled",
      createdAt: ctx.at(-1, "16:10"),
      updatedAt: ctx.at(-1, "16:10"),
    }),
  ]);

  // ---- Past messages -----------------------------------------------------
  const rows = templateRows();
  const messages = [];
  const addMessage = (patient, code, language, at, variables, extra = {}) => {
    const template = rows.find((row) => row.templateCode === code && row.channel === "sms" && row.language === language);
    const values = { clinic_name: "PHC Kallur", patient_name: patient.fullName, link: "", ...variables };
    const failed = rnd.chance(0.05);
    messages.push({
      channel: "sms",
      templateCode: code,
      category: template.category,
      language,
      recipientName: patient.firstName,
      address: `+91${patient.phone}`,
      patientRef: patient._id,
      body: fillTemplate(template.body, values).trim(),
      buttonUrl: MESSAGE_LINKS[code] || "",
      variables: values,
      status: failed ? "failed" : "delivered",
      attempts: failed ? 3 : 1,
      nextAttemptAt: at,
      provider: "msg91",
      sentAt: failed ? null : at,
      deliveredAt: failed ? null : at,
      failedAt: failed ? at : null,
      error: failed ? "The phone was switched off or out of coverage" : "",
      createdAt: at,
      updatedAt: at,
      ...extra,
    });
  };
  for (const patient of diabetic) {
    addMessage(patient, "announcement", "ta", ctx.at(-9, "10:01"), { message: camp.messageTa }, { campaignRef: camp._id });
  }
  for (const visit of visits.filter((item) => item.visitDate > ctx.at(-14, "00:00") && item.visitDate < ctx.at(0, "00:00"))) {
    const patient = byRef.get(String(visit.patientRef));
    if (!patient) continue;
    const when = DateTime.fromJSDate(visit.visitDate).setZone(ctx.timezone);
    addMessage(patient, "visit_day_before", "en", when.minus({ days: 1 }).set({ hour: 18, minute: 0 }).toJSDate(), { doctor_name: visit.doctorName, date: when.toFormat("ccc, d LLL yyyy"), time: when.toFormat("h:mm a") });
  }
  await MessageLog.insertMany(messages);

  // ---- Do-not-contact list -----------------------------------------------
  // These people are fictional, but their numbers could belong to someone.
  // With a real SMS provider connected, nothing may ever be sent to them.
  const [people, users] = await Promise.all([Patient.find({}, "phone emergencyContact email").setOptions({ withDeleted: true }).lean(), User.find({}, "phone email").lean()]);
  const addresses = new Set();
  for (const person of [...people, ...users]) {
    for (const phone of [person.phone, person.emergencyContact]) if (phone) addresses.add(`+91${phone}`);
    if (person.email && !person.email.endsWith("@patient.rhms.local")) addresses.add(person.email.toLowerCase());
  }
  await ContactBlock.insertMany([...addresses].map((address) => ({ address, reason: "Not a verified contact", createdBy: staff.admin._id })));

  return { prices: PRICES.length, bills: invoices.length, feedback: feedback.length, messages: messages.length, announcements: 2, doNotContact: addresses.size };
}
