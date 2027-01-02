// The Credits page on the phone: the website's own (src/app/settings/credits), with the
// licenses of what only the phone app holds, and links to it where the phone differs.
// Only the disposable Capacitor export receives these edits.
import { readFileSync, writeFileSync } from 'node:fs';

const KINDS = [[/Apache License/, 'Apache License 2.0'], [/SIL OPEN FONT/i, 'SIL Open Font License 1.1'], [/^ISC/m, 'ISC License']];
const APACHE = 'Apache License 2.0';

export function connectCredits(edit) {
  const file = 'src/data/licenses.json';
  const all = JSON.parse(readFileSync(file, 'utf8'));
  // The phone build has already gathered its native notices. Keep the ones the website lacks.
  const phone = JSON.parse(readFileSync('src/notices.json', 'utf8'));
  for (const { name, license } of phone) {
    if (all.some((one) => one.text === license)) continue;
    const kind = KINDS.find(([words]) => words.test(license))?.[1] ?? (/Permission is hereby granted/.test(license) ? 'MIT License' : 'License');
    all.push({ name, kind, text: license });
  }
  // The Galaxy app's own libraries, and the Cordova layer inside Capacitor, are all under this one.
  const apache = all.find(({ kind }) => kind === APACHE)?.text;
  if (!apache) throw Error('The Apache License is missing from the credits');
  all.push({ name: 'Apache Cordova', kind: APACHE, text: apache });
  all.push({ name: 'Galaxy · AndroidX, Firebase, Google Data Transport, Dagger and Kotlin', kind: APACHE, text: apache });
  writeFileSync(file, JSON.stringify(all));

  const info = 'src/components/MobileInfo.tsx';
  edit(info, /<button type="button" style=\{link\} onClick=\{\(\) => setDoc\("licenses"\)\}>[^<]+<\/button>/,
    '<Link href="/settings/credits" style={{ ...link, display: "inline-flex", alignItems: "center" }}>Credits and licenses</Link>');
  edit(info, 'import { createPortal } from "react-dom";', 'import { createPortal } from "react-dom";\nimport Link from "next/link";');
  // One copy of the licenses is enough.
  edit(info, 'import notices from "@/notices.json";\n', '');
  edit(info, /\{doc === "licenses" \? \([\s\S]*?\) : \(\s*(<iframe[\s\S]*?\/>)\s*\)\}/, '$1');
  edit(info, 'doc === "licenses" ? "Font and software licenses" : "Privacy and support"', '"Privacy and support"');
  edit(info, '"privacy" | "support" | "licenses" | null', '"privacy" | "support" | null');
  edit('src/app/settings/you/page.tsx', '<Link className="row" href="/settings/about">About and sources</Link>',
    '<Link className="row" href="/settings/about">About and sources</Link>\n      <Link className="row" href="/settings/credits">Credits</Link>');
}
