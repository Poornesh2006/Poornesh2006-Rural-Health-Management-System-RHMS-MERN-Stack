/*
 * Builds every app icon, iPhone splash screen and the link-preview picture
 * from public/icon.svg. Run after changing the logo:
 *   npm run icons -w frontend
 */
import { mkdirSync, readFileSync } from "node:fs";
import sharp from "sharp";

const TEAL = "#0f766e";
const CANVAS = "#f5f7f8";
const logo = readFileSync("public/icon.svg", "utf8");
const heart = logo.replace(/<rect[^>]*\/>/, ""); // the mark without its rounded tile
const render = (svg, size) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toBuffer();
const small = { palette: true, compressionLevel: 9 };

mkdirSync("public/icons", { recursive: true });
mkdirSync("public/splash", { recursive: true });

for (const size of [32, 192, 512]) await sharp(await render(logo, size)).png(small).toFile(`public/icons/icon-${size}.png`);

/** Square icon with no rounded corners: phones cut their own shape. */
async function square(size, markSize, file) {
  await sharp({ create: { width: size, height: size, channels: 3, background: TEAL } })
    .composite([{ input: await render(heart, markSize) }])
    .png(small)
    .toFile(`public/icons/${file}`);
}
await square(180, 160, "apple-touch-icon.png");
await square(512, 370, "maskable-512.png");

// iPhone and iPad splash screens (Android builds its own from the manifest).
for (const [width, height] of [[750, 1334], [828, 1792], [1125, 2436], [1170, 2532], [1179, 2556], [1206, 2622], [1290, 2796], [1320, 2868], [1536, 2048], [1668, 2388], [2048, 2732]]) {
  await sharp({ create: { width, height, channels: 3, background: CANVAS } })
    .composite([{ input: await render(logo, Math.round(width * 0.28)) }])
    .png(small)
    .toFile(`public/splash/${width}x${height}.png`);
}

const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#f0fdfa"/><rect width="1200" height="14" fill="${TEAL}"/>
  <text x="400" y="290" font-family="Segoe UI, Arial, sans-serif" font-size="66" font-weight="700" fill="#0f172a">Good health care,</text>
  <text x="400" y="370" font-family="Segoe UI, Arial, sans-serif" font-size="66" font-weight="700" fill="#0f172a">close to home</text>
  <text x="400" y="440" font-family="Segoe UI, Arial, sans-serif" font-size="32" fill="#475569">Book visits, get reminders, keep family records</text>
</svg>`;
await sharp(Buffer.from(card)).composite([{ input: await render(logo, 230), left: 110, top: 220 }]).png(small).toFile("public/share.png");
console.log("Icons ready");
