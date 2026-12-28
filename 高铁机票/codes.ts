import { tripDedupeKey, type Trip } from "./model"

export type CodeFormat = "qr" | "code128" | "pdf417" | "aztec" | "unsupported"

export interface StoredTripCode {
  value: string
  format: CodeFormat
  /** 官方接口直接签发的图片二维码（例如 12306 行程信息提示） */
  imageBase64?: string
  altText?: string
  source: "manual" | "pkpass" | "12306"
  importedAt: number
  passLabel?: string
  serial?: string
  notice?: string
}

const CODES_KEY = "trippal.codes.v1"

function keychain(): any | null {
  try { return (globalThis as any).Keychain ?? null } catch { return null }
}

export function tripCodeKey(trip: Pick<Trip, "id" | "kind" | "code" | "departAt">): string {
  return tripDedupeKey(trip)
}

export function loadCodeMap(): Record<string, StoredTripCode> {
  try {
    const raw = keychain()?.get(CODES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(String(raw))
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function saveCodeMap(map: Record<string, StoredTripCode>): boolean {
  try {
    return keychain()?.set(CODES_KEY, JSON.stringify(map), {
      accessibility: "first_unlock_this_device",
    }) !== false
  } catch {
    return false
  }
}

export function getTripCode(key: string): StoredTripCode | null {
  return loadCodeMap()[key] ?? null
}

export function getCodeForTrip(trip: Trip): StoredTripCode | null {
  return getTripCode(tripCodeKey(trip))
}

export function hasTripCode(trip: Trip): boolean {
  const code = getCodeForTrip(trip)
  return !!code && (!!code.value || !!code.imageBase64)
}

export function saveTripCode(key: string, code: StoredTripCode): boolean {
  const map = loadCodeMap()
  map[key] = code
  return saveCodeMap(map)
}

export function removeTripCode(key: string): boolean {
  const map = loadCodeMap()
  if (!(key in map)) return true
  delete map[key]
  return saveCodeMap(map)
}

export function clearTripCodes(): boolean {
  return saveCodeMap({})
}

export function cleanupExpiredCodes(trips: Trip[], now = Date.now()): number {
  const map = loadCodeMap()
  const liveKeys = new Set(trips.map(tripCodeKey))
  let changed = 0
  for (const [key, code] of Object.entries(map)) {
    const trip = trips.find(item => tripCodeKey(item) === key)
    const reference = trip ? new Date(trip.arriveAt || trip.departAt).getTime() : NaN
    const expired = Number.isFinite(reference)
      ? now > reference + 24 * 60 * 60_000
      : now - Number(code.importedAt || 0) > 7 * 24 * 60 * 60_000
    if (!liveKeys.has(key) || expired) {
      delete map[key]
      changed++
    }
  }
  if (changed) saveCodeMap(map)
  return changed
}

export function formatFromPass(format: string): CodeFormat {
  const value = String(format ?? "").toLowerCase()
  if (value.includes("qr")) return "qr"
  if (value.includes("code128")) return "code128"
  if (value.includes("pdf417")) return "pdf417"
  if (value.includes("aztec")) return "aztec"
  return "unsupported"
}

export function codeFormatLabel(format: CodeFormat): string {
  switch (format) {
    case "qr": return "二维码"
    case "code128": return "Code 128"
    case "pdf417": return "PDF417"
    case "aztec": return "Aztec"
    default: return "其他条码"
  }
}
