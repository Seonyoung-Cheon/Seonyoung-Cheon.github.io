#!/usr/bin/env node
import { loadContent } from "../src/content-loader.js";
import { validateContent } from "./lib/validate-content.js";

const loaded = loadContent();
const { errors, warnings } = validateContent(loaded);

for (const w of warnings) console.warn(`⚠  ${w}`);
for (const e of errors) console.error(`✖  ${e}`);

if (errors.length > 0) {
  console.error(`\nValidation failed: ${errors.length} error(s), ${warnings.length} warning(s).`);
  process.exit(1);
}
console.log(`✔  Content is valid (${warnings.length} warning(s)).`);
