/* Icons and illustrations drawn for the guide. */
const T = "#0f766e";
const paths = {
  heart: '<path d="M20.8 5.6a5.4 5.4 0 0 0-7.7 0L12 6.7l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7l1.1 1.1L12 22l7.7-7.6 1.1-1.1a5.4 5.4 0 0 0 0-7.7z"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><path d="M3 10h18M8 2v4M16 2v4M8 14h3M8 17.5h6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 20a2 2 0 0 1-3.4 0"/>',
  pill: '<rect x="1.8" y="7.5" width="20.4" height="9" rx="4.5" transform="rotate(-45 12 12)"/><path d="m8.8 8.8 6.4 6.4"/>',
  family: '<circle cx="8" cy="7" r="3.2"/><circle cx="17" cy="9" r="2.5"/><path d="M2 21v-2.5a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5V21M16.5 14.5A4.5 4.5 0 0 1 22 18.8V21"/>',
  chart: '<path d="M3 3v18h18"/><path d="m6.5 15 4-5 3.5 3 5.5-7"/>',
  language: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c3 3 4 6 4 9.5s-1 6.5-4 9.5c-3-3-4-6-4-9.5s1-6.5 4-9.5z"/>',
  file: '<path d="M14 2H6.5A2.5 2.5 0 0 0 4 4.5v15A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5V8zM14 2v6h6M8 13h8M8 17h5"/>',
  timeline: '<path d="M6 3v18"/><circle cx="6" cy="6" r="2.2"/><circle cx="6" cy="12.5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><path d="M11.5 6H21M11.5 12.5H19M11.5 19H21"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v3M17.5 21H21M14 21v-1"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M8 21h8M12 17v4M7 8.5h4M7 12h7"/>',
  stethoscope: '<path d="M5 2.5H3.5V9a5 5 0 0 0 10 0V2.5H12M8.5 14v2.5a5 5 0 0 0 10 0V13"/><circle cx="18.5" cy="10.5" r="2.3"/>',
  flask: '<path d="M9 2.5h6M10 2.5V9l-6 10a2 2 0 0 0 1.8 3h12.4A2 2 0 0 0 20 19L14 9V2.5M7.5 14.5h9"/>',
  rupee: '<path d="M6 3h12M6 8h12M6 3h4.5a5 5 0 0 1 0 10H6l8.5 8.5"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="m3 6.5 9 6.5 9-6.5"/>',
  bars: '<path d="M4 21V11M10 21V4M16 21v-7M22 21H2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2.8"/><path d="M11 18.5h2"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M16.5 6.5l3 3"/>',
  shield: '<path d="M12 22s8-4 8-10.5V5l-8-3-8 3v6.5C4 18 12 22 12 22z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/>',
  lock: '<rect x="4" y="10.5" width="16" height="11" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 15v2.5"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.8 2.2"/>',
  database: '<ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3V5M3.5 12c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3"/>',
  server: '<rect x="2.5" y="3" width="19" height="7.5" rx="2"/><rect x="2.5" y="13.5" width="19" height="7.5" rx="2"/><path d="M6.5 6.7h.1M6.5 17.2h.1M11 6.7h7M11 17.2h7"/>',
  cloud: '<path d="M18 10.5h-1.2A7.5 7.5 0 1 0 9.5 20H18a4.7 4.7 0 0 0 0-9.5z"/>',
  chat: '<path d="M21 11.5a8.3 8.3 0 0 1-12 7.5L3 21l2-6a8.3 8.3 0 1 1 16-3.5z"/>',
  star: '<path d="m12 2 3 6.5 7 .8-5.2 4.8L18.2 21 12 17.5 5.8 21l1.4-6.9L2 9.3l7-.8z"/>',
  check: '<path d="m4 12.5 5.5 5.5L20.5 6.5"/>',
  bulb: '<path d="M9 18h6M10 21.5h4M8.5 15a6.5 6.5 0 1 1 7 0c-.6.5-.5 1.5-.5 3H9c0-1.5.1-2.5-.5-3z"/>',
  alert: '<path d="M12 2.5 1.5 21h21zM12 9.5v5M12 17.8h.1"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6M12 7.2h.1"/>',
  user: '<circle cx="12" cy="7.5" r="4.5"/><path d="M3.5 22a8.5 8.5 0 0 1 17 0"/>',
  desk: '<path d="M2 12h20M4 12v9M20 12v9M4 16.5h16"/><circle cx="12" cy="5" r="2.8"/><path d="M7 12a5 5 0 0 1 10 0"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  play: '<circle cx="12" cy="12" r="9.5"/><path d="m10 8 6 4-6 4z"/>',
  megaphone: '<path d="M3 10v4h4l9 5V5l-9 5zM19.5 9a4 4 0 0 1 0 6M8 14l1 6.5h3L11 16"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5.5 5.5"/>',
  moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
};
export const icon = (name, size = 24) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;

/** A person: skin, hair, clothes; drawn from the waist up around (x, y). */
const person = (x, y, { skin = "#c98b63", hair = "#1f2937", shirt = T, long = false, scale = 1, extra = "" } = {}) => `<g transform="translate(${x} ${y}) scale(${scale})">
  ${long ? `<path d="M-21-30c0-32 42-32 42 0v26h-42z" fill="${hair}"/>` : ""}
  <path d="M-34 52c0-32 12-42 34-42s34 10 34 42z" fill="${shirt}"/><path d="M-8-2h16v14a8 8 0 0 1-16 0z" fill="${skin}"/><circle cy="-20" r="18" fill="${skin}"/>
  <path d="M-19-20c-2-26 40-26 38 0-6-10-26-12-38 0z" fill="${hair}"/><circle cx="-6" cy="-19" r="1.8" fill="#111"/><circle cx="7" cy="-19" r="1.8" fill="#111"/><path d="M-5-10q5.5 5 11 0" stroke="#7a3f22" stroke-width="1.8" fill="none" stroke-linecap="round"/>${extra}</g>`;
const coat = '<path d="M-34 52c0-32 12-42 24-42l10 16 10-16c12 0 24 10 24 42z" fill="#fff"/><path d="M-9 12c-6 22 6 26 9 26s12-6 8-26" stroke="#334155" stroke-width="2.5" fill="none"/><circle cx="0" cy="40" r="4" fill="#94a3b8"/>';
const phone = (x, y, inside, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})"><rect width="76" height="148" rx="13" fill="#0f172a"/><rect x="5" y="6" width="66" height="136" rx="9" fill="#fff"/>${inside}</g>`;
const plus = (x, y, size, color) => `<path d="M${x - size / 6} ${y - size / 2}h${size / 3}v${size / 3}h${size / 3}v${size / 3}h-${size / 3}v${size / 3}h-${size / 3}v-${size / 3}h-${size / 3}v-${size / 3}h${size / 3}z" fill="${color}"/>`;
const leaf = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v-46" stroke="#15803d" stroke-width="3"/><path d="M0-14c-20 0-24-16-22-24 14 0 22 8 22 24zM0-26c18 0 22-16 20-24-14 0-20 10-20 24z" fill="#22a06b"/></g>`;
const palm = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0c4-34 0-60-6-84" stroke="#8a5a36" stroke-width="7" fill="none"/><path d="M-6-84c-26-18-44-4-50 10 18-8 34-8 50-10zM-6-84c-14-28-36-28-46-20 20 2 34 8 46 20zM-6-84c26-20 46-6 50 8-18-8-32-8-50-8zM-6-84c10-28 32-32 44-22-20 2-32 10-44 22zM-6-84c-14 14-16 32-10 44 4-18 8-28 10-44z" fill="#159a6c"/></g>`;

const scenes = {
  village: `<circle cx="330" cy="58" r="30" fill="#fbbf24"/><path d="M0 190c60-50 130-40 190-20s130 0 210-30v100H0z" fill="#bfe8d6"/><path d="M0 214c90-24 260-24 400 0v26H0z" fill="#86d1ae"/>
    <rect x="118" y="104" width="164" height="106" rx="4" fill="#fff"/><path d="M106 106 200 58l94 48z" fill="${T}"/><rect x="186" y="156" width="30" height="54" fill="#0b4f4a"/>${[134, 238].map((x) => `<rect x="${x}" y="132" width="30" height="26" rx="3" fill="#a7dcf0"/>`).join("")}<circle cx="200" cy="96" r="19" fill="#fff"/>${plus(200, 96, 24, "#dc2626")}
    ${palm(60, 214, 1)}${palm(346, 216, 0.85)}${person(92, 196, { shirt: "#e0637c", long: true, scale: 0.62 })}${person(306, 198, { shirt: "#f59e0b", scale: 0.62 })}`,
  roles: `${person(58, 130, { shirt: "#e0637c", long: true, scale: 1.05 })}${person(150, 130, { extra: coat, scale: 1.05, skin: "#b97a52" })}${person(244, 130, { shirt: "#f59e0b", long: true, scale: 1.05, skin: "#d49a72" })}${person(338, 130, { shirt: "#7c3aed", scale: 1.05, skin: "#a96f49" })}<rect y="184" width="400" height="10" rx="5" fill="#99d8cf"/>`,
  book: `${phone(60, 40, `<rect x="5" y="6" width="66" height="30" rx="9" fill="${T}"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<rect x="${13 + (n % 3) * 18}" y="${46 + Math.floor(n / 3) * 20}" width="14" height="14" rx="4" fill="${n === 4 ? "#f97316" : "#d6ece9"}"/>`).join("")}<rect x="13" y="112" width="50" height="16" rx="6" fill="${T}"/>`, 1.1)}${person(280, 150, { shirt: "#e0637c", long: true, scale: 1.25 })}<path d="M170 86c30-30 60-22 78-6" stroke="#f97316" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round" fill="none"/>${leaf(368, 216, 1)}`,
  care: `<rect x="40" y="172" width="320" height="12" rx="6" fill="#b45309"/><rect x="60" y="184" width="10" height="40" fill="#92400e"/><rect x="330" y="184" width="10" height="40" fill="#92400e"/>${person(126, 122, { extra: coat, scale: 1.15 })}${person(278, 122, { shirt: "#e0637c", long: true, scale: 1.15 })}<rect x="180" y="146" width="44" height="26" rx="3" fill="#fff" stroke="#cbd5dc" stroke-width="2"/><path d="M187 154h28M187 161h18" stroke="${T}" stroke-width="3" stroke-linecap="round"/><circle cx="200" cy="52" r="26" fill="#fff"/>${plus(200, 52, 32, "#dc2626")}`,
  messages: `${phone(162, 36, `<circle cx="38" cy="50" r="18" fill="#fef3c7"/><path d="M38 38a9 9 0 0 1 9 9c0 9 3 10 3 10H26s3-1 3-10a9 9 0 0 1 9-9zM35 60a3 3 0 0 0 6 0z" fill="#d97706"/><rect x="14" y="80" width="48" height="8" rx="4" fill="#d6ece9"/><rect x="14" y="94" width="36" height="8" rx="4" fill="#d6ece9"/><rect x="14" y="114" width="48" height="16" rx="6" fill="${T}"/>`, 1.1)}<g transform="translate(40 66)"><rect width="92" height="62" rx="8" fill="#fff" stroke="#93c5fd" stroke-width="3"/><path d="m4 8 42 30L88 8" stroke="#2563eb" stroke-width="4" fill="none"/></g><g transform="translate(276 54)"><path d="M10 0h76a10 10 0 0 1 10 10v34a10 10 0 0 1-10 10H34L16 70V54h-6A10 10 0 0 1 0 44V10A10 10 0 0 1 10 0z" fill="#22a06b"/><path d="M16 18h62M16 32h42" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g><path d="M136 160c-30 26-64 20-80 6M262 160c30 26 64 20 80 6" stroke="#f97316" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round" fill="none"/>`,
  devices: `<rect x="36" y="44" width="216" height="138" rx="10" fill="#0f172a"/><rect x="45" y="53" width="198" height="120" rx="4" fill="#fff"/><rect x="45" y="53" width="42" height="120" fill="#d6ece9"/><path d="M98 150V120M118 150V98M138 150v-38M158 150V84M178 150v-56" stroke="${T}" stroke-width="12"/><path d="M16 182h256l-12 16H28z" fill="#475569"/><rect x="246" y="82" width="86" height="120" rx="9" fill="#1e293b"/><rect x="252" y="89" width="74" height="106" rx="4" fill="#e6f4f2"/><rect x="260" y="98" width="58" height="22" rx="4" fill="${T}"/><rect x="260" y="127" width="58" height="9" rx="4" fill="#fff"/><rect x="260" y="142" width="58" height="9" rx="4" fill="#fff"/>${phone(326, 104, `<rect x="5" y="6" width="66" height="34" rx="9" fill="#f97316"/><rect x="13" y="54" width="50" height="12" rx="4" fill="#d6ece9"/><rect x="13" y="74" width="50" height="12" rx="4" fill="#d6ece9"/>`, 0.7)}`,
  timeline: `<path d="M20 190C90 190 90 130 160 130s70-60 140-60h80" stroke="#99d8cf" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M20 190C90 190 90 130 160 130s70-60 140-60h80" stroke="#fff" stroke-width="3" stroke-dasharray="10 12" fill="none"/>${[[40, 188, "#2563eb"], [160, 130, "#f59e0b"], [262, 78, "#e0637c"], [366, 70, T]].map(([x, y, c]) => `<path d="M${x} ${y}c-22-26-22-52 0-52s22 26 0 52z" fill="${c}"/><circle cx="${x}" cy="${y - 34}" r="7" fill="#fff"/>`).join("")}`,
  technology: `<g transform="translate(40 66)"><rect width="96" height="116" rx="10" fill="#134e4a"/>${[14, 48, 82].map((y) => `<rect x="12" y="${y}" width="72" height="22" rx="5" fill="#2dd4bf"/><circle cx="22" cy="${y + 11}" r="4" fill="#fff"/>`).join("")}</g><g transform="translate(262 74)"><path d="M0 14v76c0 9 22 16 48 16s48-7 48-16V14z" fill="#2563eb"/><ellipse cx="48" cy="14" rx="48" ry="16" fill="#93c5fd"/><path d="M0 40c0 9 22 16 48 16s48-7 48-16M0 66c0 9 22 16 48 16s48-7 48-16" stroke="#fff" stroke-width="3" fill="none"/></g><path d="M146 104h106M252 144H146" stroke="#f97316" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/><path d="M174 42a22 22 0 0 1 42-10 18 18 0 0 1 24 18 15 15 0 0 1-8 28h-60a18 18 0 0 1 2-36z" fill="#fff" stroke="#99d8cf" stroke-width="4"/>`,
  shield: `<path d="M200 20c34 20 64 24 88 24v64c0 58-46 90-88 108-42-18-88-50-88-108V44c24 0 54-4 88-24z" fill="${T}"/><path d="M200 38c28 15 52 19 72 20v50c0 48-36 74-72 90z" fill="#14a89a"/><rect x="168" y="102" width="64" height="52" rx="8" fill="#fff"/><path d="M180 102V88a20 20 0 0 1 40 0v14" stroke="#fff" stroke-width="9" fill="none"/><circle cx="200" cy="124" r="7" fill="${T}"/><path d="M200 126v14" stroke="${T}" stroke-width="6" stroke-linecap="round"/>${leaf(70, 214, 1.2)}${leaf(334, 214, 1.1)}`,
  results: `<rect x="60" y="150" width="70" height="60" rx="6" fill="#93c5fd"/><rect x="165" y="104" width="70" height="106" rx="6" fill="${T}"/><rect x="270" y="128" width="70" height="82" rx="6" fill="#f59e0b"/><path d="M172 24h56v30a28 28 0 0 1-56 0z" fill="#fbbf24"/><path d="M172 32h-16c0 22 8 28 20 28M228 32h16c0 22-8 28-20 28" stroke="#fbbf24" stroke-width="7" fill="none"/><path d="M200 80v14M182 98h36" stroke="#d97706" stroke-width="8" stroke-linecap="round"/>`,
  future: `<path d="M200 22c40 30 48 80 30 130h-60c-18-50-10-100 30-130z" fill="#fff" stroke="${T}" stroke-width="5"/><circle cx="200" cy="84" r="16" fill="#a7dcf0" stroke="${T}" stroke-width="5"/><path d="M168 116l-30 38 34-6zM232 116l30 38-34-6z" fill="#e0637c"/><path d="M182 156h36l-18 54z" fill="#f59e0b"/><circle cx="80" cy="70" r="5" fill="#f59e0b"/><circle cx="320" cy="50" r="6" fill="${T}"/><circle cx="350" cy="130" r="4" fill="#e0637c"/><circle cx="54" cy="150" r="6" fill="#2563eb"/>`,
  questions: `<path d="M60 40h150a18 18 0 0 1 18 18v64a18 18 0 0 1-18 18h-80l-34 32v-32H60a18 18 0 0 1-18-18V58a18 18 0 0 1 18-18z" fill="${T}"/><text x="135" y="118" font-size="78" font-weight="700" text-anchor="middle" fill="#fff" font-family="Inter">?</text><path d="M250 100h96a16 16 0 0 1 16 16v48a16 16 0 0 1-16 16h-10v28l-30-28h-56a16 16 0 0 1-16-16v-48a16 16 0 0 1 16-16z" fill="#f59e0b"/><path d="M262 130h72M262 150h48" stroke="#fff" stroke-width="8" stroke-linecap="round"/>`,
};
export const scene = (name) => `<svg class="scene" viewBox="0 0 400 240" role="img" aria-label="Illustration">${scenes[name]}</svg>`;

/** The app's own logo. */
export const logo = (size = 40) => `<svg width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><rect width="256" height="256" rx="56" fill="${T}"/><path d="M128 208C70 170 42 138 42 101c0-27 20-47 46-47 17 0 31 8 40 22 9-14 23-22 40-22 26 0 46 20 46 47 0 37-28 69-86 107Z" fill="#fff"/><path d="M116 88h24v24h24v24h-24v24h-24v-24H92v-24h24Z" fill="${T}"/></svg>`;
