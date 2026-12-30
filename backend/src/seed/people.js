/*
 * The people in the seed: staff and patients of a fictional health centre in
 * Krishnagiri district. Names are common Tamil Nadu names put together at
 * random; they are not real people. Each name has an English and a Tamil form.
 */

const EVERY_DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LUNCH = [{ start: "13:00", end: "16:00" }];
const DOMAIN = "rhms.example";

/** English name, Tamil name, English initial, Tamil initial -> the name fields of a record. */
const named = (firstName, firstNameTa, lastName, lastNameTa) => ({ firstName, firstNameTa, lastName, lastNameTa });

function doctor(key, email, name, gender, department, profile, schedule) {
  return {
    key,
    role: "doctor",
    title: "Dr.",
    ...name,
    gender,
    email: `${email}@${DOMAIN}`,
    // The council registration number is left for each doctor to add.
    profile: { registrationNumber: "", specialization: department, ...profile },
    schedule: { department, breakPeriods: [], ...schedule },
  };
}

const GM = "General Medicine";
const PAED = "Paediatrics";
const OBG = "Obstetrics & Gynaecology";

const DOCTORS = [
  doctor("priya", "doctor", named("Priya", "பிரியா", "N", "ந"), "female", GM,
    { qualification: "MBBS, MD (General Medicine)", languages: ["Tamil", "English", "Telugu"], experienceYears: 12, bio: "Looks after diabetes, high blood pressure and other long-term conditions. Explains every medicine before you leave." },
    { workingDays: EVERY_DAY, shiftStart: "09:00", shiftEnd: "18:00", breakPeriods: LUNCH, slotDuration: 15, maximumAppointments: 24, consultationRoom: "Room 1" }),
  doctor("senthil", "senthil.k", named("Senthil Kumar", "செந்தில் குமார்", "K", "க"), "male", GM,
    { qualification: "MBBS, MD (General Medicine)", languages: ["Tamil", "English", "Kannada"], experienceYears: 18, bio: "Treats fever, infections, asthma and stomach problems, and sees older patients with more than one illness." },
    { workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], shiftStart: "09:00", shiftEnd: "13:00", slotDuration: 15, maximumAppointments: 16, consultationRoom: "Room 2" }),
  doctor("kavitha", "kavitha.r", named("Kavitha", "கவிதா", "R", "இரா"), "female", GM,
    { qualification: "MBBS", languages: ["Tamil", "English", "Telugu", "Kannada"], experienceYears: 6, bio: "Everyday illness, health check-ups and advice on food and exercise. Runs the evening OP." },
    { workingDays: EVERY_DAY, shiftStart: "16:00", shiftEnd: "19:00", slotDuration: 15, maximumAppointments: 12, consultationRoom: "Room 2" }),
  doctor("karthik", "karthikeyan.s", named("Karthikeyan", "கார்த்திகேயன்", "S", "ச"), "male", PAED,
    { qualification: "MBBS, DCH", languages: ["Tamil", "English", "Telugu"], experienceYears: 9, bio: "Child health, growth checks and vaccinations from birth to 12 years." },
    { workingDays: ["Monday", "Wednesday", "Friday"], shiftStart: "09:00", shiftEnd: "13:00", slotDuration: 20, maximumAppointments: 12, consultationRoom: "Room 3" }),
  doctor("revathi", "revathi.m", named("Revathi", "ரேவதி", "M", "மு"), "female", PAED,
    { qualification: "MBBS, MD (Paediatrics)", languages: ["Tamil", "English"], experienceYears: 14, bio: "Newborn care, feeding advice, and children with asthma or repeated infections." },
    { workingDays: ["Tuesday", "Thursday", "Saturday"], shiftStart: "09:00", shiftEnd: "13:00", slotDuration: 20, maximumAppointments: 12, consultationRoom: "Room 3" }),
  doctor("meenakshi", "meenakshi.v", named("Meenakshi", "மீனாட்சி", "V", "வே"), "female", OBG,
    { qualification: "MBBS, DGO", languages: ["Tamil", "English", "Telugu"], experienceYears: 16, bio: "Pregnancy check-ups, care after delivery and family planning." },
    { workingDays: ["Tuesday", "Thursday", "Saturday"], shiftStart: "09:00", shiftEnd: "13:00", slotDuration: 20, maximumAppointments: 12, consultationRoom: "Room 4" }),
  doctor("shanthi", "shanthi.p", named("Shanthi", "சாந்தி", "P", "பெ"), "female", OBG,
    { qualification: "MBBS, MS (Obstetrics & Gynaecology)", languages: ["Tamil", "English", "Kannada"], experienceYears: 21, bio: "High-risk pregnancy, period problems and women's health after 40." },
    { workingDays: ["Monday", "Wednesday", "Friday"], shiftStart: "10:00", shiftEnd: "13:00", slotDuration: 20, maximumAppointments: 9, consultationRoom: "Room 4" }),
  doctor("manivannan", "manivannan.t", named("Manivannan", "மணிவண்ணன்", "T", "தி"), "male", "Orthopaedics",
    { qualification: "MBBS, MS (Orthopaedics)", languages: ["Tamil", "English"], experienceYears: 13, bio: "Joint and back pain, fractures, and injuries from farm and factory work." },
    { workingDays: ["Tuesday", "Friday"], shiftStart: "10:00", shiftEnd: "13:00", slotDuration: 20, maximumAppointments: 9, consultationRoom: "Room 5" }),
  doctor("nithya", "nithya.a", named("Nithya", "நித்யா", "A", "அ"), "female", "Dermatology",
    { qualification: "MBBS, MD (Dermatology)", languages: ["Tamil", "English", "Telugu"], experienceYears: 8, bio: "Skin allergy, fungal infection, pimples and hair loss." },
    { workingDays: ["Monday", "Thursday"], shiftStart: "10:00", shiftEnd: "13:00", slotDuration: 15, maximumAppointments: 12, consultationRoom: "Room 6" }),
  doctor("saravanan", "saravanan.g", named("Saravanan", "சரவணன்", "G", "கோ"), "male", "ENT",
    { qualification: "MBBS, MS (ENT)", languages: ["Tamil", "English", "Kannada"], experienceYears: 11, bio: "Ear, nose and throat problems, hearing checks and sinus trouble." },
    { workingDays: ["Wednesday", "Saturday"], shiftStart: "10:00", shiftEnd: "13:00", slotDuration: 15, maximumAppointments: 12, consultationRoom: "Room 5" }),
  doctor("bhuvaneswari", "bhuvaneswari.l", named("Bhuvaneswari", "புவனேஸ்வரி", "L", "இல"), "female", "Ophthalmology",
    { qualification: "MBBS, MS (Ophthalmology)", languages: ["Tamil", "English"], experienceYears: 15, bio: "Eye checks, glasses, cataract screening and yearly eye tests for people with diabetes." },
    { workingDays: ["Tuesday", "Friday"], shiftStart: "09:30", shiftEnd: "12:30", slotDuration: 15, maximumAppointments: 12, consultationRoom: "Room 6" }),
  doctor("arun", "arunprakash.s", named("Arun Prakash", "அருண் பிரகாஷ்", "S", "ச"), "male", "Dental",
    { qualification: "BDS", languages: ["Tamil", "English"], experienceYears: 7, bio: "Tooth pain, fillings, extractions, cleaning and gum care." },
    { workingDays: ["Monday", "Tuesday", "Thursday", "Friday"], shiftStart: "10:00", shiftEnd: "13:00", slotDuration: 30, maximumAppointments: 6, consultationRoom: "Dental room" }),
];

const member = (key, role, email, name, gender, designation, extra = {}) => ({ key, role, ...name, gender, designation, email: `${email}@${DOMAIN}`, ...extra });

const TEAM = [
  member("admin", "admin", "admin", named("Rajasekar", "ராஜசேகர்", "E", "ஏ"), "male", "Administrator"),
  member("amutha", "nurse", "nurse", named("Amutha", "அமுதா", "T", "தி"), "female", "Senior Staff Nurse"),
  member("geetha", "nurse", "geetha.r", named("Geetha", "கீதா", "R", "இரா"), "female", "Staff Nurse"),
  member("saraswathi", "nurse", "saraswathi.m", named("Saraswathi", "சரஸ்வதி", "M", "மா"), "female", "Staff Nurse"),
  member("vennila", "nurse", "vennila.k", named("Vennila", "வெண்ணிலா", "K", "கு"), "female", "Staff Nurse"),
  member("jayalakshmi", "nurse", "jayalakshmi.s", named("Jayalakshmi", "ஜெயலட்சுமி", "S", "சு"), "female", "Staff Nurse"),
  member("manikandan", "nurse", "manikandan.p", named("Manikandan", "மணிகண்டன்", "P", "ப"), "male", "Staff Nurse"),
  member("lakshmi", "receptionist", "reception", named("Lakshmi", "லட்சுமி", "D", "து"), "female", "Senior Receptionist"),
  member("gopal", "receptionist", "gopalakrishnan.r", named("Gopalakrishnan", "கோபாலகிருஷ்ணன்", "R", "இரா"), "male", "Receptionist"),
  member("nandhini", "receptionist", "nandhini.s", named("Nandhini", "நந்தினி", "S", "செ"), "female", "Receptionist"),
  member("kannan", "pharmacist", "pharmacy", named("Kannan", "கண்ணன்", "V", "வே"), "male", "Pharmacist"),
  member("deepa", "pharmacist", "deepa.k", named("Deepa", "தீபா", "K", "க"), "female", "Pharmacist"),
  member("meena", "lab_technician", "lab", named("Meena", "மீனா", "R", "இரா"), "female", "Lab Technician"),
  member("anitha", "health_worker", "healthworker", named("Anitha", "அனிதா", "M", "மு"), "female", "Village Health Nurse", { facility: "mathur" }),
  member("valarmathi", "health_worker", "valarmathi.p", named("Valarmathi", "வளர்மதி", "P", "பெ"), "female", "Village Health Nurse"),
  member("selvarani", "health_worker", "selvarani.k", named("Selvarani", "செல்வராணி", "K", "கா"), "female", "Village Health Nurse"),
  member("tamilselvi", "health_worker", "tamilselvi.g", named("Tamilselvi", "தமிழ்செல்வி", "G", "கோ"), "female", "Village Health Nurse"),
];

/* `email` is the sign-in; every staff account uses SEED_STAFF_PASSWORD. */
export const STAFF = [...TEAM, ...DOCTORS].map((person, index) => ({ ...person, phone: `94431000${String(index + 1).padStart(2, "0")}` }));

export const VILLAGES = ["Kalguddapatti", "Kaveripattinam", "Bargur", "Pochampalli", "Mathur", "Uthangarai", "Shoolagiri"];
/** Which village health nurse visits each village. */
export const VILLAGE_NURSE = { Kalguddapatti: "valarmathi", Kaveripattinam: "valarmathi", Mathur: "anitha", Uthangarai: "anitha", Pochampalli: "selvarani", Bargur: "selvarani", Shoolagiri: "tamilselvi" };

/* Patients the rest of the seed refers to by key (fixed details). */
export const KEY_PATIENTS = [
  { key: "selvi", home: "selvi", ...named("Selvi", "செல்வி", "R", "இரா"), gender: "female", dateOfBirth: "1978-03-02", phone: "9876500003", village: "Kalguddapatti", conditions: ["diabetes", "hypertension"], occupation: "Homemaker", login: true, bloodGroup: "B+", relationship: "daughter", nextOfKin: ["appa", "Father"] },
  { key: "kannan", home: "kannan", ...named("Kannan", "கண்ணன்", "R", "இரா"), gender: "male", dateOfBirth: "1959-11-15", phone: "9876500004", village: "Bargur", conditions: ["hypertension"], occupation: "Farmer", relationship: "other" },
  { key: "murugan", home: "murugan", ...named("Murugan", "முருகன்", "K", "கு"), gender: "male", dateOfBirth: "1972-04-21", phone: "9876500002", village: "Mathur", conditions: ["diabetes"], occupation: "Shop owner", relationship: "other" },
  { key: "divya", home: "divya", ...named("Divya", "திவ்யா", "R", "இரா"), gender: "female", dateOfBirth: "1999-07-09", phone: "9876500005", village: "Kalguddapatti", pregnant: true, occupation: "Teacher", login: true, bloodGroup: "O+", relationship: "other" },
  // Selvi's family, added by her in the patient app.
  { key: "amma", home: "selvi", ...named("Kamala", "கமலா", "R", "இரா"), gender: "female", dateOfBirth: "1957-06-10", phone: "9876500003", village: "Kalguddapatti", conditions: ["hypertension"], occupation: "Retired", family: { relation: "mother", nickname: "Amma" }, relationship: "spouse", nextOfKin: ["selvi", "Daughter"] },
  { key: "appa", home: "selvi", ...named("Rajan", "ராஜன்", "M", "மு"), gender: "male", dateOfBirth: "1953-01-20", phone: "9876500031", village: "Kalguddapatti", conditions: ["diabetes"], occupation: "Retired", family: { relation: "father", nickname: "Appa" }, relationship: "other", nextOfKin: ["selvi", "Daughter"] },
  { key: "kavya", home: "selvi", ...named("Kavya", "காவ்யா", "S", "ச"), gender: "female", dateOfBirth: "2017-08-14", phone: "9876500003", village: "Kalguddapatti", occupation: "Student", family: { relation: "daughter", nickname: "Kavya" }, relationship: "other", nextOfKin: ["selvi", "Mother"] },
];

/*
 * Families: [village, members]. A member is
 * [name, Tamil name, initial, Tamil initial, gender, age, place in the family, work, { conditions, pregnant }].
 * The first member is the head of the house.
 */
const M = "male";
const F = "female";
export const FAMILIES = [
  ["Kalguddapatti", [
    ["Periyasamy", "பெரியசாமி", "M", "மு", M, 64, "other", "Farmer", { conditions: ["diabetes", "hypertension"] }],
    ["Chinnammal", "சின்னம்மாள்", "P", "பெ", F, 58, "spouse", "Homemaker", { conditions: ["hypertension"] }],
    ["Prabhu", "பிரபு", "P", "பெ", M, 34, "son", "Driver"],
    ["Sangeetha", "சங்கீதா", "P", "பி", F, 29, "other", "Tailor", { pregnant: true }],
    ["Yazhini", "யாழினி", "P", "பி", F, 4, "daughter", "Student"],
  ]],
  ["Kalguddapatti", [
    ["Venkatesan", "வெங்கடேசன்", "S", "ச", M, 47, "other", "Mango farmer", { conditions: ["hypertension"] }],
    ["Mallika", "மல்லிகா", "V", "வெ", F, 41, "spouse", "Homemaker", { conditions: ["thyroid"] }],
    ["Hariharan", "ஹரிஹரன்", "V", "வெ", M, 17, "son", "Student"],
    ["Janani", "ஜனனி", "V", "வெ", F, 11, "daughter", "Student"],
  ]],
  ["Kalguddapatti", [
    ["Govindammal", "கோவிந்தம்மாள்", "K", "க", F, 72, "other", "Retired", { conditions: ["hypertension"] }],
    ["Sakthivel", "சக்திவேல்", "G", "கோ", M, 45, "son", "Dairy farmer"],
    ["Ambika", "அம்பிகா", "S", "ச", F, 39, "other", "Teacher"],
  ]],
  ["Kaveripattinam", [
    ["Ramachandran", "ராமச்சந்திரன்", "T", "தி", M, 61, "other", "Shop owner", { conditions: ["diabetes"] }],
    ["Padmavathi", "பத்மாவதி", "R", "இரா", F, 55, "spouse", "Homemaker", { conditions: ["diabetes", "hypertension"] }],
    ["Vignesh", "விக்னேஷ்", "R", "இரா", M, 28, "son", "Shop owner"],
  ]],
  ["Kaveripattinam", [
    ["Suresh", "சுரேஷ்", "A", "அ", M, 38, "other", "Construction worker"],
    ["Bhavani", "பவானி", "S", "சு", F, 33, "spouse", "Daily wage worker"],
    ["Kishore", "கிஷோர்", "S", "சு", M, 9, "son", "Student"],
    ["Nivetha", "நிவேதா", "S", "சு", F, 6, "daughter", "Student"],
  ]],
  ["Kaveripattinam", [
    ["Elumalai", "ஏழுமலை", "N", "ந", M, 69, "other", "Retired", { conditions: ["hypertension"] }],
    ["Rukmani", "ருக்மணி", "E", "ஏ", F, 63, "spouse", "Homemaker"],
  ]],
  ["Bargur", [
    ["Thangavel", "தங்கவேல்", "C", "சி", M, 52, "other", "Tailor", { conditions: ["diabetes"] }],
    ["Vasantha", "வசந்தா", "T", "த", F, 46, "spouse", "Tailor"],
    ["Praveen", "பிரவீன்", "T", "த", M, 23, "son", "Mechanic"],
    ["Swetha", "ஸ்வேதா", "T", "த", F, 19, "daughter", "Student"],
  ]],
  ["Bargur", [
    ["Anbarasan", "அன்பரசன்", "K", "க", M, 36, "other", "Driver"],
    ["Keerthana", "கீர்த்தனா", "A", "அ", F, 27, "spouse", "Homemaker", { pregnant: true }],
    ["Dharun", "தருண்", "A", "அ", M, 2, "son", ""],
  ]],
  ["Pochampalli", [
    ["Munusamy", "முனுசாமி", "V", "வே", M, 66, "other", "Weaver", { conditions: ["diabetes", "hypertension"] }],
    ["Kuppammal", "குப்பம்மாள்", "M", "மு", F, 60, "spouse", "Weaver"],
    ["Ilango", "இளங்கோ", "M", "மு", M, 37, "son", "Weaver"],
    ["Poongodi", "பூங்கொடி", "I", "இ", F, 32, "other", "Weaver"],
    ["Akilan", "அகிலன்", "I", "இ", M, 7, "son", "Student"],
  ]],
  ["Pochampalli", [
    ["Jothi", "ஜோதி", "B", "பா", F, 43, "other", "Teacher", { conditions: ["thyroid"] }],
    ["Dinesh", "தினேஷ்", "S", "ச", M, 20, "son", "Student"],
  ]],
  ["Mathur", [
    ["Rajendran", "ராஜேந்திரன்", "P", "ப", M, 57, "other", "Farmer", { conditions: ["hypertension"] }],
    ["Sumathi", "சுமதி", "R", "இரா", F, 50, "spouse", "Homemaker", { conditions: ["diabetes"] }],
    ["Gokul", "கோகுல்", "R", "இரா", M, 24, "son", "Electrician"],
  ]],
  ["Mathur", [
    ["Balamurugan", "பாலமுருகன்", "D", "து", M, 40, "other", "Dairy farmer", { conditions: ["asthma"] }],
    ["Indhumathi", "இந்துமதி", "B", "பா", F, 35, "spouse", "Homemaker"],
    ["Tharani", "தாரணி", "B", "பா", F, 12, "daughter", "Student"],
    ["Nithin", "நிதின்", "B", "பா", M, 1, "son", ""],
  ]],
  ["Uthangarai", [
    ["Arumugam", "ஆறுமுகம்", "L", "இல", M, 74, "other", "Retired", { conditions: ["diabetes"] }],
    ["Valliammal", "வள்ளியம்மாள்", "A", "ஆ", F, 68, "spouse", "Homemaker", { conditions: ["hypertension"] }],
    ["Kumaresan", "குமரேசன்", "A", "ஆ", M, 44, "son", "Farmer"],
    ["Hemalatha", "ஹேமலதா", "K", "கு", F, 38, "other", "Daily wage worker"],
  ]],
  ["Uthangarai", [
    ["Parvathi", "பார்வதி", "M", "மா", F, 49, "other", "Homemaker", { conditions: ["hypertension"] }],
    ["Ajith", "அஜித்", "S", "ச", M, 22, "son", "Mechanic"],
  ]],
  ["Shoolagiri", [
    ["Krishnappa", "கிருஷ்ணப்பா", "H", "ஹ", M, 59, "other", "Rose farmer", { conditions: ["diabetes"] }],
    ["Lakshmamma", "லட்சுமம்மா", "K", "கி", F, 53, "spouse", "Homemaker"],
    ["Naveen", "நவீன்", "K", "கி", M, 30, "son", "Factory worker"],
    ["Ramya", "ரம்யா", "N", "ந", F, 25, "other", "Homemaker", { pregnant: true }],
  ]],
  ["Shoolagiri", [
    ["Manjunathan", "மஞ்சுநாதன்", "R", "இரா", M, 42, "other", "Factory worker"],
    ["Usha", "உஷா", "M", "ம", F, 36, "spouse", "Homemaker"],
    ["Tarun", "தருண்", "M", "ம", M, 10, "son", "Student"],
    ["Varshini", "வர்ஷினி", "M", "ம", F, 5, "daughter", "Student"],
  ]],
];
