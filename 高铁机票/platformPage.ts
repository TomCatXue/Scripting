import { extractFlightNo, extractRailNo } from "./calendar"
import { parseImportedText } from "./importText"
import { mergeTrips, normalizeTripCode, sortTrips, tripDedupeKey, type Trip, type TripSource } from "./model"

function hashText(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function plainText(raw: string): string {
  return String(raw ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim()
}

/**
 * 从官方行程页可见文本/HTML 中做保守识别：
 * 只有同一窗口里同时存在有效日期、路线与航班/车次时才生成行程。
 * 不根据页内订单号猜测日期，识别不完整时宁可返回空列表。
 */
export function parsePlatformPageText(raw: string, source: TripSource, now = Date.now()): Trip[] {
  const text = plainText(raw)
  if (!text) return []
  const codes: Array<{ code: string; index: number; kind: "flight" | "rail" }> = []
  for (const match of text.matchAll(/\b(?:[A-Z0-9]{2}\s?\d{2,4}|[GDCZTKLY]\d{1,4})\b/g)) {
    const token = String(match[0] ?? "").replace(/\s+/g, "")
    const at = match.index ?? 0
    const flight = extractFlightNo(token)
    const rail = extractRailNo(token)
    if (flight) codes.push({ code: normalizeTripCode(flight, "flight"), index: at, kind: "flight" })
    else if (rail) codes.push({ code: normalizeTripCode(rail, "rail"), index: at, kind: "rail" })
  }
  const unique = new Map<string, { code: string; index: number; kind: "flight" | "rail" }>()
  for (const item of codes) {
    const key = `${item.kind}:${item.code}:${Math.floor(item.index / 120)}`
    if (!unique.has(key)) unique.set(key, item)
  }
  const trips: Trip[] = []
  for (const item of unique.values()) {
    const start = Math.max(0, item.index - 260)
    const end = Math.min(text.length, item.index + 560)
    const window = text.slice(start, end)
    const parsed = parseImportedText(window, now)
    if (!parsed || !parsed.code || parsed.kind !== item.kind || parsed.code !== item.code) continue
    trips.push({
      ...parsed,
      id: `${source}:${hashText(`${item.code}|${parsed.departAt}|${parsed.from}|${parsed.to}`)}`,
      source,
      notes: "从官方行程页读取，请核对日期和路线",
      statusText: "网页读取，请核对",
      updatedAt: now,
    })
  }
  if (trips.length > 1) {
    const byKey = new Map<string, Trip>()
    for (const trip of trips) {
      const key = tripDedupeKey(trip)
      if (!byKey.has(key)) byKey.set(key, trip)
    }
    return sortTrips([...byKey.values()], now)
  }
  return trips
}

export function mergePlatformTrips(existing: Trip[], source: TripSource, incoming: Trip[]): Trip[] {
  return mergeTrips(existing.filter(trip => trip.source !== source), incoming)
}
