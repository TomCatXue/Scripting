import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "scripting") {
    const mock = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "scripting.mock.ts")
    return { url: pathToFileURL(mock).href, shortCircuit: true }
  }
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const parent = context.parentURL ? fileURLToPath(context.parentURL) : process.cwd()
    const base = path.resolve(path.dirname(parent), specifier)
    for (const ext of EXTENSIONS) {
      const candidate = base + ext
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true }
      }
    }
  }
  return nextResolve(specifier, context)
}
