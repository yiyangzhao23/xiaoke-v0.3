// Lets Node import TypeScript, also a Node that was built without it (as some
// Linux distributions do): node --import ./checks/lib/typescript.mjs FILE
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "rolldown/utils";

if (!process.features.typescript)
  registerHooks({
    load(url, context, next) {
      if (!url.startsWith("file:") || !url.endsWith(".ts"))
        return next(url, context);
      const file = fileURLToPath(url);
      const { code, errors } = transformSync(file, readFileSync(file, "utf8"));
      if (errors.length) throw errors[0];
      return { format: "module", shortCircuit: true, source: code };
    },
  });
