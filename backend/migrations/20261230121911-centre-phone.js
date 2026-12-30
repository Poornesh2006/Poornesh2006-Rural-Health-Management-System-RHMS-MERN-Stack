/* The health centre's phone number. One already entered under Settings is kept. */
const PHONE = "8124599105";
const CENTRE = { "address.village": "Kalguddapatti" };

export const up = (db) => db.collection("facilities").updateOne({ ...CENTRE, phone: { $in: ["", null] } }, { $set: { phone: PHONE, updatedAt: new Date() } });

export const down = (db) => db.collection("facilities").updateOne({ ...CENTRE, phone: PHONE }, { $set: { phone: "", updatedAt: new Date() } });
