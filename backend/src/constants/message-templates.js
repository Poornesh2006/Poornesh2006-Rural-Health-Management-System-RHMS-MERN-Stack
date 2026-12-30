/*
 * Starting wording for every automatic message, in English and Tamil.
 * A migration copies it into the notification_templates table; from then on
 * the table is what gets sent, and admins edit it in the Message Center.
 * "Restore original" puts the wording below back.
 *
 * Variables are written {like_this}. SMS texts stay short and leave out
 * medical details, because other people may see a phone's lock screen.
 * The greeting, clinic footer and opt-out link are added when sending.
 */

const appointmentVars = ["patient_name", "doctor_name", "date", "time", "clinic_name"];

export const MESSAGE_TEMPLATES = {
  appointment_booked: {
    category: "appointment",
    variables: appointmentVars,
    en: {
      subject: "Appointment confirmed for {date}",
      body: "The appointment for {patient_name} with {doctor_name} is booked for {date} at {time}.\nPlease arrive 10 minutes early and bring any earlier reports.",
      button: "View appointment",
      sms: "{clinic_name}: Appointment for {patient_name} with {doctor_name} is booked for {date}, {time}.",
    },
    ta: {
      subject: "{date} அன்று சந்திப்பு உறுதி",
      body: "{patient_name} அவர்களுக்கு {doctor_name} உடன் {date} அன்று {time} மணிக்கு சந்திப்பு பதிவாகியுள்ளது.\n10 நிமிடம் முன்னதாக வந்து, பழைய அறிக்கைகளைக் கொண்டு வாருங்கள்.",
      button: "சந்திப்பைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} - {doctor_name} சந்திப்பு {date}, {time}.",
    },
  },
  appointment_rescheduled: {
    category: "appointment",
    variables: appointmentVars,
    en: {
      subject: "Appointment moved to {date}",
      body: "The appointment for {patient_name} with {doctor_name} has been moved. The new time is {date} at {time}.",
      button: "View appointment",
      sms: "{clinic_name}: Appointment for {patient_name} with {doctor_name} is moved to {date}, {time}.",
    },
    ta: {
      subject: "சந்திப்பு {date}க்கு மாற்றப்பட்டது",
      body: "{patient_name} அவர்களின் {doctor_name} உடனான சந்திப்பு மாற்றப்பட்டுள்ளது. புதிய நேரம்: {date}, {time}.",
      button: "சந்திப்பைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} சந்திப்பு {date}, {time}க்கு மாற்றப்பட்டது.",
    },
  },
  appointment_cancelled: {
    category: "appointment",
    variables: appointmentVars,
    en: {
      subject: "Appointment on {date} cancelled",
      body: "The appointment for {patient_name} with {doctor_name} on {date} at {time} has been cancelled.\nYou can book another time whenever it suits you.",
      button: "Book a new time",
      sms: "{clinic_name}: Appointment for {patient_name} on {date}, {time} is cancelled. Book again: {link}",
    },
    ta: {
      subject: "{date} சந்திப்பு ரத்து செய்யப்பட்டது",
      body: "{patient_name} அவர்களின் {doctor_name} உடனான {date}, {time} சந்திப்பு ரத்து செய்யப்பட்டது.\nஉங்களுக்கு வசதியான வேறு நேரத்தைப் பதிவு செய்யலாம்.",
      button: "புதிய நேரம் பதிவு செய்ய",
      sms: "{clinic_name}: {patient_name} {date} சந்திப்பு ரத்து. மீண்டும் பதிவு: {link}",
    },
  },
  visit_day_before: {
    category: "follow_up",
    variables: appointmentVars,
    en: {
      subject: "Clinic visit tomorrow at {time}",
      body: "This is a reminder that {patient_name} has a visit with {doctor_name} tomorrow, {date}, at {time}.\nPlease bring your medicines and earlier reports.",
      button: "View appointment",
      sms: "{clinic_name}: The appointment for {patient_name} with {doctor_name} is tomorrow at {time}.",
    },
    ta: {
      subject: "நாளை {time} மணிக்கு மருத்துவமனை வருகை",
      body: "{patient_name} அவர்களுக்கு {doctor_name} உடன் நாளை, {date}, {time} மணிக்கு சந்திப்பு உள்ளது.\nஉங்கள் மருந்துகளையும் பழைய அறிக்கைகளையும் கொண்டு வாருங்கள்.",
      button: "சந்திப்பைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} - {doctor_name} சந்திப்பு நாளை {time}.",
    },
  },
  visit_morning: {
    category: "follow_up",
    variables: appointmentVars,
    en: {
      subject: "Clinic visit today at {time}",
      body: "{patient_name} has a visit with {doctor_name} today at {time}. See you soon.",
      button: "View appointment",
      sms: "{clinic_name}: The appointment for {patient_name} with {doctor_name} is today at {time}.",
    },
    ta: {
      subject: "இன்று {time} மணிக்கு மருத்துவமனை வருகை",
      body: "{patient_name} அவர்களுக்கு {doctor_name} உடன் இன்று {time} மணிக்கு சந்திப்பு உள்ளது.",
      button: "சந்திப்பைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} - {doctor_name} சந்திப்பு இன்று {time}.",
    },
  },
  missed_visit: {
    category: "follow_up",
    variables: appointmentVars,
    en: {
      subject: "We missed you on {date}",
      body: "{patient_name} had a visit planned for {date} at {time}, but we did not see you at the clinic.\nPlease choose a new time so your care stays on track.",
      button: "Rebook the visit",
      sms: "{clinic_name}: {patient_name} missed the visit on {date}. Rebook: {link}",
    },
    ta: {
      subject: "{date} வருகையைத் தவறவிட்டீர்கள்",
      body: "{patient_name} அவர்களுக்கு {date}, {time} மணிக்கு வருகை இருந்தது; ஆனால் நீங்கள் வரவில்லை.\nசிகிச்சை தொடர புதிய நேரத்தைத் தேர்ந்தெடுங்கள்.",
      button: "மீண்டும் பதிவு செய்ய",
      sms: "{clinic_name}: {patient_name} {date} வருகை தவறியது. மீண்டும் பதிவு: {link}",
    },
  },
  dose: {
    category: "pharmacy",
    variables: ["patient_name", "medicine", "dose", "time", "clinic_name"],
    en: {
      subject: "Medicine time for {patient_name}",
      body: "It is time for {patient_name} to take {medicine} ({dose}) at {time}.\nMark it as taken in the app so the doctor can follow progress.",
      button: "Mark as taken",
      sms: "{clinic_name}: Medicine time for {patient_name} ({time}).",
    },
    ta: {
      subject: "{patient_name} மருந்து நேரம்",
      body: "{patient_name} {time} மணிக்கு {medicine} ({dose}) எடுக்கும் நேரம்.\nஎடுத்த பிறகு செயலியில் குறியுங்கள்.",
      button: "எடுத்ததாகக் குறிக்க",
      sms: "{clinic_name}: {patient_name} மருந்து நேரம் ({time}).",
    },
  },
  refill: {
    category: "pharmacy",
    variables: ["patient_name", "medicine", "date", "clinic_name"],
    en: {
      subject: "Medicine course ends on {date}",
      body: "The {medicine} course for {patient_name} ends on {date}.\nIf the doctor asked you to continue, please collect a refill before then.",
      button: "Book a visit",
      sms: "{clinic_name}: A medicine course for {patient_name} ends on {date}. Please check if a refill is needed.",
    },
    ta: {
      subject: "மருந்து {date} அன்று முடிகிறது",
      body: "{patient_name} அவர்களின் {medicine} மருந்து {date} அன்று முடிகிறது.\nதொடர வேண்டுமெனில் அதற்கு முன் மீண்டும் வாங்கிக் கொள்ளுங்கள்.",
      button: "சந்திப்பு பதிவு செய்ய",
      sms: "{clinic_name}: {patient_name} மருந்து {date} அன்று முடிகிறது.",
    },
  },
  expiry: {
    category: "pharmacy",
    variables: ["patient_name", "medicine", "date", "clinic_name"],
    en: {
      subject: "A medicine pack expires on {date}",
      body: "The {medicine} pack for {patient_name} expires on {date}. Please do not use it after that date, and contact the clinic for a new pack.",
      button: "Open the app",
      sms: "{clinic_name}: A medicine pack for {patient_name} expires on {date}. Do not use it after that date.",
    },
    ta: {
      subject: "மருந்து பொதி {date} அன்று காலாவதி",
      body: "{patient_name} அவர்களின் {medicine} பொதி {date} அன்று காலாவதியாகிறது. அதன் பிறகு பயன்படுத்த வேண்டாம்; புதிய பொதிக்கு மருத்துவமனையை அணுகுங்கள்.",
      button: "செயலியைத் திறக்க",
      sms: "{clinic_name}: {patient_name} மருந்து பொதி {date} அன்று காலாவதி. பின்பு பயன்படுத்த வேண்டாம்.",
    },
  },
  health_check: {
    category: "follow_up",
    variables: ["patient_name", "reading", "time", "clinic_name"],
    en: {
      subject: "Time for a home reading",
      body: "The doctor asked for the {reading} of {patient_name} to be checked now. Add the reading in the app when you are done.",
      button: "Add reading",
      sms: "{clinic_name}: Time for the home reading of {patient_name}. Add it in the app.",
    },
    ta: {
      subject: "வீட்டில் அளவிடும் நேரம்",
      body: "{patient_name} அவர்களின் {reading} இப்போது பார்க்க மருத்துவர் கேட்டுள்ளார். அளந்த பிறகு செயலியில் சேர்க்கவும்.",
      button: "அளவைச் சேர்க்க",
      sms: "{clinic_name}: {patient_name} வீட்டில் அளவிடும் நேரம். செயலியில் சேர்க்கவும்.",
    },
  },
  prescription_added: {
    category: "pharmacy",
    variables: ["patient_name", "doctor_name", "date", "clinic_name"],
    en: {
      subject: "New prescription for {patient_name}",
      body: "{doctor_name} added a prescription for {patient_name} on {date}. You can read and download it in the app.",
      button: "View prescription",
      sms: "{clinic_name}: A new prescription for {patient_name} is in the app: {link}",
    },
    ta: {
      subject: "{patient_name} அவர்களுக்கு புதிய மருந்துச் சீட்டு",
      body: "{doctor_name} {date} அன்று {patient_name} அவர்களுக்கு மருந்துச் சீட்டு சேர்த்துள்ளார். செயலியில் பார்த்துப் பதிவிறக்கலாம்.",
      button: "மருந்துச் சீட்டைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} புதிய மருந்துச் சீட்டு: {link}",
    },
  },
  report_uploaded: {
    category: "laboratory",
    variables: ["patient_name", "report_name", "date", "clinic_name"],
    en: {
      subject: "A new report is ready for {patient_name}",
      body: "The clinic added “{report_name}” to the record of {patient_name}. You can open it in the app.",
      button: "View report",
      sms: "{clinic_name}: A new report for {patient_name} is in the app: {link}",
    },
    ta: {
      subject: "{patient_name} அவர்களின் புதிய அறிக்கை தயார்",
      body: "{patient_name} அவர்களின் பதிவில் “{report_name}” சேர்க்கப்பட்டுள்ளது. செயலியில் திறக்கலாம்.",
      button: "அறிக்கையைப் பார்க்க",
      sms: "{clinic_name}: {patient_name} புதிய அறிக்கை: {link}",
    },
  },
  welcome: {
    category: "system",
    variables: ["patient_name", "patient_id", "clinic_name"],
    en: {
      subject: "Welcome to {clinic_name}",
      body: "The patient account for {patient_name} is ready. The patient ID is {patient_id}; please quote it when you call or visit.\nIn the app you can book visits, see prescriptions and reports, and get medicine reminders.",
      button: "Open the app",
      sms: "Welcome to {clinic_name}. Patient ID: {patient_id}. Open the app: {link}",
    },
    ta: {
      subject: "{clinic_name} உங்களை வரவேற்கிறது",
      body: "{patient_name} அவர்களின் கணக்கு தயார். நோயாளர் எண்: {patient_id}; அழைக்கும்போது அல்லது வரும்போது இதைக் கூறுங்கள்.\nசெயலியில் சந்திப்பு பதிவு, மருந்துச் சீட்டு, அறிக்கைகள், மருந்து நினைவூட்டல் அனைத்தும் உள்ளன.",
      button: "செயலியைத் திறக்க",
      sms: "{clinic_name} வரவேற்கிறது. நோயாளர் எண்: {patient_id}. {link}",
    },
  },
  otp: {
    category: "security",
    variables: ["code", "minutes", "clinic_name"],
    en: {
      subject: "Your code is {code}",
      body: "Your {clinic_name} code is {code}. It works for {minutes} minutes.\nNever share this code. Our staff will not ask for it.",
      button: "",
      sms: "{code} is your {clinic_name} code. Valid for {minutes} minutes. Do not share it.",
    },
    ta: {
      subject: "உங்கள் குறியீடு {code}",
      body: "உங்கள் {clinic_name} குறியீடு {code}. {minutes} நிமிடங்கள் மட்டும் செல்லும்.\nஇதை யாரிடமும் பகிர வேண்டாம்.",
      button: "",
      sms: "{code} - {clinic_name} குறியீடு. {minutes} நிமிடம் செல்லும். பகிர வேண்டாம்.",
    },
  },
  birthday: {
    category: "system",
    variables: ["patient_name", "clinic_name"],
    en: {
      subject: "Happy birthday, {patient_name}!",
      body: "Everyone at {clinic_name} wishes {patient_name} a happy birthday and a healthy year ahead.",
      button: "",
      sms: "{clinic_name} wishes {patient_name} a happy birthday and a healthy year ahead!",
    },
    ta: {
      subject: "பிறந்தநாள் வாழ்த்துகள், {patient_name}!",
      body: "{patient_name} அவர்களுக்கு {clinic_name} சார்பாக இனிய பிறந்தநாள் வாழ்த்துகள். ஆரோக்கியமாக வாழ்க!",
      button: "",
      sms: "{patient_name}, இனிய பிறந்தநாள் வாழ்த்துகள்! - {clinic_name}",
    },
  },
  yearly_checkup: {
    category: "follow_up",
    variables: ["patient_name", "clinic_name"],
    en: {
      subject: "Time for a yearly check-up",
      body: "It has been a year since {patient_name} last visited us. A short yearly check-up helps find problems early.",
      button: "Book a check-up",
      sms: "{clinic_name}: It is a year since {patient_name} last visited. Book a check-up: {link}",
    },
    ta: {
      subject: "ஆண்டுப் பரிசோதனை நேரம்",
      body: "{patient_name} கடைசியாக வந்து ஓராண்டு ஆகிறது. ஆண்டுப் பரிசோதனை பிரச்சினைகளை முன்கூட்டியே கண்டறிய உதவும்.",
      button: "பரிசோதனை பதிவு செய்ய",
      sms: "{clinic_name}: {patient_name} ஆண்டுப் பரிசோதனை நேரம். பதிவு: {link}",
    },
  },
  visit_feedback: {
    category: "follow_up",
    variables: ["patient_name", "doctor_name", "date", "clinic_name"],
    en: {
      subject: "How was your visit?",
      body: "Thank you for visiting us on {date}. Please tell us how the visit of {patient_name} with {doctor_name} went. It takes less than a minute.",
      button: "Rate the visit",
      sms: "{clinic_name}: How was the visit on {date}? Tell us: {link}",
    },
    ta: {
      subject: "உங்கள் வருகை எப்படி இருந்தது?",
      body: "{date} அன்று வந்ததற்கு நன்றி. {doctor_name} உடனான {patient_name} அவர்களின் வருகை எப்படி இருந்தது என்று சொல்லுங்கள். ஒரு நிமிடம் போதும்.",
      button: "கருத்து சொல்ல",
      sms: "{clinic_name}: {date} வருகை எப்படி இருந்தது? {link}",
    },
  },
  payment_receipt: {
    category: "administrative",
    variables: ["patient_name", "amount", "receipt_number", "date", "clinic_name"],
    en: {
      subject: "Receipt {receipt_number}",
      body: "We received {amount} for {patient_name} on {date}. Receipt number: {receipt_number}. You can download the receipt in the app.",
      button: "View receipt",
      sms: "{clinic_name}: Received {amount} on {date}. Receipt {receipt_number}. {link}",
    },
    ta: {
      subject: "ரசீது {receipt_number}",
      body: "{date} அன்று {patient_name} சார்பாக {amount} பெறப்பட்டது. ரசீது எண்: {receipt_number}. செயலியில் பதிவிறக்கலாம்.",
      button: "ரசீதைப் பார்க்க",
      sms: "{clinic_name}: {amount} பெறப்பட்டது. ரசீது {receipt_number}. {link}",
    },
  },
  announcement: {
    category: "administrative",
    variables: ["title", "message", "patient_name", "clinic_name"],
    en: { subject: "{title}", body: "{message}", button: "Open the app", sms: "{clinic_name}: {message}" },
    ta: { subject: "{title}", body: "{message}", button: "செயலியைத் திறக்க", sms: "{clinic_name}: {message}" },
  },
};

/** One table row per code, channel and language. */
export function templateRows() {
  const rows = [];
  for (const [templateCode, item] of Object.entries(MESSAGE_TEMPLATES)) {
    for (const language of ["en", "ta"]) {
      const text = item[language];
      const base = { templateCode, category: item.category, language, variables: item.variables, activeStatus: true, version: 1, providerTemplateId: "" };
      rows.push({ ...base, channel: "email", subject: text.subject, body: text.body, buttonLabel: text.button });
      rows.push({ ...base, channel: "whatsapp", subject: text.subject, body: text.body, buttonLabel: "" });
      rows.push({ ...base, channel: "sms", subject: "", body: text.sms, buttonLabel: "" });
      // Codes are never shown in the app itself.
      if (templateCode !== "otp") rows.push({ ...base, channel: "in_app", subject: text.subject, body: text.body, buttonLabel: "" });
    }
  }
  return rows;
}
