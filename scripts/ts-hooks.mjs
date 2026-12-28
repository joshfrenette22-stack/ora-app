// Lets plain `node` load the app's TypeScript modules, so the checks in this folder
// run without a build step: resolves the "@/" alias and extensionless imports, and
// reads JSON the way the bundler does. Used by scripts/check-lectionary.mjs.

import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/") || (/^\.\.?\//.test(specifier) && context.parentURL?.startsWith(SRC.href))) {
      const base = specifier.startsWith("@/") ? new URL(specifier.slice(2), SRC) : new URL(specifier, context.parentURL);
      for (const ext of ["", ".ts", ".tsx"]) {
        const url = new URL(base.href + ext);
        if (/\.\w+$/.test(url.pathname) && existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
      }
    }
    try {
      return next(specifier, context);
    } catch (e) {
      // The checks never parse a web page, so they don't need the HTML parser installed.
      if (specifier !== "node-html-parser") throw e;
      return { url: "data:text/javascript,export const parse = () => { throw new Error('not installed'); };", shortCircuit: true };
    }
  },
  load(url, context, next) {
    return url.endsWith(".json") ? next(url, { ...context, importAttributes: { type: "json" } }) : next(url, context);
  },
});
