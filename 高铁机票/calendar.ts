import {
  FLIGHT_PREFIXES,
  airportCodeOf,
  airlineOf,
  normalizeTripCode,
  sourceFromText,
  type Trip,
  type TripKind,
} from "./model"

declare const Calendar: any
declare const CalendarEvent: any

export interface CalendarLike {
  identifier: string
  title: string
}

export interface CalendarEventLike {
  identifier?: string
  title?: string
  notes?: string | null
  location?: string | null
  url?: string | null
  startDate: Date | string
  endDate?: Date | string
  occurrenceDate?: Date | string
  lastModifiedDate?: Date | string | null
  calendar?: CalendarLike | null
}

const FLIGHT_CONTEXT = /航班|登机|机场|航空|值机|航站楼|起飞|降落|flight|airport|boarding/i
const RAIL_CONTEXT = /火车|高铁|动车|列车|铁路|检票|车厢|车站|站台|train|railway|rail/i

function asDate(value: any): Date | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null
  if (value === undefined || value === null || value === "") return null
  const parsed = new Date(value)
  return Number.isFinite(parsed.getTime()) ? parsed : null
}

function cleanPart(value: string): string {
  return value
    .replace(/^(?:从|由|出发地|起点|始发地|出发机场|出发站)[：:\s]*/i, "")
    .replace(/(?:出发|到达|目的地|终点)$/i, "")
    .replace(/\b(?:[A-Z0-9]{2}\s?\d{2,4}|[GDCZTKLY]\d{1,4})\b/gi, "")
    .replace(/\b\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?\b/g, "")
    .replace(/\b\d{1,2}:\d{2}\b/g, "")
    .replace(/[（(【\[]\s*[）)】\]]/g, "")
    .replace(/^[\s\-—–:：|]+|[\s\-—–:：|]+$/g, "")
    .trim()
}

export function extractFlightNo(text: string): string {
  const upper = String(text ?? "").toUpperCase()
  const matches = [...upper.matchAll(/(^|[^A-Z0-9])([A-Z0-9]{2})\s?(\d{2,4})(?![0-9])/g)]
  for (const match of matches) {
    const prefix = match[2]
    const number = match[3]
    if (FLIGHT_PREFIXES.has(prefix)) return `${prefix}${number}`
  }
  if (FLIGHT_CONTEXT.test(text)) {
    for (const match of matches) {
      const candidate = `${match[2]}${match[3]}`
      if (!/^[A-Z]\d/.test(candidate) || !RAIL_CONTEXT.test(text)) return candidate
    }
  }
  return ""
}

export function extractRailNo(text: string): string {
  const upper = String(text ?? "").toUpperCase()
  const matches = [...upper.matchAll(/(^|[^A-Z0-9])([GDCZTKLY]\d{1,4})(?![0-9])/g)]
  for (const match of matches) {
    const candidate = match[2]
    if (RAIL_CONTEXT.test(text) || /站|检票|车厢|座/.test(text) || candidate.length >= 3) return candidate
  }
  return ""
}

function extractLabeled(text: string, labels: string[]): string {
  const joined = labels.join("|")
  const match = text.match(new RegExp(`(?:${joined})[：:\\s]*([^\\n,，;；|]{1,30})`, "i"))
  return match ? cleanPart(match[1]) : ""
}

function routeFromTitle(title: string): { from: string; to: string } {
  const text = String(title ?? "").trim()
  const explicit = text.match(/(?:从|由)?\s*([^→\->➡—–至到飞往前往|]{2,24})\s*(?:→|->|➡|—|–|至|到|飞往|前往)\s*([^|]{2,24})/i)
  if (explicit) {
    return { from: cleanPart(explicit[1]), to: cleanPart(explicit[2]) }
  }
  if (!/\d{4}[-/.年]/.test(text) && !/\d{1,2}:\d{2}/.test(text)) {
    const hyphen = text.match(/([^|\s]{2,18})\s*[-－]\s*([^|\s]{2,18})/)
    if (hyphen) {
      const from = cleanPart(hyphen[1]), to = cleanPart(hyphen[2])
      if (from && to) return { from, to }
    }
  }
  return { from: "", to: "" }
}

function routeFromPlaces(text: string): { from: string; to: string } {
  const places = [...String(text ?? "").matchAll(/[\u4e00-\u9fa5]{2,12}(?:国际机场|机场|高铁站|火车站|站|T\d)/gi)]
    .map(match => cleanPart(match[0]))
    .filter(Boolean)
  if (places.length >= 2) return { from: places[0], to: places[1] }
  return { from: "", to: "" }
}

function parseRoute(title: string, notes: string, location: string): { from: string; to: string } {
  const labeledFrom = extractLabeled(notes, ["出发机场", "出发站", "始发地", "起点", "出发地", "from"])
  const labeledTo = extractLabeled(notes, ["到达机场", "到达站", "目的地", "终点", "到达地", "to"])
  const titled = routeFromTitle(title)
  const placed = routeFromPlaces(`${title}\n${notes}\n${location}`)
  const from = titled.from || labeledFrom || placed.from || cleanPart(location)
  const to = titled.to || labeledTo || placed.to || ""
  return { from, to }
}

function extractTerminals(text: string): { terminal?: string; arrivalTerminal?: string } {
  const matches = [...String(text ?? "").matchAll(/(?:T\s*([0-9])|([0-9])\s*号航站楼|Terminal\s*([0-9]))/gi)]
  const values = matches.map(match => `T${match[1] || match[2] || match[3]}`)
  return { terminal: values[0], arrivalTerminal: values[1] }
}

function extractTimeAt(date: Date, text: string, labels: string[]): string | undefined {
  const joined = labels.join("|")
  const match = text.match(new RegExp(`(?:${joined})[：:\\s]*(\\d{1,2})[:：时](\\d{1,2})`, "i"))
  if (!match) return undefined
  const value = new Date(date)
  value.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return value.toISOString()
}

function extractGate(text: string): string | undefined {
  const match = text.match(/(?:登机口|闸口|检票口|登机闸口|Gate)[：:\s]*([A-Za-z]?\d{1,4}[A-Za-z]?)/i)
  return match ? match[1].toUpperCase() : undefined
}

function extractSeat(text: string): string | undefined {
  const match = text.match(/(?:座位|座号|座位号|Seat)[：:\s]*([0-9]{1,3}\s?[A-Za-z])/i)
  return match ? match[1].replace(/\s+/g, "").toUpperCase() : undefined
}

function extractPassenger(text: string): string | undefined {
  const match = text.match(/(?:乘机人|乘客|旅客|Passenger)[：:\s]*([\u4e00-\u9fa5·]{2,12})/i)
  return match ? match[1] : undefined
}

function extractBookingRef(text: string): string | undefined {
  const match = text.match(/(?:预订编号|订座编号|确认号|票号|PNR|Record\s*Locator|Confirmation)[：:\s]*([A-Z0-9]{5,12})/i)
  return match ? match[1].toUpperCase() : undefined
}

function hashText(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function parseCalendarEvent(event: CalendarEventLike, now = Date.now()): Trip | null {
  if (!event) return null
  const title = String(event.title ?? "").trim()
  const notes = String(event.notes ?? "").trim()
  const location = String(event.location ?? "").trim()
  const calendarTitle = String(event.calendar?.title ?? "").trim()
  const context = [title, notes, location, calendarTitle].join("\n")
  if (!context.trim()) return null

  const flightNo = extractFlightNo(context)
  const railNo = extractRailNo(context)
  const flightHint = FLIGHT_CONTEXT.test(context)
  const railHint = RAIL_CONTEXT.test(context)
  let kind: TripKind | null = null
  let code = ""
  if (flightNo && (flightHint || !railNo)) {
    kind = "flight"
    code = normalizeTripCode(flightNo, "flight")
  } else if (railNo) {
    kind = "rail"
    code = normalizeTripCode(railNo, "rail")
  } else if (flightHint && !railHint) {
    kind = "flight"
  } else if (railHint && !flightHint) {
    kind = "rail"
  }
  if (!kind) return null

  const route = parseRoute(title, notes, location)
  if (!route.from && !route.to && !code) return null
  const start = asDate(event.startDate)
  if (!start) return null
  const end = asDate(event.endDate)
  const terminals = extractTerminals(context)
  const source = sourceFromText(context, calendarTitle)
  const occurrence = asDate(event.occurrenceDate) ?? start
  const identifier = String(event.identifier ?? hashText(`${title}|${start.toISOString()}|${code}`))
  const passenger = extractPassenger(context)
  const boardingAt = extractTimeAt(start, context, ["登机时间", "开始登机", "Boarding"])
  const gate = extractGate(context)
  const seat = extractSeat(context)
  const bookingRef = extractBookingRef(context)
  const modified = asDate(event.lastModifiedDate)?.getTime() ?? now

  return {
    id: `calendar:${identifier}:${occurrence.getTime()}`,
    kind,
    source,
    code,
    airline: kind === "flight" ? airlineOf(code) : undefined,
    from: route.from,
    to: route.to,
    fromCode: kind === "flight" ? airportCodeOf(route.from || location) : undefined,
    toCode: kind === "flight" ? airportCodeOf(route.to || notes) : undefined,
    departAt: start.toISOString(),
    arriveAt: end?.toISOString(),
    terminal: terminals.terminal,
    arrivalTerminal: terminals.arrivalTerminal,
    gate,
    boardingAt,
    seat,
    passengers: passenger ? [passenger] : undefined,
    ticketCount: 1,
    bookingRef,
    notes: notes ? notes.slice(0, 500) : undefined,
    eventId: identifier,
    calendarId: event.calendar?.identifier,
    createdAt: now,
    updatedAt: modified,
  }
}

export async function chooseTripCalendars(): Promise<CalendarLike[]> {
  const selected = await Calendar.presentChooser(true)
  return Array.isArray(selected) ? selected.map((calendar: any) => ({
    identifier: String(calendar.identifier),
    title: String(calendar.title),
  })) : []
}

export async function syncCalendarEvents(
  calendarIds: string[],
  options: { now?: number; lookbackDays?: number; lookaheadDays?: number } = {},
): Promise<Trip[]> {
  if (!calendarIds.length) return []
  const now = options.now ?? Date.now()
  const start = new Date(now - (options.lookbackDays ?? 7) * 86_400_000)
  const end = new Date(now + (options.lookaheadDays ?? 120) * 86_400_000)
  const calendars = await Calendar.forEvents()
  const wanted = new Set(calendarIds)
  const chosen = (calendars || []).filter((calendar: any) => wanted.has(String(calendar.identifier)))
  if (!chosen.length) throw new Error("选中的日历已不存在，请重新选择")
  const events = await CalendarEvent.getAll(start, end, chosen)
  const trips: Trip[] = []
  for (const event of events || []) {
    const trip = parseCalendarEvent(event, now)
    if (trip) trips.push(trip)
  }
  return trips
}
