import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const MOCK_URL = pathToFileURL(path.join(TESTS_DIR, "scripting.mock.ts")).href;

const EXT_CANDIDATES = [".ts", ".tsx", "/index.ts", "/index.tsx"];

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "scripting") {
    return { url: MOCK_URL, shortCircuit: true };
  }
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : TESTS_DIR;
    const base = path.resolve(path.dirname(parentPath), specifier);
    for (const ext of ["", ...EXT_CANDIDATES]) {
      const candidate = base + ext;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        if (candidate.endsWith(".tsx") && !parentPath.startsWith(TESTS_DIR)) {
          return { url: MOCK_URL, shortCircuit: true };
        }
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }
  }
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".ts") && !url.includes("/tests/")) {
    let source = fs.readFileSync(fileURLToPath(url), "utf8");
    // Patch un-annotated type imports (`Pkg`, `Snapshot`) so Node native TS stripping drops them.
    source = source.replace(
      /import\s*\{([^}]+)\}(\s*from\s*["'][^"']*model["'])/g,
      (_, body, tail) =>
        `import {${body.replace(/(?<!\btype\s+)\b(Pkg|Snapshot)\b/g, "type $1")}}${tail}`,
    );
    return { format: "module-typescript", source, shortCircuit: true };
  }
  return nextLoad(url, context);
}
