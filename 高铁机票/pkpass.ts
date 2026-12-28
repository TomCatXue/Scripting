import { extractFlightNo, extractRailNo } from "./calendar"
import { formatFromPass, saveTripCode, tripCodeKey, type StoredTripCode } from "./codes"
import { airportCodeOf, airlineOf, normalizeTripCode, tripDedupeKey, type Trip } from "./model"
import { loadTrips, syncSnapshot, upsertTrip } from "./store"

declare const Archive: any
declare const Data: any
declare const DocumentPicker: any

export interface PkPassField {
  key?: string
  label?: string
  value?: any
  section?: string
}

export interface ParsedPkPass {
  trip: Trip
  code: StoredTripCode
  passLabel: string
}

function asText(value: any): string {
  if (value === undefined || value === null) return ""
  if (typeof value === "string") return value.trim()
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  try { return JSON.stringify(value) } catch { return String(value) }
}

function flattenFields(pass: any): PkPassField[] {
  const sections = ["boardingPass", "eventTicket", "generic", "storeCard", "coupon"]
  const buckets = ["headerFields", "primaryFields", "secondaryFields", "auxiliaryFields", "backFields"]
  const fields: PkPassField[] = []
  for (const section of sections) {
    const data = pass?.[section]
    if (!data || typeof data !== "object") continue
    for (const bucket of buckets) {
      if (!Array.isArray(data[bucket])) continue
      for (const field of data[bucket]) {
        if (field && typeof field === "object") fields.push({ ...field, section })
      }
    }
  }
  return fields
}

function fieldText(field: PkPassField): string {
  return asText(field.value)
}

function fieldLabel(field: PkPassField): string {
  return `${field.key ?? ""} ${field.label ?? ""}`.trim()
}

function findField(fields: PkPassField[], pattern: RegExp): PkPassField | undefined {
  return fields.find(field => pattern.test(fieldLabel(field)) && fieldText(field))
}

function looksLikeDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}|^\d{1,2}[:：]\d{2}|\d{4}年\d{1,2}月/.test(String(value ?? "").trim())
}

function findPlaceField(fields: PkPassField[], pattern: RegExp): PkPassField | undefined {
  return fields.find(field => pattern.test(fieldLabel(field)) && fieldText(field) && !looksLikeDate(fieldText(field)))
}

function parsePassDate(value: string, fallback?: Date): Date | null {
  if (!value) return fallback ?? null
  const parsed = new Date(value)
  if (Number.isFinite(parsed.getTime())) return parsed
  const time = value.match(/(\d{1,2})[:：](\d{1,2})/)
  if (!time) return fallback ?? null
  const date = new Date(fallback ?? Date.now())
  date.setHours(Number(time[1]), Number(time[2]), 0, 0)
  return date
}

function hashText(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function parsePkPassJson(pass: any, now = Date.now()): ParsedPkPass {
  if (!pass || typeof pass !== "object") throw new Error("登机牌文件格式不正确")
  const fields = flattenFields(pass)
  const context = [pass.description, pass.logoText, pass.organizationName, ...fields.map(field => `${fieldLabel(field)} ${fieldText(field)}`)]
    .filter(Boolean)
    .join("\n")
  const barcodeRaw = Array.isArray(pass.barcodes) && pass.barcodes.length
    ? pass.barcodes[0]
    : pass.barcode
  const message = asText(barcodeRaw?.message)
  if (!message) throw new Error("登机牌里没有可用的条码")
  const format = formatFromPass(String(barcodeRaw?.format ?? ""))
  const altText = asText(barcodeRaw?.altText) || undefined

  const flightNoRaw = fieldText(findField(fields, /flight|航班|carrier|承运/i) ?? {}) || extractFlightNo(context)
  const railNoRaw = extractRailNo(context)
  const isRail = !!railNoRaw && !flightNoRaw
  const kind = isRail ? "rail" as const : "flight" as const
  const code = normalizeTripCode(isRail ? railNoRaw : flightNoRaw, kind)
  const departDateField = fields.find(field => /depart|departure|起飞|出发时间/i.test(fieldLabel(field)) && looksLikeDate(fieldText(field)))
  const arriveDateField = fields.find(field => /arriv|到达时间/i.test(fieldLabel(field)) && looksLikeDate(fieldText(field)))
  const fromField = findPlaceField(fields, /^(depart|origin|from|出发|起点|始发)|出发地|出发机场/i)
  const toField = findPlaceField(fields, /^(arrive|arrival|destination|to|到达|终点|目的)|目的地|到达机场/i)
  const departureRaw = fieldText(fromField ?? {})
  const arrivalRaw = fieldText(toField ?? {})
  const relevant = parsePassDate(asText(pass.relevantDate), new Date(now)) ?? new Date(now)
  const departDate = parsePassDate(fieldText(departDateField ?? fromField ?? {}), relevant)
  if (!departDate) throw new Error("登机牌里没有识别到出发时间")
  const arriveDate = parsePassDate(fieldText(arriveDateField ?? {}), undefined)
  const from = departureRaw || fieldText(findPlaceField(fields, /出发地|起点|始发地/i) ?? {})
  const to = arrivalRaw || fieldText(findPlaceField(fields, /目的地|终点|到达地/i) ?? {})
  const terminal = fieldText(findField(fields, /terminal|航站楼/i) ?? {}) || undefined
  const gate = (fieldText(findField(fields, /gate|登机口/i) ?? {}) || undefined)?.toUpperCase()
  const seat = (fieldText(findField(fields, /seat|座位/i) ?? {}) || undefined)?.toUpperCase()
  const passenger = fieldText(findField(fields, /passenger|name|乘机人|乘客|姓名/i) ?? {}) || undefined
  const bookingRef = (fieldText(findField(fields, /confirmation|booking|pnr|reservation|预订|确认号|票号/i) ?? {}) || undefined)?.toUpperCase()
  const boardingRaw = fieldText(findField(fields, /boarding\s*time|登机时间|开始登机/i) ?? {})
  const boardingAt = parsePassDate(boardingRaw, departDate)
  const passLabel = asText(pass.description) || asText(pass.logoText) || "钱包登机牌"
  const serial = asText(pass.serialNumber)
  const id = `pkpass:${serial || hashText(`${code}|${departDate.toISOString()}|${from}|${to}`)}`
  const trip: Trip = {
    id,
    kind,
    source: "pkpass",
    code,
    airline: kind === "flight" ? airlineOf(code) : undefined,
    from,
    to,
    fromCode: kind === "flight" ? airportCodeOf(from) : undefined,
    toCode: kind === "flight" ? airportCodeOf(to) : undefined,
    departAt: departDate.toISOString(),
    arriveAt: arriveDate?.toISOString(),
    terminal,
    gate,
    boardingAt: boardingAt?.toISOString(),
    seat,
    passengers: passenger ? [passenger] : undefined,
    ticketCount: 1,
    bookingRef,
    notes: passLabel,
    createdAt: now,
    updatedAt: now,
    statusText: "登机牌已导入",
  }
  return {
    trip,
    code: {
      value: message,
      format,
      altText,
      source: "pkpass",
      importedAt: now,
      passLabel,
      serial: serial || undefined,
    },
    passLabel,
  }
}

export async function parsePkPassFile(path: string, now = Date.now()): Promise<ParsedPkPass> {
  const clean = String(path ?? "").replace(/^file:\/\//i, "")
  if (!/\.pkpass$/i.test(clean)) throw new Error("请选择 .pkpass 登机牌文件")
  if (!FileManager.existsSync(clean)) throw new Error("找不到所选登机牌文件")
  let archive: any
  try {
    archive = Archive.openForMode(clean, "read")
    if (!archive.contains("pass.json")) throw new Error("这个 .pkpass 文件缺少 pass.json")
    const chunks: any[] = []
    archive.extractSync("pass.json", (chunk: any) => chunks.push(chunk))
    if (!chunks.length) throw new Error("无法读取登机牌内容")
    const data = chunks.length === 1 ? chunks[0] : Data.combine(chunks)
    const text = String(data.toDecodedString("utf8") ?? "")
    return parsePkPassJson(JSON.parse(text), now)
  } catch (error) {
    if (/登机牌|pass\.json/.test(String((error as Error)?.message ?? error))) throw error
    throw new Error(`无法读取 .pkpass：${String((error as Error)?.message ?? error)}`)
  }
}

export async function pickPkPassFile(): Promise<string | null> {
  const paths = await DocumentPicker.pickFiles({
    types: ["com.apple.pkpass", "public.data"],
    shouldShowFileExtensions: true,
  })
  const list = Array.isArray(paths) ? paths : []
  return list.find((path: string) => /\.pkpass$/i.test(path)) ?? list[0] ?? null
}

export async function importPkPassToStore(path: string, now = Date.now()): Promise<{ trip: Trip; parsed: ParsedPkPass }> {
  const parsed = await parsePkPassFile(path, now)
  const existing = loadTrips().find(trip => tripDedupeKey(trip) === tripDedupeKey(parsed.trip))
  const trip: Trip = existing
    ? {
        ...existing,
        ...parsed.trip,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: now,
        notes: existing.notes || parsed.trip.notes,
      }
    : parsed.trip
  upsertTrip(trip)
  saveTripCode(tripCodeKey(trip), parsed.code)
  syncSnapshot(undefined, now)
  return { trip, parsed }
}
