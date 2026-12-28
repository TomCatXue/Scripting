export type TripKind = "flight" | "rail"

export type TripSource =
  | "12306"
  | "umetrip"
  | "variflight"
  | "ctrip"
  | "fliggy"
  | "qunar"
  | "ly"
  | "zhixing"
  | "gaotie"
  | "calendar"
  | "pkpass"
  | "manual"
  | "import"

export type TripStatus = "upcoming" | "boarding" | "departed" | "arrived" | "cancelled"

export interface TripTicket {
  passenger?: string
  seat?: string
  coach?: string
  cabin?: string
  status?: string
  price?: string
  extTicketNo?: string
}

export interface Trip {
  id: string
  kind: TripKind
  source: TripSource
  code: string
  airline?: string
  from: string
  to: string
  fromCode?: string
  toCode?: string
  departAt: string
  arriveAt?: string
  terminal?: string
  arrivalTerminal?: string
  gate?: string
  boardingAt?: string
  seat?: string
  coach?: string
  cabin?: string
  passengers?: string[]
  tickets?: TripTicket[]
  ticketCount?: number
  orderNo?: string
  bookingRef?: string
  price?: string
  /** 12306 电子票号，仅用于官方行程信息提示二维码，不进入小组件快照 */
  extTicketNo?: string
  statusText?: string
  notes?: string
  eventId?: string
  calendarId?: string
  createdAt: number
  updatedAt: number
}

export interface WidgetTrip {
  id: string
  kind: TripKind
  source: TripSource
  code: string
  airline?: string
  from: string
  to: string
  fromCode?: string
  toCode?: string
  departAt: string
  arriveAt?: string
  terminal?: string
  arrivalTerminal?: string
  gate?: string
  boardingAt?: string
  seat?: string
  coach?: string
  cabin?: string
  passenger?: string
  ticketCount?: number
  status: TripStatus
  statusText?: string
  hasCode: boolean
  updatedAt: number
}

export interface SourceMeta {
  name: string
  color: string
  icon: string
}

export const SOURCE_META: Record<TripSource, SourceMeta> = {
  "12306": { name: "12306", color: "#E64A45", icon: "tram.fill" },
  umetrip: { name: "航旅纵横", color: "#2367E8", icon: "airplane" },
  variflight: { name: "飞常准", color: "#1677FF", icon: "airplane" },
  ctrip: { name: "携程", color: "#287DFA", icon: "airplane" },
  fliggy: { name: "飞猪", color: "#FF6A00", icon: "airplane" },
  qunar: { name: "去哪儿", color: "#00A6A7", icon: "airplane" },
  ly: { name: "同程", color: "#FF7A00", icon: "airplane" },
  zhixing: { name: "智行火车票", color: "#287DFA", icon: "tram.fill" },
  gaotie: { name: "高铁管家", color: "#E5484D", icon: "tram.fill" },
  calendar: { name: "日历", color: "#5E5CE6", icon: "calendar" },
  pkpass: { name: "钱包登机牌", color: "#111111", icon: "wallet.pass.fill" },
  manual: { name: "手动", color: "#6C6C70", icon: "square.and.pencil" },
  import: { name: "导入", color: "#6C6C70", icon: "square.and.arrow.down" },
}

export const KIND_META: Record<TripKind, { name: string; icon: string; color: string }> = {
  flight: { name: "航班", icon: "airplane", color: "#0A84FF" },
  rail: { name: "火车", icon: "tram.fill", color: "#E5484D" },
}

export const SOURCE_PRIORITY: Record<TripSource, number> = {
  "12306": 100,
  pkpass: 90,
  umetrip: 85,
  variflight: 80,
  ctrip: 75,
  fliggy: 75,
  qunar: 70,
  ly: 70,
  zhixing: 68,
  gaotie: 68,
  calendar: 55,
  import: 45,
  manual: 40,
}

const AIRPORT_CODES: Array<[string, string]> = [
  ["北京首都", "PEK"], ["首都国际", "PEK"], ["北京大兴", "PKX"], ["大兴国际", "PKX"], ["北京", "BJS"],
  ["上海虹桥", "SHA"], ["虹桥国际", "SHA"], ["上海浦东", "PVG"], ["浦东国际", "PVG"], ["上海", "SHA"],
  ["广州白云", "CAN"], ["白云国际", "CAN"], ["广州", "CAN"],
  ["深圳宝安", "SZX"], ["宝安国际", "SZX"], ["深圳", "SZX"],
  ["成都双流", "CTU"], ["双流国际", "CTU"], ["成都天府", "TFU"], ["天府国际", "TFU"], ["成都", "CTU"],
  ["重庆江北", "CKG"], ["江北国际", "CKG"], ["重庆", "CKG"],
  ["西安咸阳", "XIY"], ["咸阳国际", "XIY"], ["西安", "XIY"],
  ["昆明长水", "KMG"], ["长水国际", "KMG"], ["昆明", "KMG"],
  ["杭州萧山", "HGH"], ["萧山国际", "HGH"], ["杭州", "HGH"],
  ["南京禄口", "NKG"], ["禄口国际", "NKG"], ["南京", "NKG"],
  ["武汉天河", "WUH"], ["天河国际", "WUH"], ["武汉", "WUH"],
  ["长沙黄花", "CSX"], ["黄花国际", "CSX"], ["长沙", "CSX"],
  ["厦门高崎", "XMN"], ["高崎国际", "XMN"], ["厦门", "XMN"],
  ["青岛胶东", "TAO"], ["胶东国际", "TAO"], ["青岛", "TAO"],
  ["大连周水子", "DLC"], ["周水子", "DLC"], ["大连", "DLC"],
  ["天津滨海", "TSN"], ["滨海国际", "TSN"], ["天津", "TSN"],
  ["郑州新郑", "CGO"], ["新郑国际", "CGO"], ["郑州", "CGO"],
  ["济南遥墙", "TNA"], ["遥墙国际", "TNA"], ["济南", "TNA"],
  ["沈阳桃仙", "SHE"], ["桃仙国际", "SHE"], ["沈阳", "SHE"],
  ["哈尔滨太平", "HRB"], ["太平国际", "HRB"], ["哈尔滨", "HRB"],
  ["长春龙嘉", "CGQ"], ["龙嘉国际", "CGQ"], ["长春", "CGQ"],
  ["福州长乐", "FOC"], ["长乐国际", "FOC"], ["福州", "FOC"],
  ["海口美兰", "HAK"], ["美兰国际", "HAK"], ["海口", "HAK"],
  ["三亚凤凰", "SYX"], ["凤凰国际", "SYX"], ["三亚", "SYX"],
  ["贵阳龙洞堡", "KWE"], ["龙洞堡", "KWE"], ["贵阳", "KWE"],
  ["南宁吴圩", "NNG"], ["吴圩国际", "NNG"], ["南宁", "NNG"],
  ["合肥新桥", "HFE"], ["新桥国际", "HFE"], ["合肥", "HFE"],
  ["南昌昌北", "KHN"], ["昌北国际", "KHN"], ["南昌", "KHN"],
  ["太原武宿", "TYN"], ["武宿国际", "TYN"], ["太原", "TYN"],
  ["石家庄正定", "SJW"], ["正定国际", "SJW"], ["石家庄", "SJW"],
  ["兰州中川", "LHW"], ["中川国际", "LHW"], ["兰州", "LHW"],
  ["乌鲁木齐地窝堡", "URC"], ["地窝堡", "URC"], ["乌鲁木齐", "URC"],
  ["呼和浩特白塔", "HET"], ["白塔国际", "HET"], ["呼和浩特", "HET"],
  ["银川河东", "INC"], ["河东国际", "INC"], ["银川", "INC"],
  ["西宁曹家堡", "XNN"], ["曹家堡", "XNN"], ["西宁", "XNN"],
  ["拉萨贡嘎", "LXA"], ["贡嘎国际", "LXA"], ["拉萨", "LXA"],
  ["宁波栎社", "NGB"], ["栎社国际", "NGB"], ["宁波", "NGB"],
  ["无锡硕放", "WUX"], ["硕放国际", "WUX"], ["无锡", "WUX"],
  ["珠海金湾", "ZUH"], ["金湾国际", "ZUH"], ["珠海", "ZUH"],
  ["香港国际", "HKG"], ["香港", "HKG"], ["澳门国际", "MFM"], ["澳门", "MFM"],
  ["台北桃园", "TPE"], ["桃园国际", "TPE"], ["台北", "TPE"],
]

const KNOWN_IATA = new Set(AIRPORT_CODES.map(([, code]) => code))

const AIRLINE_PREFIX: Record<string, string> = {
  CA: "中国国航",
  MU: "东方航空",
  CZ: "南方航空",
  HU: "海南航空",
  "3U": "四川航空",
  ZH: "深圳航空",
  MF: "厦门航空",
  SC: "山东航空",
  FM: "上海航空",
  "9C": "春秋航空",
  HO: "吉祥航空",
  GS: "天津航空",
  KN: "中联航",
  G5: "华夏航空",
  EU: "成都航空",
  QW: "青岛航空",
  TV: "西藏航空",
  PN: "西部航空",
  JD: "首都航空",
  AQ: "九元航空",
  KY: "昆明航空",
  GX: "北部湾航空",
  NS: "河北航空",
  GJ: "长龙航空",
  LT: "龙江航空",
  BK: "奥凯航空",
  UQ: "乌鲁木齐航空",
  DR: "瑞丽航空",
  RY: "江西航空",
  FU: "福州航空",
  "8L": "祥鹏航空",
  DZ: "东海航空",
  Y8: "金鹏航空",
  OQ: "重庆航空",
  CX: "国泰航空",
  HX: "香港航空",
  UO: "香港快运",
  TW: "德威航空",
}

export const FLIGHT_PREFIXES = new Set(Object.keys(AIRLINE_PREFIX))

export function normalizeTripCode(raw: string, kind: TripKind): string {
  const compact = String(raw ?? "").toUpperCase().replace(/[\s-]+/g, "")
  return kind === "rail" ? compact.replace(/[^A-Z0-9]/g, "") : compact.replace(/[^A-Z0-9]/g, "")
}

export function airlineOf(flightCode: string): string {
  const code = normalizeTripCode(flightCode, "flight")
  const prefix = code.match(/^[A-Z0-9]{2}/)?.[0] ?? ""
  return AIRLINE_PREFIX[prefix] ?? prefix
}

export function airportCodeOf(text?: string): string | undefined {
  const value = String(text ?? "").trim()
  if (!value) return undefined
  const upper = value.toUpperCase()
  const explicit = upper.match(/(?:^|[^A-Z0-9])([A-Z]{3})(?:$|[^A-Z0-9])/g)
  if (explicit) {
    for (const token of explicit) {
      const code = token.replace(/[^A-Z]/g, "")
      if (KNOWN_IATA.has(code)) return code
    }
  }
  for (const [name, code] of AIRPORT_CODES) {
    if (value.includes(name)) return code
  }
  return undefined
}

export function maskPassenger(name?: string): string {
  const value = String(name ?? "").trim()
  if (!value) return ""
  const chars = Array.from(value)
  if (chars.length <= 1) return `${value}*`
  return `${chars[0]}${"*".repeat(Math.min(2, Math.max(1, chars.length - 1)))}`
}

export function maskPassengers(list?: string[]): string {
  const names = (list ?? []).map(maskPassenger).filter(Boolean)
  return names.slice(0, 2).join("、") + (names.length > 2 ? ` 等${names.length}人` : "")
}

export function localDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return ""
  const p = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

export function tripDedupeKey(trip: Pick<Trip, "id" | "kind" | "code" | "departAt">): string {
  const code = normalizeTripCode(trip.code, trip.kind)
  const date = localDateKey(trip.departAt)
  return code && date ? `${trip.kind}:${code}:${date}` : trip.id
}

export function tripStatusOf(trip: Pick<Trip, "departAt" | "arriveAt" | "statusText">, now = Date.now()): TripStatus {
  const text = String(trip.statusText ?? "")
  if (/取消|停运|退票|作废|cancel/i.test(text)) return "cancelled"
  const depart = new Date(trip.departAt).getTime()
  const arrive = trip.arriveAt ? new Date(trip.arriveAt).getTime() : NaN
  if (Number.isFinite(arrive) && arrive > 0 && now >= arrive + 10 * 60_000) return "arrived"
  if (Number.isFinite(depart) && depart > 0) {
    if (now >= depart) return "departed"
    if (now >= depart - 2 * 60 * 60_000) return "boarding"
  }
  return "upcoming"
}

export function statusLabel(status: TripStatus): string {
  switch (status) {
    case "boarding": return "即将出发"
    case "departed": return "行程中"
    case "arrived": return "已到达"
    case "cancelled": return "已取消"
    default: return "待出发"
  }
}

export function isActiveTrip(trip: Trip, now = Date.now()): boolean {
  const status = tripStatusOf(trip, now)
  if (status === "cancelled") return false
  if (status === "upcoming" || status === "boarding") return true
  if (status === "departed") return true
  const arrive = trip.arriveAt ? new Date(trip.arriveAt).getTime() : new Date(trip.departAt).getTime() + 24 * 60 * 60_000
  return Number.isFinite(arrive) && now <= arrive + 24 * 60 * 60_000
}

export function sortTrips(trips: Trip[], now = Date.now()): Trip[] {
  return [...trips].sort((a, b) => {
    const aActive = isActiveTrip(a, now), bActive = isActiveTrip(b, now)
    if (aActive !== bActive) return aActive ? -1 : 1
    const at = new Date(a.departAt).getTime(), bt = new Date(b.departAt).getTime()
    return aActive ? at - bt : bt - at
  })
}

export function upcomingTrips(trips: Trip[], now = Date.now()): Trip[] {
  return sortTrips(trips.filter(trip => isActiveTrip(trip, now)), now)
}

export function countdownLabel(departAt: string, now = Date.now()): string {
  const at = new Date(departAt).getTime()
  if (!Number.isFinite(at)) return ""
  const diff = at - now
  if (diff <= 0) return "已出发"
  const minutes = Math.ceil(diff / 60_000)
  if (minutes < 60) return `${minutes} 分钟后`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时 ${minutes % 60} 分后`
  const days = Math.floor(hours / 24)
  if (days <= 7) return `${days} 天 ${hours % 24} 小时后`
  return dayLabel(departAt, now)
}

export function dayLabel(value: string | Date, now = Date.now()): string {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return ""
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  const delta = Math.round((day.getTime() - start.getTime()) / 86_400_000)
  if (delta === 0) return "今天"
  if (delta === 1) return "明天"
  if (delta === 2) return "后天"
  if (delta === -1) return "昨天"
  const week = ["日", "一", "二", "三", "四", "五", "六"][date.getDay()]
  if (delta > 2 && delta < 7) return `周${week}`
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

export function timeOf(value?: string | Date): string {
  if (!value) return "--:--"
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return "--:--"
  const p = (n: number) => String(n).padStart(2, "0")
  return `${p(date.getHours())}:${p(date.getMinutes())}`
}

export function dateTimeLabel(value?: string | Date): string {
  if (!value) return "时间待定"
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return "时间待定"
  return `${dayLabel(date)} ${timeOf(date)}`
}

export function durationLabel(start?: string | Date, end?: string | Date): string {
  if (!start || !end) return ""
  const a = start instanceof Date ? start.getTime() : new Date(start).getTime()
  const b = end instanceof Date ? end.getTime() : new Date(end).getTime()
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return ""
  const minutes = Math.round((b - a) / 60_000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}小时${m ? `${m}分` : ""}` : `${m}分钟`
}

export function routeText(trip: Pick<Trip, "from" | "to">): string {
  return `${trip.from || "出发地"} → ${trip.to || "目的地"}`
}

export function sourceLabel(source: TripSource): string {
  return SOURCE_META[source]?.name ?? source
}

export function sourceFromText(text: string, calendarTitle = ""): TripSource {
  const value = `${calendarTitle}\n${text}`.toLowerCase()
  if (/航旅纵横|umetrip/.test(value)) return "umetrip"
  if (/飞常准|variflight/.test(value)) return "variflight"
  if (/携程|ctrip/.test(value)) return "ctrip"
  if (/飞猪|fliggy|alitrip/.test(value)) return "fliggy"
  if (/去哪儿|qunar/.test(value)) return "qunar"
  if (/同程|ly\.com/.test(value)) return "ly"
  if (/智行|zhixing/.test(value)) return "zhixing"
  if (/高铁管家|gaotie/.test(value)) return "gaotie"
  return calendarTitle ? "calendar" : "import"
}

function fillMissing<T extends Trip>(base: T, other: Trip): T {
  const next: any = { ...base }
  for (const key of Object.keys(other) as Array<keyof Trip>) {
    if ((next[key] === undefined || next[key] === null || next[key] === "") && (other as any)[key] !== undefined) {
      next[key] = (other as any)[key]
    }
  }
  next.createdAt = Math.min(base.createdAt || other.createdAt || Date.now(), other.createdAt || base.createdAt || Date.now())
  next.updatedAt = Math.max(base.updatedAt || 0, other.updatedAt || 0)
  if (base.passengers?.length || other.passengers?.length) {
    next.passengers = Array.from(new Set([...(base.passengers ?? []), ...(other.passengers ?? [])]))
  }
  if (base.tickets?.length || other.tickets?.length) {
    const seen = new Set<string>()
    next.tickets = [...(base.tickets ?? []), ...(other.tickets ?? [])].filter(ticket => {
      const key = `${ticket.passenger ?? ""}|${ticket.seat ?? ""}|${ticket.coach ?? ""}|${ticket.status ?? ""}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  return next
}

export function mergeTrips(existing: Trip[], incoming: Trip[]): Trip[] {
  const byKey = new Map<string, Trip>()
  for (const trip of existing) {
    const key = tripDedupeKey(trip)
    const old = byKey.get(key)
    byKey.set(key, old ? fillMissing(old, trip) : trip)
  }
  for (const trip of incoming) {
    const key = tripDedupeKey(trip)
    const old = byKey.get(key)
    if (!old) {
      byKey.set(key, trip)
      continue
    }
    const oldRank = SOURCE_PRIORITY[old.source] ?? 0
    const newRank = SOURCE_PRIORITY[trip.source] ?? 0
    const base = newRank >= oldRank ? trip : old
    const other = newRank >= oldRank ? old : trip
    byKey.set(key, fillMissing(base, other))
  }
  return sortTrips([...byKey.values()])
}

export function replaceCalendarTrips(existing: Trip[], incoming: Trip[]): Trip[] {
  const owned = new Set<TripSource>(["12306", "pkpass", "manual", "import"])
  const kept = existing.filter(trip => !trip.eventId || !trip.calendarId || owned.has(trip.source))
  return mergeTrips(kept, incoming)
}

export function buildWidgetTrips(
  trips: Trip[],
  options: { maskPassenger: boolean; hasCode: (trip: Trip) => boolean; now?: number },
): WidgetTrip[] {
  const now = options.now ?? Date.now()
  return upcomingTrips(trips, now).slice(0, 8).map(trip => {
    const firstPassenger = trip.passengers?.[0] ?? trip.tickets?.[0]?.passenger
    return {
      id: trip.id,
      kind: trip.kind,
      source: trip.source,
      code: trip.code,
      airline: trip.airline,
      from: trip.from,
      to: trip.to,
      fromCode: trip.fromCode,
      toCode: trip.toCode,
      departAt: trip.departAt,
      arriveAt: trip.arriveAt,
      terminal: trip.terminal,
      arrivalTerminal: trip.arrivalTerminal,
      gate: trip.gate,
      boardingAt: trip.boardingAt,
      seat: trip.seat,
      coach: trip.coach,
      cabin: trip.cabin,
      passenger: firstPassenger ? (options.maskPassenger ? maskPassenger(firstPassenger) : firstPassenger) : undefined,
      ticketCount: trip.ticketCount ?? trip.tickets?.length ?? trip.passengers?.length,
      status: tripStatusOf(trip, now),
      statusText: trip.statusText,
      hasCode: options.hasCode(trip),
      updatedAt: trip.updatedAt,
    }
  })
}
