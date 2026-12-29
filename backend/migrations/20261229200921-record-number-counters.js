/*
 * New collection `counters`: the last number given out per sequence and year,
 * e.g. { _id: "RPHC-PAT-2026", value: 184 }. Record numbers used to come from
 * the clock and could clash. Each counter starts at the highest number already
 * in use, so new numbers never repeat an existing one.
 */
const SEQUENCES = [
  ["patients", "patientId", "RPHC-PAT"],
  ["visits", "visitId", "VIS"],
  ["prescriptions", "prescriptionNumber", "RX"],
  ["labrequests", "requestNumber", "LAB"],
  ["labsamples", "sampleId", "SMP"],
  ["vaccinationrecords", "certificateNumber", "VAC"],
  ["medicines", "medicineCode", "MED"],
  ["suppliers", "supplierCode", "SUP"],
  ["vaccines", "vaccineCode", "VAX"],
  ["notifications", "notificationNumber", "NTF"],
  ["households", "householdId", "HH"],
  ["followuptasks", "taskNumber", "FUP"],
  ["shifthandovers", "handoverNumber", "HND"],
  ["alerts", "alertNumber", "ALT"],
  ["outreachcamps", "campNumber", "CMP"],
  ["referrals", "referralNumber", "REF"],
  ["documentverifications", "verificationCode", "DOC"],
];

export const up = async (db) => {
  const exists = await db.listCollections({ name: "counters" }, { nameOnly: true }).hasNext();
  if (!exists) await db.createCollection("counters");

  for (const [collection, field, prefix] of SEQUENCES) {
    // PREFIX-2026-000184 or PREFIX-20261229-000184
    const pattern = new RegExp(`^${prefix}-(\\d{4})(?:\\d{4})?-(\\d+)$`);
    const highest = new Map(); // year -> number
    for await (const row of db.collection(collection).find({ [field]: pattern }, { projection: { [field]: 1 } })) {
      const [, year, number] = row[field].match(pattern);
      highest.set(year, Math.max(highest.get(year) || 0, Number(number)));
    }
    const now = new Date();
    for (const [year, value] of highest) {
      await db.collection("counters").updateOne({ _id: `${prefix}-${year}` }, { $max: { value }, $set: { updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
    }
  }
};

export const down = async (db) => {
  await db.collection("counters").drop().catch(() => {});
};
