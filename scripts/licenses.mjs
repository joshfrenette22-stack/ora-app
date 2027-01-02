// Gathers the licenses of the fonts and software the website hands to a reader's phone,
// into src/data/licenses.json for the Credits page. Read from the installed copies:
//   node scripts/licenses.mjs          write the file (after any package is added or updated)
//   node scripts/licenses.mjs --check  only say whether it is up to date
// The phone app adds its own on top (mobile/scripts/credits-pages.mjs).

import { readFileSync, writeFileSync } from "node:fs";

const at = (path) => new URL(`../${path}`, import.meta.url);
const pkg = (name) => `node_modules/${name}`;

/** What it is, whose license, and the packages it covers. */
const LIST = [
  ["EB Garamond and Uncial Antiqua", "SIL Open Font License 1.1", "scripts/notices/fonts.txt"],
  ["Next.js", "MIT License", `${pkg("next")}/license.md`, ["next"]],
  ["React", "MIT License", `${pkg("react")}/LICENSE`, ["react", "react-dom"]],
  ["Supabase", "MIT License", `${pkg("@supabase/supabase-js")}/LICENSE`, ["@supabase/supabase-js", "@supabase/functions-js", "@supabase/postgrest-js", "@supabase/realtime-js", "@supabase/storage-js"]],
  ["Supabase Auth", "MIT License", `${pkg("@supabase/auth-js")}/LICENSE`, ["@supabase/auth-js"]],
  ["Phoenix", "MIT License", `${pkg("@supabase/phoenix")}/LICENSE.md`, ["@supabase/phoenix"]],
  ["iceberg-js", "MIT License", `${pkg("iceberg-js")}/LICENSE`, ["iceberg-js"]],
  ["Lucide icons", "ISC License", `${pkg("lucide-react")}/LICENSE`, ["lucide-react"]],
  ["SWC helpers", "Apache License 2.0", `${pkg("@swc/helpers")}/LICENSE`, ["@swc/helpers"]],
  ["tslib", "0BSD License", `${pkg("tslib")}/LICENSE.txt`, ["tslib"]],
  ["core-js", "MIT License", "scripts/notices/core-js.txt"],
  ["web-vitals", "Apache License 2.0", `${pkg("next/dist/compiled/web-vitals")}/LICENSE`],
  ["buffer", "MIT License", `${pkg("next/dist/compiled/buffer")}/LICENSE`],
  ["process", "MIT License", `${pkg("next/dist/compiled/process")}/LICENSE`],
  ["Tailwind CSS", "MIT License", `${pkg("tailwindcss")}/LICENSE`, ["tailwindcss"]],
  ["romcal", "MIT License", `${pkg("romcal")}/LICENSE`, ["romcal"]],
  ["Lodash", "MIT License", `${pkg("lodash")}/LICENSE`, ["lodash"]],
  ["Moment.js", "MIT License", `${pkg("moment")}/LICENSE`, ["moment"]],
];

const made = JSON.stringify(LIST.map(([name, kind, path]) => ({ name, kind, text: readFileSync(at(path), "utf8").replace(/\r/g, "").trim() })), null, 1) + "\n";

// A package added later must be named above, or be one that never reaches a reader.
const wanted = Object.keys(JSON.parse(readFileSync(at("package.json"), "utf8")).dependencies);
const named = new Set(LIST.flatMap(([, , , packages = []]) => packages));
const missing = wanted.filter((name) => !named.has(name));
if (missing.length) throw Error(`Add the license of ${missing.join(", ")} to scripts/licenses.mjs`);

const file = at("src/data/licenses.json");
if (process.argv.includes("--check")) {
  if (readFileSync(file, "utf8") !== made) throw Error("Run: node scripts/licenses.mjs");
  console.log(`OK: the credits hold ${LIST.length} licenses, as installed.`);
} else {
  writeFileSync(file, made);
  console.log(`Wrote ${LIST.length} licenses.`);
}
