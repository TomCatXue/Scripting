import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url))
const MOCK_URL = pathToFileURL(path.join(TESTS_DIR, "scripting.mock.ts")).href
const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "scripting") {
    return { url: MOCK_URL, shortCircuit: true }
  }
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : TESTS_DIR
    const base = path.resolve(path.dirname(parentPath), specifier)
    for (const ext of EXTENSIONS) {
      const candidate = base + ext
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true }
      }
    }
  }
  return nextResolve(specifier, context)
}
