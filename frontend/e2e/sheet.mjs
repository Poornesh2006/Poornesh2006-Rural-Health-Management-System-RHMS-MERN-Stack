/* Puts several screenshots side by side: node e2e/sheet.mjs out.png height a.png b.png ... */
import sharp from "sharp";

const [out, height, ...files] = process.argv.slice(2);
const parts = [];
let left = 0;
for (const file of files) {
  const image = sharp(file);
  const { width, height: full } = await image.metadata();
  const crop = await image.extract({ left: 0, top: 0, width, height: Math.min(full, Number(height)) }).toBuffer();
  parts.push({ input: crop, left, top: 0 });
  left += width + 16;
}
await sharp({ create: { width: left, height: Number(height), channels: 3, background: "#888" } }).composite(parts).png().toFile(out);
