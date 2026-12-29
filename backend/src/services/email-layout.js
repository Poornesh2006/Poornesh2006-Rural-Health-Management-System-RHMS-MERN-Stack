import { env } from "../config/env.js";
import { translate } from "../utils/i18n.js";

/*
 * The clinic's email design. Built from tables with inline styles because
 * Outlook ignores most modern CSS; Gmail, Apple Mail and phones show the same
 * layout. Every value from the database is escaped.
 */

const COLOURS = { primary: "#0f766e", canvas: "#f1f5f6", card: "#ffffff", text: "#0f172a", soft: "#475569", line: "#e2e8ec" };
const FONT = "font-family:Inter,'Noto Sans Tamil','Nirmala UI','Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

export const escapeHtml = (text = "") =>
  String(text).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

/** Only web links to our own app may appear in the button. */
const safeUrl = (url = "") => (/^https?:\/\//i.test(url) ? escapeHtml(url) : "");

function button(label, url) {
  const href = safeUrl(url);
  if (!label || !href) return "";
  const text = escapeHtml(label);
  return `
  <tr><td style="padding:8px 32px 8px 32px;" align="left">
    <!--[if mso]>
    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${href}" style="height:48px;v-text-anchor:middle;width:260px;" arcsize="17%" stroke="f" fillcolor="${COLOURS.primary}">
      <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${text}</center>
    </v:roundrect>
    <![endif]-->
    <!--[if !mso]><!-- -->
    <a href="${href}" class="btn" style="${FONT}display:inline-block;background-color:${COLOURS.primary};color:#ffffff;font-size:16px;font-weight:700;line-height:20px;text-align:center;text-decoration:none;padding:14px 28px;border-radius:8px;">${text}</a>
    <!--<![endif]-->
  </td></tr>`;
}

/** Returns { html, text } for one message. */
export function renderEmail({ language = "en", subject, greetingName = "", body, buttonLabel = "", buttonUrl = "", optOutUrl = "", clinic }) {
  const greeting = greetingName ? translate(language, "email.greeting", { name: greetingName }) : "";
  const paragraphs = String(body).split(/\n+/).filter(Boolean);
  const footer = [clinic.name, clinic.address, clinic.contactPhone ? `${translate(language, "email.phone")}: ${clinic.contactPhone}` : ""].filter(Boolean);
  const logo = `${env.frontendUrl.replace(/\/$/, "")}/icons/icon-192.png`;
  const preheader = escapeHtml(paragraphs[0] || "").slice(0, 140);
  const stop = safeUrl(optOutUrl);

  const html = `<!doctype html>
<html lang="${language}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
  @media only screen and (max-width:600px){ .card{width:100%!important} .pad{padding-left:20px!important;padding-right:20px!important} .btn{display:block!important} }
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLOURS.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${COLOURS.canvas};">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOURS.canvas};">
<tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" class="card" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:560px;background-color:${COLOURS.card};border:1px solid ${COLOURS.line};border-radius:12px;">
  <tr><td class="pad" style="padding:24px 32px 16px 32px;border-bottom:1px solid ${COLOURS.line};">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="padding-right:12px;"><img src="${escapeHtml(logo)}" width="40" height="40" alt="" style="display:block;border:0;border-radius:8px;"></td>
      <td style="${FONT}font-size:17px;font-weight:700;color:${COLOURS.primary};line-height:22px;">${escapeHtml(clinic.name)}</td>
    </tr></table>
  </td></tr>
  <tr><td class="pad" style="${FONT}padding:24px 32px 4px 32px;font-size:22px;line-height:30px;font-weight:700;color:${COLOURS.text};">${escapeHtml(subject)}</td></tr>
  <tr><td class="pad" style="${FONT}padding:8px 32px 8px 32px;font-size:16px;line-height:26px;color:${COLOURS.text};">
    ${greeting ? `<p style="margin:0 0 12px 0;">${escapeHtml(greeting)}</p>` : ""}
    ${paragraphs.map((line) => `<p style="margin:0 0 12px 0;">${escapeHtml(line)}</p>`).join("\n    ")}
  </td></tr>${button(buttonLabel, buttonUrl)}
  <tr><td style="padding:12px 0;font-size:0;line-height:0;">&nbsp;</td></tr>
  </table>
  <table role="presentation" class="card" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:560px;">
  <tr><td class="pad" align="center" style="${FONT}padding:16px 32px;font-size:13px;line-height:20px;color:${COLOURS.soft};">
    ${footer.map(escapeHtml).join("<br>")}
    ${stop ? `<br><br>${escapeHtml(translate(language, "email.why"))}<br><a href="${stop}" style="color:${COLOURS.primary};text-decoration:underline;">${escapeHtml(translate(language, "email.optOut"))}</a>` : ""}
  </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    greeting,
    paragraphs.join("\n\n"),
    buttonLabel && buttonUrl ? `${buttonLabel}: ${buttonUrl}` : "",
    footer.join("\n"),
    stop ? `${translate(language, "email.optOut")}: ${optOutUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { html, text };
}
