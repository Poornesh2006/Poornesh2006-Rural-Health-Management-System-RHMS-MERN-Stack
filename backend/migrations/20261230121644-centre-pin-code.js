/* The health centre's PIN code. One already entered under Settings is kept. */
const PIN_CODE = "635106";
const CENTRE = { "address.village": "Kalguddapatti" };

export const up = (db) =>
  db.collection("facilities").updateOne({ ...CENTRE, "address.pinCode": { $in: ["", null] } }, { $set: { "address.pinCode": PIN_CODE, updatedAt: new Date() } });

export const down = (db) =>
  db.collection("facilities").updateOne({ ...CENTRE, "address.pinCode": PIN_CODE }, { $set: { "address.pinCode": "", updatedAt: new Date() } });
