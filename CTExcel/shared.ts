import { fetch } from "scripting"
import {
  aes128CbcEncryptBase64,
  hmacSha256Base64,
  randomHex,
  rsaPkcs1EncryptBase64,
} from "./crypto"

/* -------------------------------------------------------------------------- */
/*  Settings                                                                  */
/* -------------------------------------------------------------------------- */

export const SETTINGS_KEY = "ctexcel_settings"
export const CACHE_KEY = "ctexcel_cache"
export const PREVIEW_GUARD_KEY = "ctexcel_preview_guard_ts"

const PASSWORD_KEY = "ctexcel_password"
const SESSION_KEY = "ctexcel_session_cookies"

export type WidgetStyle = "dashboard" | "rings" | "minimal"
export type WidgetAppearance = "auto" | "light" | "dark"

export type Settings = {
  /** CTExcel mobile number, e.g. 07xxxxxxxxx or 447xxxxxxxxx. */
  mobile: string
  /** Legacy manually-pasted Cookie from v1.0.0; used only until login succeeds. */
  cookie?: string
  /** Widget refresh interval, in minutes. */
  refreshInterval: number
  /** Mask the middle 3 digits of phone numbers with "***" for display. */
  maskPhone: boolean
  /** Widget layout style: dashboard (Style 1), rings (Style 2), minimal (Style 4). */
  widgetStyle: WidgetStyle
  /** Widget color scheme: auto (follow system/wallpaper), light, or dark. */
  widgetAppearance: WidgetAppearance
}

export const defaultSettings: Settings = {
  mobile: "",
  cookie: "",
  refreshInterval: 30,
  maskPhone: false,
  widgetStyle: "dashboard",
  widgetAppearance: "auto",
}

export function resolveWidgetStyle(raw: unknown, fallback: WidgetStyle = "dashboard"): WidgetStyle {
  const s = String(raw ?? "").trim().toLowerCase()
  if (!s) return fallback
  if (s === "dashboard" || s === "1" || s === "style1" || s.includes("仪表盘") || s.includes("风格一") || s.includes("风格1")) {
    return "dashboard"
  }
  if (s === "rings" || s === "ring" || s === "2" || s === "style2" || s.includes("圆环") || s.includes("风格二") || s.includes("风格2")) {
    return "rings"
  }
  if (s === "minimal" || s === "4" || s === "style4" || s.includes("极简") || s.includes("无框") || s.includes("风格四") || s.includes("风格4")) {
    return "minimal"
  }
  return fallback
}

export function loadSettings(): Settings {
  const saved = Storage.get<Partial<Settings>>(SETTINGS_KEY)
  const merged = { ...defaultSettings, ...(saved ?? {}) }
  return {
    ...merged,
    maskPhone: Boolean(merged.maskPhone),
    widgetStyle: resolveWidgetStyle(merged.widgetStyle, defaultSettings.widgetStyle),
    widgetAppearance:
      merged.widgetAppearance === "light" || merged.widgetAppearance === "dark"
        ? merged.widgetAppearance
        : "auto",
  }
}

export function saveSettings(next: Settings): void {
  Storage.set(SETTINGS_KEY, next)
}

/* Password and session cookies live in the per-script Keychain, not Storage. */

function keychain(): any | null {
  try {
    return (globalThis as any).Keychain ?? null
  } catch {
    return null
  }
}

export function loadPassword(): string {
  try {
    return keychain()?.get(PASSWORD_KEY) ?? ""
  } catch {
    return ""
  }
}

export function savePassword(password: string): boolean {
  try {
    const kc = keychain()
    if (!kc) return false
    if (!password) return kc.remove(PASSWORD_KEY)
    return kc.set(PASSWORD_KEY, password)
  } catch {
    return false
  }
}

export function hasPassword(): boolean {
  return loadPassword().length > 0
}

type CookieJar = Record<string, string>

function loadSessionJar(): CookieJar {
  try {
    const raw = keychain()?.get(SESSION_KEY)
    if (raw) return JSON.parse(raw) as CookieJar
  } catch {
    // fall through
  }
  return {}
}

function saveSessionJar(jar: CookieJar): void {
  try {
    keychain()?.set(SESSION_KEY, JSON.stringify(jar))
  } catch {
    // Session persistence is best-effort; login can be repeated.
  }
}

function clearSessionJar(): void {
  try {
    keychain()?.remove(SESSION_KEY)
  } catch {
    // ignore
  }
}

export function clearSavedSession(): void {
  clearSessionJar()
}

export function hasSavedSession(): boolean {
  return Object.keys(loadSessionJar()).length > 0
}

export function normalizeMobile(raw: string): string {
  let mobile = String(raw ?? "").replace(/[\s()-]/g, "")
  if (mobile.startsWith("+")) mobile = mobile.slice(1)
  return mobile
}

/* -------------------------------------------------------------------------- */
/*  Data model                                                                */
/* -------------------------------------------------------------------------- */

export type Bundle = {
  phone: string
  bundleName: string
  /** "2026-11-27" */
  expireDate: string
  /** Full raw date string from the API. */
  expireRaw: string
  daysLeft: number | null
  /** Remaining shared (UK + CN) data, in MB. */
  dataRemainMB: number
  dataTotalMB: number
  /** Remaining UK voice minutes. */
  voiceRemain: number | null
  /** Remaining SMS, already formatted for display. */
  smsText: string
  /** Remaining EU roaming data, in MB. */
  euRemainMB: number
  euTotalMB: number
  /** Account balance as returned by the API, e.g. "0.00". */
  balance: string
  price: string
  validity: string
  autoRenew: boolean
  /** Timestamp of the successful fetch. */
  updatedAt: number
}

export type FetchResult =
  | { ok: true; bundle: Bundle }
  | { ok: false; error: string }

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function num(value: unknown): number {
  if (value === null || value === undefined) return 0
  const parsed = parseFloat(String(value).replace(/[^0-9.\-]/g, ""))
  return isNaN(parsed) ? 0 : parsed
}

/**
 * Format phone number for display, optionally masking the middle 3 digits.
 * "447542563403" -> "+44 7542 563 403" (or "+44 7542 *** 403" when masked)
 */
export function formatPhone(raw: string, mask = false): string {
  const trimmed = String(raw ?? "").trim()
  if (!trimmed) return "—"
  const digits = trimmed.replace(/\D/g, "")
  if (digits.length === 12 && digits.startsWith("44")) {
    const rest = digits.slice(2)
    return `+44 ${rest.slice(0, 4)} ${mask ? "***" : rest.slice(4, 7)} ${rest.slice(7)}`
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `+44 ${digits.slice(1, 5)} ${mask ? "***" : digits.slice(5, 8)} ${digits.slice(8)}`
  }
  if (mask && digits.length >= 3) {
    const start = Math.floor((digits.length - 3) / 2)
    const maskedDigits = `${digits.slice(0, start)}***${digits.slice(start + 3)}`
    return trimmed.startsWith("+") ? `+${maskedDigits}` : maskedDigits
  }
  return trimmed
}

/** Convert MB into a compact GB string. 16140 -> "15.8" */
export function fmtGB(mb: number): string {
  if (!isFinite(mb) || mb <= 0) return "0"
  const gb = mb / 1024
  if (gb >= 100) return String(Math.round(gb))
  if (gb >= 10) return gb.toFixed(1).replace(/\.0$/, "")
  if (gb >= 1) return gb.toFixed(2).replace(/0$/, "").replace(/\.$/, "")
  return gb.toFixed(2)
}

export function daysLeftText(days: number | null): string {
  if (days === null) return "—"
  if (days > 1) return `剩 ${days} 天`
  if (days === 1) return "明天到期"
  if (days === 0) return "今天到期"
  return "已过期"
}

function toDate(raw: string): Date | null {
  if (!raw) return null
  // Safari / Hermes are happier with slashes than with "YYYY-MM-DD HH:mm:ss".
  const date = new Date(String(raw).trim().replace(/-/g, "/"))
  return isNaN(date.getTime()) ? null : date
}

/* -------------------------------------------------------------------------- */
/*  HTTP + cookies                                                            */
/* -------------------------------------------------------------------------- */

const BASE = "https://www.ctexcel.com/newcteuk"
const BUNDLE_URL = `${BASE}/logged/getMyBundleInfo/0`
const LOGIN_URL = `${BASE}/login/doLogin`
const PUBLIC_KEY_URL = `${BASE}/api/encryption/publicKey`
const CAPTCHA_URL = `${BASE}/verify/getVerifyCodeImage`

function browserHeaders(referer: string): Record<string, string> {
  return {
    accept: "application/json, text/plain, */*",
    "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
    "content-type": "application/json;charset=UTF-8",
    lang: "zh",
    origin: "https://www.ctexcel.com",
    referer,
    withcredentials: "true",
    "user-agent":
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1",
  }
}

function cookieHeader(jar: CookieJar): string {
  return Object.entries(jar)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([name, value]) => `${name}=${value}`)
    .join("; ")
}

function parseCookieHeader(raw: string): CookieJar {
  const jar: CookieJar = {}
  for (const part of String(raw ?? "").split(";")) {
    const index = part.indexOf("=")
    if (index <= 0) continue
    const name = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (name) jar[name] = value
  }
  return jar
}

function mergeResponseCookies(jar: CookieJar, res: any): CookieJar {
  const next = { ...jar }
  try {
    const cookies = res?.cookies
    if (Array.isArray(cookies)) {
      for (const cookie of cookies) {
        if (cookie?.name) next[String(cookie.name)] = String(cookie.value ?? "")
      }
      if (cookies.length > 0) return next
    }
  } catch {
    // fall through to header parsing
  }
  try {
    const setCookie = res?.headers?.get?.("set-cookie")
    if (setCookie) {
      const first = String(setCookie).split(";")[0]
      const index = first.indexOf("=")
      if (index > 0) next[first.slice(0, index).trim()] = first.slice(index + 1).trim()
    }
  } catch {
    // ignore
  }
  return next
}

function remainingMs(deadlineMs?: number, capMs = 12000): number {
  if (!deadlineMs) return capMs
  return Math.max(0, Math.min(capMs, deadlineMs - Date.now()))
}

async function raceTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  if (ms <= 0) throw new Error(timeoutMessage)
  let timer: any = null
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), ms)
      }),
    ])
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}

async function request(
  url: string,
  jar: CookieJar,
  init: { method?: string; body?: string; referer: string; accept?: string; timeoutMs?: number }
): Promise<{ res: any; jar: CookieJar }> {
  const timeoutMs = Math.max(1500, init.timeoutMs ?? 10000)
  const headers = browserHeaders(init.referer)
  if (init.accept) headers.accept = init.accept
  const cookie = cookieHeader(jar)
  if (cookie) headers.cookie = cookie
  const requestInit: any = {
    method: init.method ?? "GET",
    headers,
    timeout: Math.max(2, Math.ceil(timeoutMs / 1000)),
  }
  if (init.body !== undefined) requestInit.body = init.body
  const res: any = await raceTimeout(fetch(url, requestInit), timeoutMs, "请求超时")
  return { res, jar: mergeResponseCookies(jar, res) }
}

/* -------------------------------------------------------------------------- */
/*  Bundle parsing                                                            */
/* -------------------------------------------------------------------------- */

function parseBundle(json: any): Bundle | null {
  const payload = json?.data
  if (!payload || (json?.code !== undefined && json.code !== 0 && json.code !== 200)) return null
  const list: any[] = Array.isArray(payload.bundleUsageList) ? payload.bundleUsageList : []
  const b = list[0] ?? {}

  // zhukdata / zhukdataTotal are the shared UK+CN data allowance, in MB.
  let remainMB = num(b.zhukdata)
  let totalMB = num(b.zhukdataTotal)
  if (totalMB > 0 && remainMB > totalMB) {
    const swap = remainMB
    remainMB = totalMB
    totalMB = swap
  }

  const expireRaw = String(b.bundleTime ?? "")
  const expire = toDate(expireRaw)
  const daysLeft = expire ? Math.ceil((expire.getTime() - Date.now()) / 86400000) : null

  const smsRaw = String(b.sms ?? "").trim()
  const smsText = /unlimit/i.test(smsRaw) ? "无限" : smsRaw ? String(Math.round(num(smsRaw))) : "—"

  return {
    phone: String(payload.userName ?? payload.mobile ?? ""),
    bundleName: String(b.bundleName ?? "套餐"),
    expireDate: expire
      ? `${expire.getFullYear()}-${String(expire.getMonth() + 1).padStart(2, "0")}-${String(
          expire.getDate()
        ).padStart(2, "0")}`
      : "—",
    expireRaw,
    daysLeft,
    dataRemainMB: remainMB,
    dataTotalMB: totalMB,
    voiceRemain: b.ukVoice === null || b.ukVoice === undefined ? null : num(b.ukVoice),
    smsText,
    euRemainMB: num(b.eurData),
    euTotalMB: num(b.eurDataTotal),
    balance: String(payload.balance ?? "0.00"),
    price: String(b.bundlePrice ?? ""),
    validity: String(b.validity ?? ""),
    autoRenew: String(payload.isAutoRenew ?? "0") === "1",
    updatedAt: Date.now(),
  }
}

type BundleAttempt = {
  result: FetchResult
  jar: CookieJar
  unauthorized: boolean
}

/** True when the response says the saved session is no longer logged in. */
function looksUnauthorized(json: any): boolean {
  if (!json || typeof json !== "object") return false
  if (json.status === 401 || json.code === 401 || json.code === 1001) return true
  if (String(json.code) === "401" || String(json.code) === "1001") return true
  const message = [json.message, json.error, json.msg]
    .filter(value => value !== undefined && value !== null)
    .map(value => String(value))
    .join(" ")
  return /未登录|请先登录|请重新登录|登录(已)?(失效|过期|超时)|会话(已)?(失效|过期|超时)|unauthorized|session[^a-z]*(expired|invalid|timeout)|token[^a-z]*(失效|过期|expired|invalid)/i.test(
    message
  )
}

async function fetchBundleWithJar(jar: CookieJar, deadlineMs?: number): Promise<BundleAttempt> {
  const timeoutMs = remainingMs(deadlineMs, 10000)
  if (timeoutMs < 800) {
    return { result: { ok: false, error: "请求超时" }, jar, unauthorized: false }
  }
  const { res, jar: nextJar } = await request(BUNDLE_URL, jar, {
    method: "POST",
    body: "",
    referer: "https://www.ctexcel.com/uk/personal/personalHome",
    timeoutMs,
  })
  if (res.status === 401) {
    return { result: { ok: false, error: "登录已失效" }, jar: nextJar, unauthorized: true }
  }
  if (!res.ok) {
    return { result: { ok: false, error: `HTTP ${res.status}` }, jar: nextJar, unauthorized: false }
  }
  const text = await raceTimeout(res.text(), remainingMs(deadlineMs, 4000), "读取响应超时")
  let json: any
  try {
    json = JSON.parse(text)
  } catch {
    // A login page instead of JSON means the session is gone.
    return { result: { ok: false, error: "登录已失效" }, jar: nextJar, unauthorized: true }
  }
  if (looksUnauthorized(json)) {
    return { result: { ok: false, error: "登录已失效" }, jar: nextJar, unauthorized: true }
  }
  const bundle = parseBundle(json)
  if (!bundle) {
    const message = json?.message ? String(json.message) : "获取套餐信息失败"
    return { result: { ok: false, error: message }, jar: nextJar, unauthorized: false }
  }
  return { result: { ok: true, bundle }, jar: nextJar, unauthorized: false }
}

/* -------------------------------------------------------------------------- */
/*  Login (account + password + image captcha)                                */
/* -------------------------------------------------------------------------- */

export type CaptchaChallenge = {
  /** UIImage for display / OCR, or null if decoding failed. */
  image: any | null
  jar: CookieJar
}

async function fetchPublicKey(
  jar: CookieJar,
  deadlineMs?: number
): Promise<{ kid: string; publicKey: string; jar: CookieJar }> {
  const { res, jar: nextJar } = await request(PUBLIC_KEY_URL, jar, {
    referer: "https://www.ctexcel.com/uk/login",
    timeoutMs: remainingMs(deadlineMs, 8000),
  })
  if (!res.ok) throw new Error(`获取登录公钥失败（HTTP ${res.status}）`)
  const json = JSON.parse(await raceTimeout(res.text(), remainingMs(deadlineMs, 4000), "读取登录公钥超时"))
  if (!json?.kid || !json?.publicKey) throw new Error("获取登录公钥失败")
  return { kid: String(json.kid), publicKey: String(json.publicKey), jar: nextJar }
}

export async function fetchCaptcha(jar: CookieJar = {}, deadlineMs?: number): Promise<CaptchaChallenge> {
  const url = `${CAPTCHA_URL}?modularId=1&&time=${Date.now()}`
  const { res, jar: nextJar } = await request(url, jar, {
    referer: "https://www.ctexcel.com/uk/login",
    accept: "image/avif,image/webp,image/png,image/jpeg,*/*",
    timeoutMs: remainingMs(deadlineMs, 8000),
  })
  if (!res.ok) throw new Error(`获取验证码失败（HTTP ${res.status}）`)
  let image: any = null
  try {
    let data: any = null
    if (typeof res.data === "function") {
      data = await raceTimeout(res.data(), remainingMs(deadlineMs, 3000), "读取验证码超时")
    } else if (typeof res.arrayBuffer === "function") {
      data = (globalThis as any).Data?.fromArrayBuffer?.(
        await raceTimeout(res.arrayBuffer(), remainingMs(deadlineMs, 3000), "读取验证码超时")
      )
    }
    image = data ? ((globalThis as any).UIImage?.fromData?.(data) ?? null) : null
  } catch {
    image = null
  }
  return { image, jar: nextJar }
}

function upscaleForOcr(image: any): any {
  try {
    const pixelData = image?.getPixelData?.()
    if (!pixelData?.width || !pixelData?.height || !pixelData?.data) return image
    const src: Uint8Array | null =
      typeof pixelData.data.toUint8Array === "function"
        ? pixelData.data.toUint8Array()
        : pixelData.data instanceof Uint8Array
          ? pixelData.data
          : null
    if (!src) return image
    const scale = 6
    const width = pixelData.width * scale
    const height = pixelData.height * scale
    const out = new Uint8Array(width * height * 4)
    for (let y = 0; y < height; y++) {
      const srcY = Math.floor(y / scale)
      for (let x = 0; x < width; x++) {
        const srcX = Math.floor(x / scale)
        const srcIndex = (srcY * pixelData.width + srcX) * 4
        const outIndex = (y * width + x) * 4
        out[outIndex] = src[srcIndex]
        out[outIndex + 1] = src[srcIndex + 1]
        out[outIndex + 2] = src[srcIndex + 2]
        out[outIndex + 3] = src[srcIndex + 3]
      }
    }
    return (globalThis as any).UIImage?.fromRGBA?.(width, height, out) ?? image
  } catch {
    return image
  }
}

function extractCaptchaCode(text: string): string | null {
  const normalized = String(text ?? "")
    .replace(/[Oo]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/[Zz]/g, "2")
    .replace(/[Ss]/g, "5")
    .replace(/[Bb]/g, "8")
  const digits = normalized.replace(/\D/g, "")
  return digits.length === 4 ? digits : null
}

async function recognizeCaptchaInternal(
  image: any,
  deadlineMs?: number
): Promise<{ code: string | null; available: boolean }> {
  if (!image) return { code: null, available: true }
  const vision: any = (globalThis as any).Vision
  if (!vision?.recognizeText) return { code: null, available: false }
  const candidates: string[] = []
  let succeededOnce = false
  for (const candidateImage of [upscaleForOcr(image), image]) {
    const budget = remainingMs(deadlineMs, 3000)
    if (budget < 400) break
    try {
      const result = await raceTimeout<any>(
        vision.recognizeText(candidateImage, {
          recognitionLevel: "accurate",
          recognitionLanguages: ["en"],
          usesLanguageCorrection: false,
        }),
        budget,
        "OCR超时"
      )
      succeededOnce = true
      if (result?.text) candidates.push(String(result.text))
      if (Array.isArray(result?.candidates)) {
        for (const item of result.candidates) {
          if (typeof item === "string") candidates.push(item)
          else if (item?.text) candidates.push(String(item.text))
          else if (item?.string) candidates.push(String(item.string))
        }
      }
    } catch {
      // Vision may be unavailable in the widget extension; manual entry remains.
    }
    for (const candidate of candidates) {
      const code = extractCaptchaCode(candidate)
      if (code) return { code, available: true }
    }
  }
  return { code: null, available: succeededOnce }
}

export async function recognizeCaptcha(image: any): Promise<string | null> {
  const { code } = await recognizeCaptchaInternal(image)
  return code
}

type LoginAttempt = {
  ok: boolean
  error: string
  jar: CookieJar
  /** True when only the captcha was wrong and a fresh attempt may succeed. */
  retryable: boolean
}

async function loginOnce(
  mobile: string,
  password: string,
  verifyCode: string,
  jar: CookieJar,
  deadlineMs?: number
): Promise<LoginAttempt> {
  const keyInfo = await fetchPublicKey(jar, deadlineMs)
  const aesKey = randomHex(16)
  const iv = randomHex(32)
  const payload = { mobile, password, verifyCode, type: 1 }
  const requestData = aes128CbcEncryptBase64(JSON.stringify(payload), aesKey, iv)
  const encrypted = rsaPkcs1EncryptBase64(aesKey, keyInfo.publicKey)
  const ts = String(Date.now())
  const nonce = randomHex(32)
  const sign = hmacSha256Base64(`/login/doLogin|${ts}|${nonce}|${iv}|${requestData}`, aesKey)
  const envelope = { requestData, encrypted, kid: keyInfo.kid, iv, ts, nonce, sign }

  const { res, jar: nextJar } = await request(LOGIN_URL, keyInfo.jar, {
    method: "POST",
    body: JSON.stringify(envelope),
    referer: "https://www.ctexcel.com/uk/login",
    timeoutMs: remainingMs(deadlineMs, 8000),
  })
  const text = await raceTimeout(res.text(), remainingMs(deadlineMs, 4000), "读取登录响应超时")
  let json: any = null
  try {
    json = JSON.parse(text)
  } catch {
    // handled below
  }
  if (!res.ok || !json) {
    return { ok: false, error: `登录失败（HTTP ${res.status}）`, jar: nextJar, retryable: false }
  }
  const code = json.code
  if (code === 10256 || code === 10292 || code === "10256" || code === "10292") {
    return {
      ok: false,
      error: "CTExcel 要求先修改登录密码，请在官网修改后再试",
      jar: nextJar,
      retryable: false,
    }
  }
  if (code !== undefined && code !== 0 && code !== 200) {
    const message = json.message ? String(json.message) : `登录失败（code ${code}）`
    const retryable = code === 10006 || code === "10006" || /验证码/.test(message)
    return { ok: false, error: message, jar: nextJar, retryable }
  }
  const state = Number(json?.data?.state)
  if (state === 0 || state === 1) {
    return { ok: true, error: "", jar: nextJar, retryable: false }
  }
  if (state === 2) {
    return { ok: false, error: "密码强度过弱，CTExcel 要求修改密码", jar: nextJar, retryable: false }
  }
  if (state === 3) {
    return { ok: false, error: "账号或密码错误", jar: nextJar, retryable: false }
  }
  return {
    ok: false,
    error: json.message ? String(json.message) : "登录失败",
    jar: nextJar,
    retryable: false,
  }
}

export async function loginWithCaptcha(
  mobile: string,
  password: string,
  verifyCode: string,
  jar: CookieJar
): Promise<{ ok: boolean; error: string }> {
  const attempt = await loginOnce(normalizeMobile(mobile), password, verifyCode.trim(), jar)
  if (attempt.ok) saveSessionJar(attempt.jar)
  return { ok: attempt.ok, error: attempt.error }
}

async function loginAutomatically(
  mobile: string,
  password: string,
  options: { maxAttempts?: number; deadlineMs?: number } = {}
): Promise<LoginAttempt> {
  const maxAttempts = options.maxAttempts ?? 6
  const deadlineMs = options.deadlineMs
  let lastError = "自动识别验证码失败，请打开 App 手动输入验证码登录"
  // Background widget refreshes get fewer attempts within a strict time budget
  // so Widget.present() is never delayed past the system view timeout.
  for (let attemptIndex = 0; attemptIndex < maxAttempts; attemptIndex++) {
    if (deadlineMs && remainingMs(deadlineMs, 5000) < 1200) {
      return { ok: false, error: "登录超时，请稍后重试或打开 App 登录", jar: {}, retryable: false }
    }
    const challenge = await fetchCaptcha({}, deadlineMs)
    const { code, available } = await recognizeCaptchaInternal(challenge.image, deadlineMs)
    if (!available) {
      return {
        ok: false,
        error: "后台自动识别不可用，请打开 App 登录刷新",
        jar: {},
        retryable: false,
      }
    }
    if (!code) continue
    const attempt = await loginOnce(mobile, password, code, challenge.jar, deadlineMs)
    if (attempt.ok) return attempt
    lastError = attempt.error
    if (!attempt.retryable) return attempt
  }
  return { ok: false, error: lastError, jar: {}, retryable: false }
}

/* -------------------------------------------------------------------------- */
/*  Public fetch: reuse session, otherwise log in with account + password     */
/* -------------------------------------------------------------------------- */

export async function fetchBundle(
  settings: Settings,
  options: { forceLogin?: boolean; deadlineMs?: number; inWidget?: boolean } = {}
): Promise<FetchResult> {
  const deadlineMs = options.deadlineMs
  const maxRounds = options.inWidget ? 1 : 2
  const maxCaptchaAttempts = options.inWidget ? 2 : 6
  try {
    const storedJar = options.forceLogin ? {} : loadSessionJar()
    const legacyJar =
      !options.forceLogin && settings.cookie?.trim() ? parseCookieHeader(settings.cookie) : {}
    const initialJar = Object.keys(storedJar).length > 0 ? storedJar : legacyJar

    if (Object.keys(initialJar).length > 0) {
      const attempt = await fetchBundleWithJar(initialJar, deadlineMs)
      if (attempt.result.ok) {
        saveSessionJar(attempt.jar)
        return attempt.result
      }
      if (!attempt.unauthorized) return attempt.result
      clearSessionJar()
    }

    const mobile = normalizeMobile(settings.mobile)
    const password = loadPassword()
    if (!mobile || !password) {
      return { ok: false, error: "请先在 App 中填写 CTExcel 手机号和密码" }
    }

    // Session missing/expired (or a forced login): log in with the saved
    // account + password in the background, captcha included, then fetch.
    for (let round = 0; round < maxRounds; round++) {
      if (deadlineMs && remainingMs(deadlineMs, 5000) < 1200) {
        return { ok: false, error: "登录超时，请稍后重试或打开 App 登录" }
      }
      const login = await loginAutomatically(mobile, password, {
        maxAttempts: maxCaptchaAttempts,
        deadlineMs,
      })
      if (!login.ok) return { ok: false, error: login.error }
      saveSessionJar(login.jar)

      const attempt = await fetchBundleWithJar(login.jar, deadlineMs)
      if (attempt.result.ok) {
        saveSessionJar(attempt.jar)
        return attempt.result
      }
      if (!attempt.unauthorized || round === maxRounds - 1) return attempt.result
      clearSessionJar()
    }
    return { ok: false, error: "登录已失效" }
  } catch (error) {
    return { ok: false, error: `网络错误：${String(error)}` }
  }
}

/* -------------------------------------------------------------------------- */
/*  Cache                                                                     */
/* -------------------------------------------------------------------------- */

export function saveCache(bundle: Bundle): void {
  Storage.set(CACHE_KEY, bundle)
}

export function loadCache(): Bundle | null {
  try {
    const raw = Storage.get<Bundle>(CACHE_KEY)
    if (!raw || typeof raw !== "object" || typeof raw.dataRemainMB !== "number") return null
    return raw
  } catch {
    return null
  }
}
