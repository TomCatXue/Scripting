import { normalizeTripCode, tripStatusOf, type Trip, type TripTicket } from "./model"
import { saveTripCode, tripCodeKey } from "./codes"

declare const fetch: any

const BASE = "https://kyfw.12306.cn"
const COOKIE_KEY = "trippal.12306.cookies.v1"
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3.1 Safari/605.1.15"

export interface RailCookie {
  name: string
  value: string
  domain?: string
  path?: string
  isSecure?: boolean
  isHTTPOnly?: boolean
  isSessionOnly?: boolean
  expiresDate?: number | string | Date | null
}

export interface RailLoginStatus {
  loggedIn: boolean
  error?: string
  expired?: boolean
}

export interface RailQrChallenge {
  uuid: string
  imageBase64: string
}

export interface RailQrResult {
  status: "waiting" | "scanned" | "authorized" | "expired" | "error"
  loggedIn?: boolean
  message?: string
}

export interface RailRefreshResult {
  ok: boolean
  state: "ok" | "off" | "expired" | "error"
  trips: Trip[]
  error?: string
}

export class RailwayError extends Error {
  code: "expired" | "risk" | "network" | "format" | "login" | "unknown"
  constructor(code: RailwayError["code"], message: string) {
    super(message)
    this.name = "RailwayError"
    this.code = code
  }
}

function keychain(): any | null {
  try { return (globalThis as any).Keychain ?? null } catch { return null }
}

function normalizeDomain(domain?: string): string {
  return String(domain ?? "").toLowerCase().replace(/^\./, "")
}

function is12306Domain(domain?: string): boolean {
  const value = normalizeDomain(domain)
  return !value || value === "12306.cn" || value.endsWith(".12306.cn")
}

function expiresMs(value: RailCookie["expiresDate"]): number {
  if (value === null || value === undefined) return 0
  if (value instanceof Date) return value.getTime()
  if (typeof value === "number") return value > 10_000_000_000 ? value : value * 1000
  const parsed = Date.parse(String(value))
  return Number.isFinite(parsed) ? parsed : 0
}

function cookieKey(cookie: RailCookie): string {
  return `${cookie.name}|${normalizeDomain(cookie.domain)}|${cookie.path || "/"}`
}

export function mergeRailCookies(current: RailCookie[], incoming: RailCookie[], now = Date.now()): RailCookie[] {
  const map = new Map<string, RailCookie>()
  for (const cookie of current) {
    if (!cookie?.name || cookie.value === undefined || !is12306Domain(cookie.domain)) continue
    const expires = expiresMs(cookie.expiresDate)
    if (expires && expires <= now) continue
    map.set(cookieKey(cookie), { ...cookie })
  }
  for (const cookie of incoming) {
    if (!cookie?.name || cookie.value === undefined || !is12306Domain(cookie.domain)) continue
    const next: RailCookie = {
      name: String(cookie.name),
      value: String(cookie.value),
      domain: cookie.domain ? String(cookie.domain) : ".12306.cn",
      path: cookie.path || "/",
      isSecure: cookie.isSecure !== false,
      isHTTPOnly: cookie.isHTTPOnly === true,
      isSessionOnly: cookie.isSessionOnly === true,
      expiresDate: cookie.expiresDate ?? null,
    }
    const expires = expiresMs(next.expiresDate)
    if (expires && expires <= now) {
      map.delete(cookieKey(next))
      continue
    }
    map.set(cookieKey(next), next)
  }
  return [...map.values()]
}

export function loadRailCookies(): RailCookie[] {
  try {
    const raw = keychain()?.get(COOKIE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(String(raw))
    return Array.isArray(parsed) ? parsed.filter((cookie: any) => cookie && cookie.name) : []
  } catch {
    return []
  }
}

export function saveRailCookies(cookies: RailCookie[]): boolean {
  try {
    return keychain()?.set(COOKIE_KEY, JSON.stringify(cookies), {
      accessibility: "first_unlock_this_device",
    }) !== false
  } catch {
    return false
  }
}

export function clearRailCookies(): void {
  try { keychain()?.remove(COOKIE_KEY) } catch { }
}

export function hasRailCookies(): boolean {
  return loadRailCookies().length > 0
}

export function railCookieHeader(cookies = loadRailCookies()): string {
  const byName = new Map<string, string>()
  for (const cookie of cookies) {
    if (!cookie?.name || cookie.value === undefined) continue
    byName.set(String(cookie.name), String(cookie.value))
  }
  return [...byName.entries()].map(([name, value]) => `${name}=${value}`).join("; ")
}

function parseSetCookieHeader(value: string, now = Date.now()): RailCookie[] {
  const result: RailCookie[] = []
  if (!value) return result
  for (const part of value.split(/,(?=\s*[^;,=]+=)/)) {
    const pieces = part.split(";").map(piece => piece.trim())
    const first = pieces.shift() || ""
    const at = first.indexOf("=")
    if (at <= 0) continue
    const cookie: RailCookie = {
      name: first.slice(0, at).trim(),
      value: first.slice(at + 1).trim(),
      domain: ".12306.cn",
      path: "/",
    }
    for (const piece of pieces) {
      const idx = piece.indexOf("=")
      const key = (idx >= 0 ? piece.slice(0, idx) : piece).trim().toLowerCase()
      const val = idx >= 0 ? piece.slice(idx + 1).trim() : ""
      if (key === "domain") cookie.domain = val
      else if (key === "path") cookie.path = val
      else if (key === "expires") cookie.expiresDate = val
      else if (key === "max-age") cookie.expiresDate = now + (Number(val) || 0) * 1000
      else if (key === "secure") cookie.isSecure = true
      else if (key === "httponly") cookie.isHTTPOnly = true
    }
    result.push(cookie)
  }
  return result
}

function assertRailUrl(url: string): void {
  let parsed: any
  try { parsed = new URL(url) } catch { throw new RailwayError("network", "12306 返回了无效地址") }
  if (parsed.protocol !== "https:" || !is12306Domain(parsed.hostname)) {
    throw new RailwayError("network", "12306 跳转到了非官方地址，已拦截")
  }
}

interface RailRequestOptions {
  method?: "GET" | "POST"
  body?: string
  referer?: string
  expectJson?: boolean
}

async function railRequest(path: string, options: RailRequestOptions = {}): Promise<any> {
  const url = path.startsWith("http") ? path : `${BASE}${path}`
  assertRailUrl(url)
  const method = options.method ?? "GET"
  let cookies = loadRailCookies()
  const headers: Record<string, string> = {
    "User-Agent": UA,
    "Accept": options.expectJson === false ? "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" : "application/json, text/javascript, */*; q=0.01",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
  }
  if (options.referer) headers.Referer = `${BASE}${options.referer}`
  if (options.expectJson !== false) headers["X-Requested-With"] = "XMLHttpRequest"
  if (method === "POST") {
    headers.Origin = BASE
    headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8"
  }
  const cookie = railCookieHeader(cookies)
  if (cookie) headers.Cookie = cookie

  const init: any = {
    method,
    headers,
    timeout: 15,
    handleRedirect: async (redirect: any) => {
      assertRailUrl(String(redirect?.url ?? ""))
      const nextCookies = Array.isArray(redirect?.cookies) ? redirect.cookies : []
      cookies = mergeRailCookies(cookies, nextCookies)
      saveRailCookies(cookies)
      const updated = railCookieHeader(cookies)
      if (updated) redirect.headers = { ...(redirect.headers || {}), Cookie: updated }
      return redirect
    },
  }
  if (method === "POST") init.body = options.body ?? ""
  let res: any
  try {
    res = await fetch(url, init)
  } catch (error) {
    throw new RailwayError("network", `连接 12306 失败：${String((error as Error)?.message ?? error)}`)
  }
  const incoming = [
    ...(Array.isArray(res?.cookies) ? res.cookies : []),
    ...parseSetCookieHeader(String(res?.headers?.get?.("set-cookie") ?? "")),
  ]
  cookies = mergeRailCookies(cookies, incoming)
  saveRailCookies(cookies)

  const finalUrl = String(res?.url ?? url)
  if (/error\.html/i.test(finalUrl)) {
    throw new RailwayError("expired", "12306 登录已失效或触发了访问验证")
  }
  if (!res?.ok && res?.status !== 302) {
    throw new RailwayError("network", `12306 请求失败（HTTP ${Number(res?.status) || 0}）`)
  }
  const text = String(await res.text())
  if (/error\.html/i.test(text) && /<!doctype|<html/i.test(text)) {
    throw new RailwayError("expired", "12306 登录已失效或触发了访问验证")
  }
  if (options.expectJson === false) return { text, url: finalUrl }
  if (/^\s*<!doctype|<html/i.test(text)) {
    throw new RailwayError("expired", "12306 返回了登录页，请重新登录")
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new RailwayError("format", "12306 返回的数据格式异常")
  }
}

function encodeForm(fields: Record<string, string | number>): string {
  return Object.entries(fields)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&")
}

function requestForm(path: string, fields: Record<string, string | number>, referer: string): Promise<any> {
  return railRequest(path, { method: "POST", body: encodeForm(fields), referer })
}

export async function checkRailLogin(): Promise<RailLoginStatus> {
  try {
    const conf = await requestForm("/otn/login/conf", {}, "/otn/view/index.html")
    const data = conf?.data
    if (data?.is_login === "Y" || data?.is_login === true || data?.is_login === "y") return { loggedIn: true }
    if (data?.is_login === "N" || data?.is_login === false || data?.is_login === "n") return { loggedIn: false }
    const init = await requestForm("/otn/index/initMy12306Api", {}, "/otn/view/index.html")
    if (init?.data?.user_status !== undefined && init?.data?.user_status !== null) return { loggedIn: true }
    return { loggedIn: false }
  } catch (error) {
    const rail = error instanceof RailwayError ? error : new RailwayError("unknown", String((error as Error)?.message ?? error))
    return { loggedIn: false, error: rail.message, expired: rail.code === "expired" }
  }
}

export async function createRailQr(): Promise<RailQrChallenge> {
  await railRequest("/otn/resources/login.html", { expectJson: false })
  const json = await requestForm("/passport/web/create-qr64", { appid: "otn" }, "/otn/resources/login.html")
  if (String(json?.result_code) !== "0") {
    throw new RailwayError("login", `生成二维码失败：${String(json?.result_message ?? "未知错误")}`)
  }
  const uuid = String(json?.uuid ?? "").trim()
  let image = String(json?.image ?? "").trim()
  if (!uuid || !image) throw new RailwayError("login", "12306 二维码返回不完整")
  image = image.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
  return { uuid, imageBase64: image }
}

async function finalizeQrLogin(): Promise<RailLoginStatus> {
  await railRequest("/otn/passport?redirect=/otn/login/userLogin", { expectJson: false })
  const uamtk = await requestForm("/passport/web/auth/uamtk", { appid: "otn" }, "/otn/passport?redirect=/otn/login/userLogin")
  if (String(uamtk?.result_code) !== "0") {
    throw new RailwayError("login", `扫码确认后登录失败：${String(uamtk?.result_message ?? "auth/uamtk")}`)
  }
  const ticket = String(uamtk?.newapptk ?? uamtk?.apptk ?? "").trim()
  if (!ticket) throw new RailwayError("login", "12306 登录票据为空")
  const auth = await requestForm("/otn/uamauthclient", { tk: ticket }, "/otn/passport?redirect=/otn/login/userLogin")
  if (String(auth?.result_code) !== "0") {
    throw new RailwayError("login", `12306 登录确认失败：${String(auth?.result_message ?? "uamauthclient")}`)
  }
  const status = await checkRailLogin()
  if (!status.loggedIn) throw new RailwayError("login", status.error || "12306 尚未确认登录")
  return status
}

export async function checkRailQr(uuid: string): Promise<RailQrResult> {
  const json = await requestForm("/passport/web/checkqr", { uuid, appid: "otn" }, "/otn/resources/login.html")
  const code = String(json?.result_code ?? "")
  if (code === "0") return { status: "waiting" }
  if (code === "1") return { status: "scanned" }
  if (code === "2") {
    const login = await finalizeQrLogin()
    return { status: "authorized", loggedIn: login.loggedIn }
  }
  if (code === "3") return { status: "expired", message: "二维码已过期" }
  return { status: "error", message: String(json?.result_message ?? "二维码登录失败") }
}

export async function loginRailFromWebCookies(cookies: RailCookie[]): Promise<RailLoginStatus> {
  const filtered = mergeRailCookies([], cookies)
  saveRailCookies(filtered)
  const status = await checkRailLogin()
  if (!status.loggedIn) {
    clearRailCookies()
    throw new RailwayError("login", status.error || "没有读到 12306 登录态，请确认页面已登录")
  }
  return status
}

function ymd(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

function firstText(...values: any[]): string {
  for (const value of values) {
    if (Array.isArray(value)) {
      const joined = value.map(item => String(item ?? "").trim()).filter(Boolean).join("、")
      if (joined) return joined
    } else if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim()
    }
  }
  return ""
}

function parseDateTime(dateRaw: any, timeRaw: any): { departAt: Date; arriveAt?: Date } | null {
  const dateText = firstText(dateRaw)
  if (!dateText) return null
  let year = 0, month = 0, day = 0
  const iso = dateText.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/)
  const compact = dateText.match(/^(\d{4})(\d{2})(\d{2})/)
  if (iso) {
    year = Number(iso[1]); month = Number(iso[2]); day = Number(iso[3])
  } else if (compact) {
    year = Number(compact[1]); month = Number(compact[2]); day = Number(compact[3])
  } else {
    return null
  }
  const timeText = firstText(timeRaw, dateText)
  const time = timeText.match(/(\d{1,2})[:：时](\d{1,2})/)
  const depart = new Date(year, month - 1, day, time ? Number(time[1]) : 0, time ? Number(time[2]) : 0, 0, 0)
  if (!Number.isFinite(depart.getTime())) return null
  return { departAt: depart }
}

function arrivalAfter(depart: Date, timeRaw: any): Date | undefined {
  const text = firstText(timeRaw)
  const time = text.match(/(\d{1,2})[:：时](\d{1,2})/)
  if (!time) return undefined
  const arrive = new Date(depart)
  arrive.setHours(Number(time[1]), Number(time[2]), 0, 0)
  if (arrive.getTime() <= depart.getTime()) arrive.setDate(arrive.getDate() + 1)
  return arrive
}

function numericPrice(ticket: any): number | null {
  const text = firstText(ticket?.str_ticket_price_page)
  if (text) {
    const match = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/)
    if (match) return Number(match[0])
  }
  const raw = Number(ticket?.ticket_price)
  if (Number.isFinite(raw)) return raw > 1000 ? raw / 100 : raw
  return null
}

function mapTicket(ticket: any): TripTicket {
  const passenger = firstText(ticket?.passengerDTO?.passenger_name, ticket?.book_user_name)
  const price = numericPrice(ticket)
  return {
    passenger: passenger || undefined,
    seat: firstText(ticket?.seat_name, ticket?.seat_no) || undefined,
    coach: firstText(ticket?.coach_name, ticket?.coach_no) || undefined,
    cabin: firstText(ticket?.seat_type_name, ticket?.seat_type_code) || undefined,
    status: firstText(ticket?.ticket_status_name, ticket?.ticket_status_code) || undefined,
    price: price === null ? undefined : `¥${price.toFixed(price % 1 ? 1 : 0)}`,
    extTicketNo: firstText(ticket?.ext_ticket_no, ticket?.extTicketNo) || undefined,
  }
}

function hashText(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function mapRailOrder(order: any, now = Date.now()): Trip | null {
  if (!order || typeof order !== "object") return null
  const code = normalizeTripCode(firstText(order.train_code_page, order.station_train_code, order.train_code), "rail")
  if (!code) return null
  const parsed = parseDateTime(
    firstText(order.start_train_date_page, order.start_train_date, order.train_date),
    firstText(order.start_time_page, order.start_time, order.start_train_date_page),
  )
  if (!parsed) return null
  const from = firstText(order.from_station_name_page, order.from_station_name, order.from_station)
  const to = firstText(order.to_station_name_page, order.to_station_name, order.to_station)
  const rawTickets = Array.isArray(order.tickets) ? order.tickets : []
  const tickets = rawTickets.map(mapTicket).filter((ticket: TripTicket) => ticket.passenger || ticket.seat || ticket.cabin)
  const passengers = Array.from(new Set(tickets.map(ticket => ticket.passenger).filter(Boolean))) as string[]
  const first = tickets[0]
  const statusText = firstText(
    order.order_status_name,
    order.order_status,
    order.ticket_status_name,
    tickets.map(ticket => ticket.status).filter(Boolean).join(" / "),
    "已出票",
  )
  const sequence = firstText(order.sequence_no, order.order_no, order.order_id)
  const totalPrice = rawTickets
    .map((ticket: any) => numericPrice(ticket))
    .filter((price): price is number => price !== null)
  const priceSum = totalPrice.reduce((sum, price) => sum + price, 0)
  const departAt = parsed.departAt
  const arriveAt = arrivalAfter(departAt, firstText(order.arrive_time_page, order.arrive_time, order.end_time_page))
  return {
    id: `rail:12306:${sequence || hashText(`${code}|${from}|${to}|${departAt.toISOString()}`)}`,
    kind: "rail",
    source: "12306",
    code,
    from,
    to,
    departAt: departAt.toISOString(),
    arriveAt: arriveAt?.toISOString(),
    seat: first?.seat,
    coach: first?.coach,
    cabin: first?.cabin,
    passengers,
    tickets,
    ticketCount: Number(order.ticket_totalnum) || tickets.length || passengers.length || 1,
    orderNo: sequence || undefined,
    price: priceSum > 0 ? `¥${priceSum.toFixed(priceSum % 1 ? 1 : 0)}` : undefined,
    extTicketNo: first?.extTicketNo,
    statusText,
    createdAt: now,
    updatedAt: now,
  }
}

export async function queryRailOrders(pageSize = 50): Promise<any[]> {
  const today = new Date()
  const orderStart = new Date(today)
  orderStart.setDate(orderStart.getDate() - 30)
  const travelEnd = new Date(today)
  travelEnd.setDate(travelEnd.getDate() + 29)
  const rows: any[] = []
  const queries = [
    { queryType: 1, queryStartDate: ymd(orderStart), queryEndDate: ymd(today) },
    { queryType: 2, queryStartDate: ymd(today), queryEndDate: ymd(travelEnd) },
  ]
  for (const query of queries) {
    try {
      for (let page = 0; page < 3; page++) {
        const json = await requestForm("/otn/queryOrder/queryMyOrder", {
          come_from_flag: "my_order",
          pageIndex: page,
          pageSize,
          query_where: "G",
          queryStartDate: query.queryStartDate,
          queryEndDate: query.queryEndDate,
          queryType: query.queryType,
          sequeue_train_name: "",
        }, "/otn/view/train_order.html")
        const list = json?.data?.OrderDTODataList
        if (!Array.isArray(list)) break
        rows.push(...list)
        if (list.length < pageSize) break
      }
    } catch (error) {
      if (query.queryType === 1) throw error
    }
  }
  const seen = new Set<string>()
  return rows.filter(order => {
    const key = String(order?.sequence_no || order?.order_no || order?.order_id || JSON.stringify(order))
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function fetchRailItineraryNotice(extTicketNo: string): Promise<{ imageBase64: string; notice?: any } | null> {
  const ticketNo = String(extTicketNo ?? "").trim()
  if (!ticketNo) return null
  const json = await requestForm("/otn/psr/getItineraryNotice", { ext_ticket_no: ticketNo }, `/otn/view/ticket_notice.html?${ticketNo}`)
  const notice = json?.data?.itinerary_notice
  let image = String(notice?.qrcode ?? "").trim()
  if (!image) return null
  image = image.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
  return { imageBase64: image, notice }
}

async function saveRailItineraryCodes(trips: Trip[], now = Date.now()): Promise<number> {
  const candidates = trips
    .filter(trip => trip.source === "12306" && trip.extTicketNo && tripStatusOf(trip, now) !== "cancelled")
    .sort((a, b) => new Date(a.departAt).getTime() - new Date(b.departAt).getTime())
    .slice(0, 2)
  let saved = 0
  for (const trip of candidates) {
    try {
      const notice = await fetchRailItineraryNotice(trip.extTicketNo!)
      if (!notice?.imageBase64) continue
      const key = tripCodeKey(trip)
      const ok = saveTripCode(key, {
        value: "",
        format: "qr",
        imageBase64: notice.imageBase64,
        source: "12306",
        importedAt: now,
        altText: `${trip.code} ${trip.passengers?.[0] ? `${trip.passengers[0]} ` : ""}电子客票`,
        notice: "12306 行程信息提示，不作为乘车凭证；动态检票码请打开 12306 App",
      })
      if (ok) saved++
    } catch {
      // 信息单接口可能受登录态、票种或风控影响，失败不拖垮订单同步
    }
  }
  return saved
}

export async function refreshRail12306(): Promise<RailRefreshResult> {
  if (!hasRailCookies()) return { ok: false, state: "off", trips: [], error: "未登录 12306" }
  const status = await checkRailLogin()
  if (!status.loggedIn) {
    return {
      ok: false,
      state: status.expired || !status.error ? "expired" : "error",
      trips: [],
      error: status.error || "12306 登录已失效",
    }
  }
  try {
    const orders = await queryRailOrders()
    const now = Date.now()
    const trips = orders.map(order => mapRailOrder(order, now)).filter((trip): trip is Trip => !!trip)
    await saveRailItineraryCodes(trips, now)
    return { ok: true, state: "ok", trips }
  } catch (error) {
    const rail = error instanceof RailwayError ? error : new RailwayError("unknown", String((error as Error)?.message ?? error))
    return {
      ok: false,
      state: rail.code === "expired" ? "expired" : "error",
      trips: [],
      error: rail.message,
    }
  }
}
