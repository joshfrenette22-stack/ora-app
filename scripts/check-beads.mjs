// Checks the prayers said on beads: every step is there, and on each page the half that
// the people answer is found in the words, so that it prints in bold.
// Run with: node --experimental-transform-types --import ./scripts/ts-hooks.mjs scripts/check-beads.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIVINE_MERCY_STEPS } from "../src/data/divineMercy.ts";
import { HOLY_FACE_STEPS } from "../src/data/holyFace.ts";
import { ROSARY_PRAYERS } from "../src/data/content.ts";

const words = (steps) => steps.map((s) => s.lines.map((l) => l.text).join(" "));
const answers = (page) => JSON.parse(readFileSync(new URL(`../src/app/${page}/page.tsx`, import.meta.url), "utf8").match(/const ANSWERS = (\[.*?\]);/)[1]);

const mercy = words(DIVINE_MERCY_STEPS);
const said = (start) => mercy.filter((t) => t.startsWith(start)).length;
assert.equal(DIVINE_MERCY_STEPS.length, 4 + 5 * 11 + 3 + 1);
assert.deepEqual([said("Eternal Father"), said("For the sake"), said("Holy God"), said("Jesus, I trust")], [5, 50, 3, 1]);
for (const a of answers("divine-mercy")) assert.ok(mercy.some((t) => t.includes(a)), `The chaplet never says “${a}”`);
for (const t of mercy.filter((t) => /^(Eternal|For the|Holy God)/.test(t))) assert.ok(answers("divine-mercy").some((a) => t.includes(a)), `No answer in “${t}”`);

const rosary = Object.values(ROSARY_PRAYERS).join(" ");
for (const a of answers("rosary")) assert.ok(rosary.includes(a), `The Rosary never says “${a}”`);
assert.ok(HOLY_FACE_STEPS.length > 30);
console.log(`OK: ${DIVINE_MERCY_STEPS.length} steps of the Divine Mercy Chaplet, and every answer is found.`);
