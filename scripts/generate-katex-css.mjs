// Generates lib/katex-email-css.generated.ts from the pinned katex package's
// katex.min.css, with font URLs rewritten to the same-origin copies served
// from /katex/fonts (see public/katex/fonts).
//
// A generated TS module instead of a css?raw import: katex's "exports" map
// hides the .css subpath, and Vite/Turbopack disagree on ?raw over .css.
//
// Regenerate after upgrading katex:
//   node scripts/generate-katex-css.mjs
/* eslint-disable no-undef -- node script run outside the app's browser globals */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const source = resolve(root, "node_modules/katex/dist/katex.min.css");
const target = resolve(root, "lib/katex-email-css.generated.ts");

const css = readFileSync(source, "utf8").replace(/url\(fonts\//g, "url(/katex/fonts/)");

const header = [
  "GENERATED FILE — lib/katex-email-css.generated.ts",
  "",
  "Produced by scripts/generate-katex-css.mjs from katex (pinned by",
  "package-lock.json), with font URLs rewritten to the same-origin copies",
  "served from /katex/fonts. Do not edit by hand; regenerate instead.",
];

writeFileSync(
  target,
  `${header.map((l) => `// ${l}`).join("\n")}\n\nexport const KATEX_EMAIL_CSS = ${JSON.stringify(css)};\n`,
);
console.log(`wrote ${target} (${(css.length / 1024).toFixed(1)} KiB)`);