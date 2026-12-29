/*
 * Appointment numbers move to the `counters` collection too. The counter of
 * each year starts at the highest appointment number already in use, so new
 * numbers never repeat an existing one.
 */
const PATTERN = /^APT-(\d{4})\d{4}-(\d+)$/;

export const up = async (db) => {
  const highest = new Map(); // year -> number
  for await (const row of db.collection("appointments").find({ appointmentNumber: PATTERN }, { projection: { appointmentNumber: 1 } })) {
    const [, year, number] = row.appointmentNumber.match(PATTERN);
    highest.set(year, Math.max(highest.get(year) || 0, Number(number)));
  }
  const now = new Date();
  for (const [year, value] of highest) {
    await db.collection("counters").updateOne({ _id: `APT-${year}` }, { $max: { value }, $set: { updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
  }
};

export const down = async (db) => {
  await db.collection("counters").deleteMany({ _id: /^APT-/ });
};
