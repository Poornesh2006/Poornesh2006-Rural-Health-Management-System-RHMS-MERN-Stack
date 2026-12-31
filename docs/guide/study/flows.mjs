/*
 * The step-by-step diagrams. The same data draws the still picture in the
 * guide (every step numbered) and the short film (one step at a time).
 */
import { icon } from "../art.mjs";

const C = { rose: "#be3a5b", teal: "#0f766e", blue: "#1d4ed8", violet: "#6d28d9", amber: "#b45309", slate: "#475569" };
const SOFT = { rose: "#fce9ee", teal: "#e6f4f2", blue: "#e8effd", violet: "#f0e9fd", amber: "#fdf1dd", slate: "#eef2f5" };
const W = 290, H = 132;

/** node: [x, y, icon, colour, title, line]. step: [from, to, label on the arrow, caption]. */
export const FLOWS = {
  "system-flow": {
    title: "How a visit becomes a reminder",
    height: 760,
    nodes: {
      app: [20, 40, "screen", "rose", "App (React)", "Doctor's screen"],
      api: [655, 40, "server", "blue", "Backend (Express)", "Rules and checks"],
      db: [1290, 40, "database", "violet", "Database", "MongoDB"],
      job: [1290, 314, "clock", "amber", "Reminder job", "Looks every minute"],
      queue: [655, 314, "chat", "teal", "Message queue", "message_logs"],
      email: [655, 588, "mail", "blue", "Email (Brevo)", "Connected"],
      sms: [1290, 588, "phone", "slate", "SMS / WhatsApp", "Not connected yet"],
      patient: [20, 588, "user", "rose", "Patient", "Email, bell, phone"],
    },
    steps: [
      ["app", "api", "1  Finish visit", "The doctor presses Finish visit. The app sends the details to the backend."],
      ["api", "api", "2  Check", "The backend checks the login, the role and every value before it does anything."],
      ["api", "db", "3  Save", "The visit, prescription, medicine plan and every dose time are saved in the database."],
      ["api", "app", "4  Done", "The backend answers. The screen changes at once."],
      ["job", "db", "5  What is due?", "Every minute the reminder job asks the database which reminders are due now."],
      ["job", "queue", "6  Queue it", "For each due reminder it writes one message in the queue, in English or Tamil."],
      ["queue", "email", "7  Send", "The queue gives the message to the email service. If it fails, it tries again."],
      ["queue", "sms", "8  SMS", "SMS and WhatsApp use the same road. No SMS company is connected yet, so these rows say not sent."],
      ["email", "patient", "9  Delivered", "The patient reads it. The email service reports back, and the log says delivered."],
    ],
  },
  "login-flow": {
    title: "What happens when you sign in",
    height: 500,
    nodes: {
      app: [20, 40, "phone", "rose", "App", "Sign-in page"],
      api: [655, 40, "server", "blue", "Backend", "auth.service.js"],
      db: [1290, 40, "database", "violet", "Database", "users"],
      guard: [655, 328, "shield", "amber", "requireAuth", "Runs on each request"],
      role: [1290, 328, "lock", "teal", "requireRoles", "Is this role allowed?"],
    },
    steps: [
      ["app", "api", "1  Email + password", "You type an email, phone number or patient ID, and a password."],
      ["api", "db", "2  Find the user", "The backend looks for the account in the users collection."],
      ["api", "api", "3  bcrypt", "It compares the password with the saved hash. The real password is never stored."],
      ["api", "app", "4  Two tokens", "The app gets an access token (short life) and a refresh token (long life)."],
      ["app", "guard", "5  Next request", "Every later request carries the access token. requireAuth checks its signature."],
      ["guard", "db", "6  Still active?", "It also asks the database: is the account active, and is this session still open?"],
      ["guard", "role", "7  Right role?", "requireRoles compares the role. A wrong role gets 403, Access denied."],
    ],
  },
  "reminder-life": {
    title: "The life of one reminder",
    height: 790,
    nodes: {
      plan: [20, 40, "calendar", "blue", "1. Plan", "Is anything due?"],
      row: [655, 40, "database", "violet", "Reminder row", "status: pending"],
      claim: [1290, 40, "lock", "amber", "2. Claim", "status: processing"],
      check: [1290, 314, "search", "teal", "3. Still needed?", "Visit moved? Dose taken?"],
      skip: [655, 314, "alert", "slate", "Skipped", "The reason is saved"],
      send: [1290, 588, "chat", "blue", "4. Send", "App, push, email, SMS"],
      done: [655, 588, "check", "teal", "Sent", "Shown in the log"],
    },
    steps: [
      ["plan", "row", "6 PM, day before", "At 6 PM on the day before a visit, the job writes one reminder row."],
      ["plan", "row", "Same key: ignored", "Each row has a unique key. A second try to write the same reminder is refused."],
      ["row", "claim", "Take one", "The job claims the row in one step, so two servers can never send it twice."],
      ["claim", "check", "Look again", "It checks once more: was the visit moved, or the dose already taken?"],
      ["check", "skip", "Not needed", "If it is no longer needed, the row is marked skipped, with the reason."],
      ["check", "send", "Needed", "If it is still needed, it goes out by the ways the patient chose."],
      ["send", "send", "Error? 3 tries", "If sending fails, it waits 1 minute, then 5 minutes: three tries in all. After that an admin can press Retry."],
      ["send", "done", "It worked", "When it works, the row says sent, and the log shows the time and the way it was sent."],
    ],
  },
  "offline-sync": {
    title: "Working without internet",
    height: 500,
    nodes: {
      form: [20, 40, "user", "rose", "Register patient", "No internet"],
      sw: [20, 328, "download", "slate", "Service worker", "Keeps the app files"],
      idb: [655, 40, "database", "amber", "IndexedDB", "Storage in the browser"],
      api: [1290, 40, "server", "blue", "Backend", "POST /patients"],
      db: [1290, 328, "database", "violet", "MongoDB", "patients"],
    },
    steps: [
      ["sw", "form", "1  App opens", "The service worker saved the app's files earlier, so the app opens without internet."],
      ["form", "idb", "2  Keep it here", "Pressing Save puts the form in IndexedDB, a small database inside the browser."],
      ["idb", "idb", "3  Waiting", "It waits there, even if the browser is closed. The app shows how many changes are waiting."],
      ["idb", "api", "4  Online again", "When the internet is back, the app sends each waiting change, one by one."],
      ["api", "db", "5  Save", "The backend checks it like any other request and saves the patient."],
      ["api", "idb", "6  Remove", "After a good answer, the waiting copy is removed from the browser."],
    ],
  },
  "slot-clash": {
    title: "Two people, one time slot",
    height: 500,
    nodes: {
      a: [20, 40, "phone", "teal", "Patient A", "Wants 10:00"],
      b: [20, 328, "phone", "rose", "Patient B", "Wants 10:00"],
      api: [655, 184, "server", "blue", "Backend", "Makes a slotKey"],
      db: [1290, 184, "database", "violet", "appointments", "slotKey is unique"],
    },
    steps: [
      ["a", "api", "1  Book 10:00", "Patient A and Patient B press Book for the same doctor and time, at the same moment."],
      ["b", "api", "1  Book 10:00", "Both requests reach the backend. Both see the time as free."],
      ["api", "db", "2  Save both", "Each booking has a slotKey: doctor, date and time joined together."],
      ["db", "api", "3  Only one fits", "The database has a unique index on slotKey. It saves the first and refuses the second."],
      ["api", "a", "4  Booked", "Patient A gets: Appointment booked."],
      ["api", "b", "4  409: taken", "Patient B gets: Sorry, that time was just booked. Please pick another."],
    ],
  },
};

const centre = ([x, y]) => [x + W / 2, y + H / 2];
/** Where a line from the middle of a box leaves the box. */
function edge(node, towards, gap = 8) {
  const [cx, cy] = centre(node);
  const dx = towards[0] - cx, dy = towards[1] - cy;
  const k = Math.min((W / 2 + gap) / Math.abs(dx || 1e-9), (H / 2 + gap) / Math.abs(dy || 1e-9));
  return [cx + dx * k, cy + dy * k];
}
const width = (text) => text.length * 13.2 + 34;

/** `at`: the step being shown (film) or null (every step, for the page). `part`: 0 to 1 along the arrow. */
export function flowSvg(name, { at = null, part = 1 } = {}) {
  const flow = FLOWS[name];
  const pairs = new Map();
  flow.steps.forEach(([from, to], index) => {
    const key = [from, to].sort().join("-");
    pairs.set(key, [...(pairs.get(key) || []), index]);
  });
  let lines = "", labels = "", dot = "", loop = "";
  flow.steps.forEach(([from, to, label], index) => {
    const now = at === index;
    if (at !== null && index > at) return;
    const colour = C[flow.nodes[from][3]];
    const faint = at !== null && !now ? 0.32 : 1;
    if (from === to) {
      const [cx, y] = [centre(flow.nodes[from])[0], flow.nodes[from][1] + H];
      labels += `<g opacity="${faint}"><rect x="${cx - width(label) / 2}" y="${y + 12}" width="${width(label)}" height="42" rx="21" fill="${colour}"/><text x="${cx}" y="${y + 41}" text-anchor="middle" class="fl">${label}</text></g>`;
      if (now) loop = from;
      return;
    }
    const group = pairs.get([from, to].sort().join("-"));
    const shift = (group.indexOf(index) - (group.length - 1) / 2) * 56;
    const a = centre(flow.nodes[from]), b = centre(flow.nodes[to]);
    const flat = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]);
    const move = ([x, y]) => (flat ? [x, y + shift] : [x + shift * 2.6, y]);
    let [p, q] = [edge(flow.nodes[from], b), edge(flow.nodes[to], a)].map(move);
    const long = now ? part : 1;
    const tip = [p[0] + (q[0] - p[0]) * long, p[1] + (q[1] - p[1]) * long];
    lines += `<path d="M${p.map(Math.round).join(" ")}L${tip.map(Math.round).join(" ")}" stroke="${colour}" stroke-width="${now ? 6 : 4}" opacity="${faint}" marker-end="url(#m-${flow.nodes[from][3]})" fill="none"/>`;
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    labels += `<g opacity="${now ? Math.min(1, part * 2) : faint}"><rect x="${mid[0] - width(label) / 2}" y="${mid[1] - 21}" width="${width(label)}" height="42" rx="21" fill="#fff" stroke="${colour}" stroke-width="2.5"/><text x="${mid[0]}" y="${mid[1] + 8}" text-anchor="middle" class="ft" fill="${colour}">${label}</text></g>`;
    if (now && part < 1) dot = `<circle cx="${tip[0]}" cy="${tip[1]}" r="17" fill="#f59e0b" stroke="#fff" stroke-width="5"/>`;
  });
  const busy = at === null ? [] : flow.steps[at].slice(0, 2);
  const boxes = Object.entries(flow.nodes).map(([key, [x, y, picture, colour, title, text]]) => {
    const on = busy.includes(key);
    const glow = on || loop === key ? `<rect x="${x - 9}" y="${y - 9}" width="${W + 18}" height="${H + 18}" rx="27" fill="none" stroke="#f59e0b" stroke-width="6"/>` : "";
    return `<g opacity="${at === null || on ? 1 : 0.6}">${glow}<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="20" fill="${SOFT[colour]}" stroke="${C[colour]}" stroke-width="3.5"/><g transform="translate(${x + W / 2 - 20} ${y + 11})" color="${C[colour]}">${icon(picture, 40)}</g><text x="${x + W / 2}" y="${y + 83}" text-anchor="middle" class="fn">${title}</text><text x="${x + W / 2}" y="${y + 113}" text-anchor="middle" class="fs">${text}</text></g>`;
  }).join("");
  const tips = Object.entries(C).map(([key, colour]) => `<marker id="m-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.4" markerHeight="4.4" orient="auto"><path d="M0 0l10 5-10 5z" fill="${colour}"/></marker>`).join("");
  return `<svg class="flowchart" viewBox="0 0 1600 ${flow.height}" role="img" aria-label="${flow.title}"><defs>${tips}</defs>${lines}${boxes}${labels}${dot}</svg>`;
}
