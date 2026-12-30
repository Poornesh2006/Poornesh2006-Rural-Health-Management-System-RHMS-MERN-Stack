/*
 * Reference data for the seed: a fictional health centre in Krishnagiri
 * district. The people are in people.js. Phone numbers and PIN codes of the
 * centre are left empty until an administrator adds them under Settings.
 */

const DISTRICT = { district: "Krishnagiri", state: "Tamil Nadu", pinCode: "", country: "India" };

export const ORGANIZATION = {
  organizationCode: "ORG-KGI-01",
  name: "Krishnagiri District Health Society",
  type: "government",
  address: { line1: "", district: "Krishnagiri", state: "Tamil Nadu", pinCode: "" },
  contactDetails: { phone: "", email: "" },
};

export const FACILITIES = [
  {
    key: "main",
    facilityCode: "PHC-KGP",
    facilityType: "PHC",
    name: "Primary Health Centre, Kalguddapatti",
    shortName: "PHC Kalguddapatti",
    address: { line1: "Sri Vinayaga Vidyalaya Matric School", line2: "", village: "Kalguddapatti", ...DISTRICT },
    phone: "",
    email: "",
    // Kalguddapatti on the map
    latitude: 12.3734904,
    longitude: 78.1569467,
    workingHours: "Mon–Sat 9:00 AM – 1:00 PM and 4:00 PM – 7:00 PM",
    departments: ["General Medicine", "Paediatrics", "Obstetrics & Gynaecology", "Orthopaedics", "Dermatology", "ENT", "Ophthalmology", "Dental", "Pharmacy", "Laboratory", "Vaccination"],
    services: ["Outpatient care", "Antenatal care", "Immunisation", "Laboratory", "Pharmacy", "Dental care"],
  },
  {
    key: "mathur",
    facilityCode: "HSC-MTR",
    facilityType: "sub_centre",
    name: "Health Sub Centre, Mathur",
    shortName: "HSC Mathur",
    address: { line1: "", village: "Mathur", ...DISTRICT },
    phone: "",
    email: "",
    workingHours: "Mon–Sat 9:00 AM – 4:00 PM",
    departments: ["General Medicine", "Vaccination"],
    services: ["Outpatient care", "Immunisation", "Home visits"],
  },
  {
    key: "district",
    facilityCode: "DHQH-KGI",
    facilityType: "district_hospital",
    name: "District Headquarters Hospital, Krishnagiri",
    shortName: "DHQH Krishnagiri",
    address: { line1: "", village: "Krishnagiri", ...DISTRICT },
    phone: "",
    email: "",
    workingHours: "Open 24 hours",
    departments: ["General Medicine", "General Surgery", "Obstetrics & Gynaecology", "Paediatrics", "Cardiology", "Orthopaedics"],
    services: ["Emergency", "Inpatient care", "Surgery", "Specialist referral"],
  },
];

/* Long-term conditions and what a visit for each looks like. */
export const CONDITIONS = {
  diabetes: {
    label: "Type 2 diabetes",
    complaints: ["Routine sugar review", "Tiredness and frequent urination", "Sugar review, feeling well"],
    diagnosis: "Type 2 diabetes mellitus — review",
    advice: "Walk 30 minutes a day. Avoid sweets and white rice at night. Check fasting sugar twice a week.",
    medicines: ["metformin500", "glimepiride1"],
    labs: ["FBS", "PPBS", "HBA1C"],
  },
  hypertension: {
    label: "High blood pressure",
    complaints: ["BP review", "Headache in the mornings", "Routine BP check"],
    diagnosis: "Essential hypertension — review",
    advice: "Reduce salt and pickles. Take the BP tablet at the same time every morning.",
    medicines: ["amlodipine5", "telmisartan40"],
    labs: ["CREAT", "LIPID"],
  },
  asthma: {
    label: "Asthma",
    complaints: ["Wheezing at night", "Breathlessness on exertion"],
    diagnosis: "Bronchial asthma — partly controlled",
    advice: "Use the inhaler as shown. Avoid dust and smoke from firewood.",
    medicines: ["salbutamolInhaler", "montelukast10"],
    labs: [],
  },
  thyroid: {
    label: "Hypothyroidism",
    complaints: ["Thyroid review", "Weight gain and tiredness"],
    diagnosis: "Hypothyroidism — on treatment",
    advice: "Take the thyroid tablet on an empty stomach, 30 minutes before breakfast.",
    medicines: ["levothyroxine50"],
    labs: ["TSH"],
  },
};

/* Short illnesses seen at the OP. */
export const ACUTE_VISITS = [
  { complaint: "Fever and body pain for 2 days", diagnosis: "Acute viral fever", advice: "Drink plenty of fluids and rest. Come back if fever lasts more than 3 days.", medicines: ["paracetamol650", "cetirizine10"], labs: ["CBC"] },
  { complaint: "Cough and cold for 4 days", diagnosis: "Upper respiratory tract infection", advice: "Steam inhalation twice a day. Warm water to drink.", medicines: ["amoxicillin500", "cetirizine10", "paracetamol650"], labs: [] },
  { complaint: "Loose stools since yesterday", diagnosis: "Acute gastroenteritis", advice: "ORS after every loose stool. Eat light food like rice gruel.", medicines: ["ors", "zinc20", "metronidazole400"], labs: [] },
  { complaint: "Burning sensation in the stomach", diagnosis: "Acid peptic disease", advice: "Eat small meals on time. Avoid spicy food and tea on an empty stomach.", medicines: ["pantoprazole40", "domperidone10"], labs: [] },
  { complaint: "Burning while passing urine", diagnosis: "Urinary tract infection", advice: "Drink at least 3 litres of water a day. Finish the full course of tablets.", medicines: ["nitrofurantoin100", "paracetamol650"], labs: ["URINE"] },
  { complaint: "High fever with chills", diagnosis: "Fever — malaria ruled out", advice: "Use a mosquito net at night. Come back at once if vomiting or drowsy.", medicines: ["paracetamol650"], labs: ["MP", "CBC"] },
  { complaint: "Tiredness and giddiness", diagnosis: "Iron deficiency anaemia", advice: "Eat greens, dates and jaggery. Take the iron tablet after food.", medicines: ["ifa", "vitaminB"], labs: ["HB", "CBC"] },
];

export const CHILD_VISITS = [
  { complaint: "Fever and cold for 2 days", diagnosis: "Viral fever", advice: "Sponge with lukewarm water if fever is high. Give plenty of fluids.", medicines: ["paracetamolSyrup"], labs: [] },
  { complaint: "Loose stools, 4 times today", diagnosis: "Acute diarrhoea, no dehydration", advice: "ORS after each loose stool. Continue breastfeeding and normal food.", medicines: ["ors", "zinc20"], labs: [] },
  { complaint: "Worm infestation check", diagnosis: "Deworming", advice: "Wash hands before food and after the toilet. Wear slippers outside.", medicines: ["albendazole400"], labs: [] },
  { complaint: "Growth and immunisation check", diagnosis: "Well child visit", advice: "Growth is normal for age. Next vaccine as per the card.", medicines: [], labs: [] },
];

export const ANTENATAL_VISIT = {
  complaint: "Antenatal check-up",
  diagnosis: "Normal pregnancy — routine antenatal care",
  advice: "Eat iron-rich food. Rest on your left side. Come at once if bleeding, swelling or reduced baby movement.",
  medicines: ["ifa", "calciumD3"],
  labs: ["HB", "URINE"],
};

export const DENTAL_VISITS = [
  { complaint: "Tooth pain, lower left", diagnosis: "Dental caries with pulpitis", advice: "Avoid very hot and cold food. Brush twice a day.", medicines: ["amoxicillin500", "ibuprofen400"], labs: [] },
  { complaint: "Bleeding gums while brushing", diagnosis: "Gingivitis", advice: "Use a soft brush. Gargle with warm salt water twice a day.", medicines: ["chlorhexidineMouthwash"], labs: [] },
  { complaint: "Scaling and cleaning", diagnosis: "Oral prophylaxis done", advice: "Brush twice a day and come for cleaning every 6 months.", medicines: [], labs: [] },
];

/* What the visiting specialists see, by department. */
export const SPECIALIST_VISITS = {
  Orthopaedics: [
    { complaint: "Knee pain while walking", diagnosis: "Osteoarthritis of both knees", advice: "Gentle knee exercises daily. Reduce weight if possible.", medicines: ["diclofenacGel", "calciumD3"], labs: [] },
    { complaint: "Low back pain after lifting a load", diagnosis: "Mechanical low back pain", advice: "Rest for 2 days, then gentle walking. Bend your knees when lifting.", medicines: ["ibuprofen400", "diclofenacGel"], labs: [] },
    { complaint: "Shoulder pain and stiffness", diagnosis: "Periarthritis of the shoulder", advice: "Do the shoulder exercises shown, 10 minutes twice a day.", medicines: ["paracetamol650", "diclofenacGel"], labs: [] },
  ],
  Dermatology: [
    { complaint: "Itching and rash on the arms", diagnosis: "Allergic dermatitis", advice: "Avoid the soap or plant that caused the rash. Keep the skin dry.", medicines: ["cetirizine10", "calamine"], labs: [] },
    { complaint: "Round itchy patches on the skin", diagnosis: "Tinea corporis (fungal infection)", advice: "Keep the skin dry. Do not share towels. Use the cream for the full 3 weeks.", medicines: ["clotrimazole", "cetirizine10"], labs: [] },
  ],
  ENT: [
    { complaint: "Ear pain and blocked feeling", diagnosis: "Ear wax with mild otitis externa", advice: "Do not put sticks or oil in the ear. Keep it dry while bathing.", medicines: ["ciprofloxacinDrops", "paracetamol650"], labs: [] },
    { complaint: "Sore throat, pain on swallowing", diagnosis: "Acute tonsillitis", advice: "Gargle with warm salt water 3 times a day. Finish all the capsules.", medicines: ["amoxicillin500", "paracetamol650"], labs: [] },
    { complaint: "Blocked nose and sneezing in the mornings", diagnosis: "Allergic rhinitis", advice: "Avoid dust. Cover your nose while sweeping.", medicines: ["cetirizine10", "montelukast10"], labs: [] },
  ],
  Ophthalmology: [
    { complaint: "Redness and watering of the eyes", diagnosis: "Conjunctivitis", advice: "Wash your hands often. Do not share towels. Do not rub your eyes.", medicines: ["ciprofloxacinDrops"], labs: [] },
    { complaint: "Difficulty reading small letters", diagnosis: "Presbyopia, reading glasses advised", advice: "Use the reading glasses in good light. Yearly eye check.", medicines: [], labs: [] },
  ],
};

/* Medicines: key -> catalogue row + how it is usually prescribed. */
export const MEDICINES = {
  metformin500: { genericName: "Metformin", brandName: "Glycomet", strength: "500 mg", dosageForm: "tablet", category: "Antidiabetic", manufacturer: "USV Ltd", rx: { dose: "1 tablet", slots: ["morning", "night"], food: "after_food", days: 30 } },
  glimepiride1: { genericName: "Glimepiride", brandName: "Amaryl", strength: "1 mg", dosageForm: "tablet", category: "Antidiabetic", manufacturer: "Sanofi India", rx: { dose: "1 tablet", slots: ["morning"], food: "before_food", days: 30 } },
  amlodipine5: { genericName: "Amlodipine", brandName: "Amlong", strength: "5 mg", dosageForm: "tablet", category: "Antihypertensive", manufacturer: "Micro Labs", rx: { dose: "1 tablet", slots: ["morning"], food: "after_food", days: 30 } },
  telmisartan40: { genericName: "Telmisartan", brandName: "Telma", strength: "40 mg", dosageForm: "tablet", category: "Antihypertensive", manufacturer: "Glenmark", rx: { dose: "1 tablet", slots: ["morning"], food: "after_food", days: 30 } },
  atorvastatin10: { genericName: "Atorvastatin", brandName: "Atorva", strength: "10 mg", dosageForm: "tablet", category: "Lipid lowering", manufacturer: "Zydus", rx: { dose: "1 tablet", slots: ["night"], food: "after_food", days: 30 } },
  salbutamolInhaler: { genericName: "Salbutamol", brandName: "Asthalin", strength: "100 mcg/puff", dosageForm: "inhaler", category: "Bronchodilator", manufacturer: "Cipla", rx: { dose: "2 puffs", slots: ["morning", "night"], food: "any_time", days: 30 } },
  montelukast10: { genericName: "Montelukast", brandName: "Montair", strength: "10 mg", dosageForm: "tablet", category: "Antiasthmatic", manufacturer: "Cipla", rx: { dose: "1 tablet", slots: ["night"], food: "after_food", days: 30 } },
  levothyroxine50: { genericName: "Levothyroxine", brandName: "Thyronorm", strength: "50 mcg", dosageForm: "tablet", category: "Thyroid", manufacturer: "Abbott India", rx: { dose: "1 tablet", slots: ["morning"], food: "before_food", days: 30 } },
  paracetamol650: { genericName: "Paracetamol", brandName: "Dolo 650", strength: "650 mg", dosageForm: "tablet", category: "Analgesic / antipyretic", manufacturer: "Micro Labs", rx: { dose: "1 tablet", slots: ["morning", "afternoon", "night"], food: "after_food", days: 3 } },
  paracetamolSyrup: { genericName: "Paracetamol", brandName: "Calpol", strength: "250 mg/5 ml", dosageForm: "syrup", category: "Analgesic / antipyretic", manufacturer: "GSK", rx: { dose: "5 ml", slots: ["morning", "afternoon", "night"], food: "after_food", days: 3 } },
  ibuprofen400: { genericName: "Ibuprofen", brandName: "Brufen", strength: "400 mg", dosageForm: "tablet", category: "Analgesic", manufacturer: "Abbott India", rx: { dose: "1 tablet", slots: ["morning", "night"], food: "after_food", days: 3 } },
  amoxicillin500: { genericName: "Amoxicillin", brandName: "Mox", strength: "500 mg", dosageForm: "capsule", category: "Antibiotic", manufacturer: "Sun Pharma", rx: { dose: "1 capsule", slots: ["morning", "afternoon", "night"], food: "after_food", days: 5 } },
  nitrofurantoin100: { genericName: "Nitrofurantoin", brandName: "Martifur", strength: "100 mg", dosageForm: "capsule", category: "Antibiotic", manufacturer: "Merck", rx: { dose: "1 capsule", slots: ["morning", "night"], food: "after_food", days: 5 } },
  metronidazole400: { genericName: "Metronidazole", brandName: "Flagyl", strength: "400 mg", dosageForm: "tablet", category: "Antibiotic", manufacturer: "Abbott India", rx: { dose: "1 tablet", slots: ["morning", "afternoon", "night"], food: "after_food", days: 5 } },
  cetirizine10: { genericName: "Cetirizine", brandName: "Cetzine", strength: "10 mg", dosageForm: "tablet", category: "Antihistamine", manufacturer: "Dr. Reddy's", rx: { dose: "1 tablet", slots: ["night"], food: "after_food", days: 5 } },
  pantoprazole40: { genericName: "Pantoprazole", brandName: "Pan 40", strength: "40 mg", dosageForm: "tablet", category: "Antacid", manufacturer: "Alkem", rx: { dose: "1 tablet", slots: ["morning"], food: "before_food", days: 14 } },
  domperidone10: { genericName: "Domperidone", brandName: "Domstal", strength: "10 mg", dosageForm: "tablet", category: "Antiemetic", manufacturer: "Torrent", rx: { dose: "1 tablet", slots: ["morning", "night"], food: "before_food", days: 5 } },
  ors: { genericName: "Oral rehydration salts", brandName: "Electral", strength: "21.8 g", dosageForm: "sachet", category: "Rehydration", manufacturer: "FDC Ltd", rx: { dose: "1 sachet in 1 litre water", slots: ["morning", "afternoon", "night"], food: "any_time", days: 3 } },
  zinc20: { genericName: "Zinc sulphate", brandName: "Zinconia", strength: "20 mg", dosageForm: "tablet", category: "Supplement", manufacturer: "Mankind", rx: { dose: "1 tablet", slots: ["morning"], food: "after_food", days: 14 } },
  ifa: { genericName: "Ferrous sulphate + Folic acid", brandName: "IFA", strength: "100 mg + 0.5 mg", dosageForm: "tablet", category: "Supplement", manufacturer: "Government supply", rx: { dose: "1 tablet", slots: ["night"], food: "after_food", days: 30 } },
  calciumD3: { genericName: "Calcium carbonate + Vitamin D3", brandName: "Shelcal", strength: "500 mg", dosageForm: "tablet", category: "Supplement", manufacturer: "Torrent", rx: { dose: "1 tablet", slots: ["afternoon"], food: "after_food", days: 30 } },
  vitaminB: { genericName: "Vitamin B complex", brandName: "Becosules", strength: "", dosageForm: "capsule", category: "Supplement", manufacturer: "Pfizer", rx: { dose: "1 capsule", slots: ["morning"], food: "after_food", days: 15 } },
  albendazole400: { genericName: "Albendazole", brandName: "Zentel", strength: "400 mg", dosageForm: "tablet", category: "Anthelmintic", manufacturer: "GSK", rx: { dose: "1 tablet", slots: ["night"], food: "after_food", days: 1 } },
  diclofenacGel: { genericName: "Diclofenac", brandName: "Volini", strength: "1% w/w", dosageForm: "cream", category: "Analgesic (topical)", manufacturer: "Sun Pharma", rx: { dose: "Apply thinly", slots: ["morning", "night"], food: "any_time", days: 10 } },
  clotrimazole: { genericName: "Clotrimazole", brandName: "Candid", strength: "1% w/w", dosageForm: "cream", category: "Antifungal", manufacturer: "Glenmark", rx: { dose: "Apply thinly", slots: ["morning", "night"], food: "any_time", days: 21 } },
  ciprofloxacinDrops: { genericName: "Ciprofloxacin", brandName: "Ciplox", strength: "0.3%", dosageForm: "drops", category: "Antibiotic (eye and ear)", manufacturer: "Cipla", rx: { dose: "2 drops", slots: ["morning", "afternoon", "night"], food: "any_time", days: 5 } },
  calamine: { genericName: "Calamine lotion", brandName: "Lacto Calamine", strength: "", dosageForm: "suspension", category: "Skin", manufacturer: "Piramal", rx: { dose: "Apply on the rash", slots: ["morning", "night"], food: "any_time", days: 7 } },
  chlorhexidineMouthwash: { genericName: "Chlorhexidine mouthwash", brandName: "Hexidine", strength: "0.2%", dosageForm: "suspension", category: "Oral care", manufacturer: "ICPA", rx: { dose: "10 ml rinse", slots: ["morning", "night"], food: "after_food", days: 7 } },
};

/* Laboratory tests: code -> catalogue row, and how a result usually looks. */
export const LAB_TESTS = {
  CBC: { testName: "Complete blood count", category: "hematology", specimenType: "Blood (EDTA)", unit: "", referenceRange: "See parameters", estimatedCompletionTime: 4, defaultPrice: 0,
    parameters: [["Haemoglobin", "g/dL", "12 – 16", 9.5, 15.5], ["Total WBC count", "cells/µL", "4000 – 11000", 3500, 13500], ["Platelet count", "lakh/µL", "1.5 – 4.5", 1.2, 4.2]] },
  FBS: { testName: "Fasting blood sugar", category: "biochemistry", specimenType: "Blood (fluoride)", unit: "mg/dL", referenceRange: "70 – 100", estimatedCompletionTime: 2, parameters: [["Fasting blood sugar", "mg/dL", "70 – 100", 92, 190]] },
  PPBS: { testName: "Post-prandial blood sugar", category: "biochemistry", specimenType: "Blood (fluoride)", unit: "mg/dL", referenceRange: "Below 140", estimatedCompletionTime: 2, parameters: [["2-hour post-meal sugar", "mg/dL", "Below 140", 128, 260]] },
  HBA1C: { testName: "HbA1c", category: "biochemistry", specimenType: "Blood (EDTA)", unit: "%", referenceRange: "Below 5.7", estimatedCompletionTime: 24, parameters: [["HbA1c", "%", "Below 5.7", 6.1, 9.2]] },
  LIPID: { testName: "Lipid profile", category: "biochemistry", specimenType: "Blood (serum)", unit: "mg/dL", referenceRange: "See parameters", estimatedCompletionTime: 6,
    parameters: [["Total cholesterol", "mg/dL", "Below 200", 160, 250], ["LDL cholesterol", "mg/dL", "Below 100", 80, 170], ["HDL cholesterol", "mg/dL", "Above 40", 36, 58], ["Triglycerides", "mg/dL", "Below 150", 110, 230]] },
  CREAT: { testName: "Serum creatinine", category: "biochemistry", specimenType: "Blood (serum)", unit: "mg/dL", referenceRange: "0.6 – 1.2", estimatedCompletionTime: 4, parameters: [["Serum creatinine", "mg/dL", "0.6 – 1.2", 0.7, 1.5]] },
  URINE: { testName: "Urine routine", category: "urine", specimenType: "Urine", unit: "", referenceRange: "See parameters", estimatedCompletionTime: 2, parameters: [["Albumin", "", "Nil", null, null], ["Sugar", "", "Nil", null, null], ["Pus cells", "/hpf", "0 – 5", 1, 18]] },
  HB: { testName: "Haemoglobin", category: "hematology", specimenType: "Blood (EDTA)", unit: "g/dL", referenceRange: "12 – 16", estimatedCompletionTime: 1, parameters: [["Haemoglobin", "g/dL", "12 – 16", 8.8, 13.6]] },
  TSH: { testName: "Thyroid stimulating hormone (TSH)", category: "biochemistry", specimenType: "Blood (serum)", unit: "µIU/mL", referenceRange: "0.4 – 4.0", estimatedCompletionTime: 24, parameters: [["TSH", "µIU/mL", "0.4 – 4.0", 1.2, 7.5]] },
  MP: { testName: "Malaria rapid test", category: "serology", specimenType: "Blood (finger prick)", unit: "", referenceRange: "Negative", estimatedCompletionTime: 1, parameters: [["Malaria antigen", "", "Negative", null, null]] },
};

export const VACCINES = [
  { code: "BCG", vaccineName: "BCG", diseaseProtected: "Tuberculosis", manufacturer: "Serum Institute of India", route: "Intradermal", dosage: "0.05 ml", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 0, maxMonths: 12 }, doseSchedule: ["At birth"], target: "infant", doses: 1 },
  { code: "OPV", vaccineName: "Oral polio vaccine", diseaseProtected: "Polio", manufacturer: "Bharat Biotech", route: "Oral", dosage: "2 drops", storageTemperature: "-20 °C", ageEligibility: { minMonths: 0, maxMonths: 60 }, doseSchedule: ["Birth", "6 weeks", "10 weeks", "14 weeks"], target: "infant", doses: 4 },
  { code: "PENTA", vaccineName: "Pentavalent", diseaseProtected: "Diphtheria, pertussis, tetanus, hepatitis B, Hib", manufacturer: "Biological E", route: "Intramuscular", dosage: "0.5 ml", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 1, maxMonths: 12 }, doseSchedule: ["6 weeks", "10 weeks", "14 weeks"], target: "infant", doses: 3 },
  { code: "ROTA", vaccineName: "Rotavirus vaccine", diseaseProtected: "Rotavirus diarrhoea", manufacturer: "Bharat Biotech", route: "Oral", dosage: "5 drops", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 1, maxMonths: 12 }, doseSchedule: ["6 weeks", "10 weeks", "14 weeks"], target: "infant", doses: 3 },
  { code: "MR", vaccineName: "Measles–rubella", diseaseProtected: "Measles and rubella", manufacturer: "Serum Institute of India", route: "Subcutaneous", dosage: "0.5 ml", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 9, maxMonths: 60 }, doseSchedule: ["9 months", "16 months"], target: "child", doses: 2 },
  { code: "TD", vaccineName: "Tetanus and adult diphtheria (Td)", diseaseProtected: "Tetanus and diphtheria", manufacturer: "Biological E", route: "Intramuscular", dosage: "0.5 ml", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 120, maxMonths: 720 }, doseSchedule: ["Early pregnancy", "4 weeks later"], target: "pregnant", doses: 2 },
  { code: "HEPB", vaccineName: "Hepatitis B (birth dose)", diseaseProtected: "Hepatitis B", manufacturer: "Serum Institute of India", route: "Intramuscular", dosage: "0.5 ml", storageTemperature: "2–8 °C", ageEligibility: { minMonths: 0, maxMonths: 1 }, doseSchedule: ["At birth"], target: "infant", doses: 1 },
];

export const SUPPLIERS = [
  { supplierCode: "SUP-TNMSC", name: "Tamil Nadu Medical Services Corporation", contactPerson: "District Warehouse Officer", phone: "", email: "warehouse@rhms.example", address: { line1: "", city: "Krishnagiri", state: "Tamil Nadu", pinCode: "" } },
  { supplierCode: "SUP-ANNAI", name: "Annai Pharma Distributors", contactPerson: "K. Ramesh", phone: "9443155210", email: "orders@annai-pharma.example", address: { line1: "", city: "Krishnagiri", state: "Tamil Nadu", pinCode: "" } },
];
