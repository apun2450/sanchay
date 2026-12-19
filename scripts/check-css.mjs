// Post-build guard (ported from Aarogya): fail if a Tailwind utility generated for the vendored
// Vyrn components shares a class name with Sanchay's own CSS. Utilities sit in a higher cascade
// layer, so a collision would silently restyle Sanchay's interface.
import { readdirSync, readFileSync } from "node:fs";

const ALLOWED = new Set(["sr-only"]); // identical intent in both
const file = readdirSync("dist/assets").find((f) => /\.css$/.test(f));
if (!file) {
  console.error("check-css: no CSS in dist/assets; run vite build first");
  process.exit(1);
}
const css = readFileSync(`dist/assets/${file}`, "utf8");
const own = new Set([...readFileSync("src/styles.css", "utf8").matchAll(/\.([a-zA-Z_-][\w-]*)/g)].map((m) => m[1]));
const start = css.indexOf("@layer utilities{");
if (start < 0) {
  console.error("check-css: no utilities layer found");
  process.exit(1);
}
// Only the utilities block itself: match braces to find where the layer ends.
let depth = 0, end = start;
for (let i = css.indexOf("{", start); i < css.length; i++) {
  if (css[i] === "{") depth++;
  else if (css[i] === "}" && --depth === 0) { end = i; break; }
}
const util = new Set([...css.slice(start, end).matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\/g, "")));
const clash = [...util].filter((s) => own.has(s) && !ALLOWED.has(s));
if (clash.length) {
  console.error(`check-css: Tailwind utilities collide with Sanchay classes: ${clash.join(", ")}`);
  process.exit(1);
}
console.log(`check-css: ok (${util.size} utility selectors, no collisions)`);
