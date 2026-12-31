/*
 * Films the step-by-step diagrams of flows.mjs (needs no running app).
 *   FFMPEG=path/to/ffmpeg node docs/guide/study/diagrams.mjs [name ...]
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { logo } from "../art.mjs";
import { ROOT, VIDEO } from "../settings.mjs";
import { FLOWS, flowSvg } from "./flows.mjs";

const FPS = 12, MOVE = 11, HOLD = 27; // pictures: arrow drawing, then time to read
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const OUT = join(ROOT, "docs/walkthroughs");
const only = process.argv.slice(2);
const font = (weight) => `@font-face{font-family:Inter;font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join(ROOT, `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`)).toString("base64")})}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(`<style>${font(400)}${font(600)}${font(700)}*{box-sizing:border-box;margin:0}body{width:1600px;height:900px;font-family:Inter;background:#f5f7f8;color:#0f172a;overflow:hidden}
header{height:172px;background:linear-gradient(120deg,#0b4f4a,#14a89a);color:#fff;padding:22px 44px}h1{font-size:32px;display:flex;gap:14px;align-items:center}p{font-size:27px;line-height:1.32;margin-top:10px;max-width:1500px}
#dots{position:absolute;right:44px;top:36px;display:flex;gap:8px}#dots i{width:30px;height:7px;border-radius:9px;background:#ffffff44}#dots i.on{background:#fff}
main{height:728px;display:grid;place-items:center}svg.flowchart{width:1560px;max-height:716px}.fn{font:700 27px Inter;fill:#0f172a}.fs{font:400 21px Inter;fill:#475569}.ft{font:600 22px Inter}.fl{font:600 22px Inter;fill:#fff}</style><header><h1>${logo(40)}<span></span></h1><p></p><div id="dots"></div></header><main></main>`);
for (const [name, flow] of Object.entries(FLOWS)) {
  if (only.length && !only.includes(name)) continue;
  const folder = join(VIDEO, name);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  let list = "";
  const keep = async (file, svg, seconds, step) => {
    await page.evaluate(([markup, title, words, number, total]) => {
      document.querySelector("main").innerHTML = markup;
      document.querySelector("h1 span").textContent = title;
      document.querySelector("p").textContent = words;
      document.getElementById("dots").innerHTML = Array.from({ length: total }, (_, index) => `<i class="${index <= number ? "on" : ""}"></i>`).join("");
    }, [svg, flow.title, flow.steps[step][3], step, flow.steps.length]);
    writeFileSync(join(folder, file), await page.screenshot({ type: "jpeg", quality: 92 }));
    list += `file '${file}'\nduration ${seconds.toFixed(4)}\n`;
  };
  for (let step = 0; step < flow.steps.length; step += 1) {
    const moving = flow.steps[step][0] !== flow.steps[step][1];
    for (let frame = 1; moving && frame < MOVE; frame += 1) {
      const t = frame / MOVE;
      await keep(`${step}-${String(frame).padStart(2, "0")}.jpg`, flowSvg(name, { at: step, part: t * t * (3 - 2 * t) }), 1 / FPS, step);
    }
    await keep(`${step}-end.jpg`, flowSvg(name, { at: step, part: 1 }), (HOLD + flow.steps[step][3].length / 6) / FPS, step);
  }
  const last = flow.steps.length - 1;
  await keep("all.jpg", flowSvg(name), 2, last);
  writeFileSync(join(folder, "list.txt"), `${list}file 'all.jpg'\n`);
  const mp4 = join(OUT, `${name}.mp4`);
  const run = (...args) => execFileSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { cwd: folder });
  run("-f", "concat", "-safe", "0", "-i", "list.txt", "-vf", "fps=24,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-movflags", "+faststart", mp4);
  run("-i", mp4, "-vf", "fps=8,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", join(OUT, `${name}.gif`));
  writeFileSync(join(folder, "poster.jpg"), readFileSync(join(folder, "all.jpg")));
  console.log(name, Math.round(statSync(mp4).size / 1024), "KB mp4", Math.round(statSync(join(OUT, `${name}.gif`)).size / 1024), "KB gif");
}
await browser.close();
