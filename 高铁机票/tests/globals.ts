const storage = new Map<string, any>()
const keychain = new Map<string, string>()
const files = new Map<string, string>()
const binaryFiles = new Map<string, any>()
const dirs = new Set<string>(["/mock", "/mock/appgroup"])

let fetchHandler: (url: string, init?: any) => any = async () => ({
  status: 404,
  body: JSON.stringify({ error: "unmocked fetch" }),
})
let archivePassJson: any = null
let calendarEvents: any[] = []
let calendarList: any[] = []

export function setMockFetch(handler: typeof fetchHandler): void {
  fetchHandler = handler
}

export function setMockArchivePass(pass: any): void {
  archivePassJson = pass
}

export function setMockCalendarEvents(events: any[]): void {
  calendarEvents = events
}

export function setMockCalendars(calendars: any[]): void {
  calendarList = calendars
}

export function setMockFile(path: string, content = ""): void {
  const normalized = normalizePath(path)
  const slash = normalized.lastIndexOf("/")
  if (slash > 0) dirs.add(normalized.slice(0, slash))
  files.set(normalized, content)
}

export function resetTestState(): void {
  storage.clear()
  keychain.clear()
  files.clear()
  binaryFiles.clear()
  dirs.clear()
  dirs.add("/mock")
  dirs.add("/mock/appgroup")
  archivePassJson = null
  calendarEvents = []
  calendarList = []
  fetchHandler = async () => ({ status: 404, body: JSON.stringify({ error: "unmocked fetch" }) })
}

function normalizePath(value: string): string {
  return String(value || "").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\/$/, "") || "/"
}

class MockData {
  buffer: Buffer
  constructor(buffer: Buffer) { this.buffer = buffer }
  get size() { return this.buffer.length }
  static fromRawString(value: string): MockData { return new MockData(Buffer.from(String(value ?? ""), "utf8")) }
  static fromBase64String(value: string): MockData | null {
    try { return new MockData(Buffer.from(String(value), "base64")) } catch { return null }
  }
  static combine(list: MockData[]): MockData {
    return new MockData(Buffer.concat(list.map(item => item.buffer)))
  }
  toDecodedString(): string { return this.buffer.toString("utf8") }
  toRawString(): string { return this.buffer.toString("utf8") }
  toBase64String(): string { return this.buffer.toString("base64") }
  toUint8Array(): Uint8Array { return new Uint8Array(this.buffer) }
  toHexString(): string { return this.buffer.toString("hex") }
}

export function installGlobals(): void {
  const g = globalThis as any
  g.Storage = {
    get(key: string) { return storage.has(key) ? storage.get(key) : null },
    set(key: string, value: any) { storage.set(key, value); return true },
    remove(key: string) { storage.delete(key) },
    contains(key: string) { return storage.has(key) },
  }
  g.Keychain = {
    get(key: string) { return keychain.has(key) ? keychain.get(key)! : null },
    set(key: string, value: string) { keychain.set(key, String(value)); return true },
    remove(key: string) { keychain.delete(key); return true },
    contains(key: string) { return keychain.has(key) },
  }
  g.FileManager = {
    appGroupDocumentsDirectory: "/mock/appgroup",
    existsSync(path: string) { return files.has(normalizePath(path)) || binaryFiles.has(normalizePath(path)) || dirs.has(normalizePath(path)) },
    createDirectorySync(path: string, recursive = false) {
      const normalized = normalizePath(path)
      dirs.add(normalized)
      if (recursive) {
        const parts = normalized.split("/").filter(Boolean)
        let current = ""
        for (const part of parts) { current += `/${part}`; dirs.add(current) }
      }
    },
    readAsStringSync(path: string) {
      const value = files.get(normalizePath(path))
      if (value === undefined) throw new Error("ENOENT")
      return value
    },
    writeAsStringSync(path: string, value: string) {
      const normalized = normalizePath(path)
      const slash = normalized.lastIndexOf("/")
      if (slash > 0) dirs.add(normalized.slice(0, slash))
      files.set(normalized, String(value))
    },
    readAsDataSync(path: string) {
      const value = binaryFiles.get(normalizePath(path))
      if (value === undefined) throw new Error("ENOENT")
      return value
    },
    writeAsDataSync(path: string, value: any) {
      const normalized = normalizePath(path)
      const slash = normalized.lastIndexOf("/")
      if (slash > 0) dirs.add(normalized.slice(0, slash))
      binaryFiles.set(normalized, value)
    },
    removeSync(path: string) {
      const normalized = normalizePath(path)
      files.delete(normalized)
      binaryFiles.delete(normalized)
    },
  }
  g.Data = MockData
  g.UIImage = {
    fromFile(path: string) {
      const normalized = normalizePath(path)
      return binaryFiles.has(normalized) ? { path: normalized, mockImage: true } : null
    },
  }
  g.Archive = {
    openForMode(_path: string, _mode: string) {
      return {
        contains(name: string) { return name === "pass.json" && archivePassJson !== null },
        extractSync(name: string, consumer: (chunk: any) => void) {
          if (name !== "pass.json" || archivePassJson === null) throw new Error("missing pass.json")
          consumer(MockData.fromRawString(JSON.stringify(archivePassJson)))
        },
      }
    },
  }
  g.DocumentPicker = {
    async pickFiles() { return ["/mock/test.pkpass"] },
    stopAcessingSecurityScopedResources() { },
  }
  g.Calendar = {
    async presentChooser() { return [] },
    async forEvents() { return calendarList },
  }
  g.CalendarEvent = {
    async getAll() { return calendarEvents },
  }
  g.Script = {
    env: "index",
    hasFullAccess() { return true },
    async requestAccess() { return ["calendar"] },
    exit() { },
  }
  g.Widget = { reloadAll() { } }
  g.fetch = async (url: string, init?: any) => {
    const result = await fetchHandler(String(url), init)
    const status = Number(result?.status ?? 200)
    const text = result?.text !== undefined
      ? String(result.text)
      : result?.body !== undefined
        ? (typeof result.body === "string" ? result.body : JSON.stringify(result.body))
        : ""
    const headerMap = new Map<string, string>()
    for (const [key, value] of Object.entries(result?.headers ?? {})) headerMap.set(String(key).toLowerCase(), String(value))
    return {
      status,
      ok: status >= 200 && status < 300,
      url: result?.url ?? String(url),
      cookies: result?.cookies ?? [],
      headers: {
        get(name: string) { return headerMap.get(String(name).toLowerCase()) ?? null },
      },
      async text() { return text },
      async json() { return JSON.parse(text) },
    }
  }
}
