import type { Trip, TripSource } from "./model"
import { hasRailCookies } from "./railway12306"
import { loadSettings, loadSyncState, loadTrips } from "./store"

export type PlatformId =
  | "12306"
  | "ctrip"
  | "fliggy"
  | "qunar"
  | "ly"
  | "umetrip"
  | "variflight"
  | "zhixing"
  | "gaotie"
  | "wallet"

export type PlatformLoginMode = "direct" | "web" | "calendar" | "import"

export interface PlatformDef {
  id: PlatformId
  name: string
  shortName: string
  icon: string
  color: string
  mode: PlatformLoginMode
  description: string
  loginUrl?: string
  tripUrl?: string
  allowedHosts?: string[]
  authCookieNames?: string[]
  calendarPattern?: RegExp
}

export interface PlatformStatusInfo {
  connected: boolean
  label: string
  detail: string
  modeLabel: string
}

export const PLATFORMS: PlatformDef[] = [
  {
    id: "12306",
    name: "铁路 12306",
    shortName: "12306",
    icon: "12306.jpg",
    color: "#E64A45",
    mode: "direct",
    description: "官方扫码或网页登录，读取本人订单和 12306 电子客票二维码。",
    loginUrl: "https://kyfw.12306.cn/otn/resources/login.html",
    allowedHosts: ["12306.cn"],
  },
  {
    id: "ctrip",
    name: "携程旅行",
    shortName: "携程",
    icon: "ctrip.jpg",
    color: "#287DFA",
    mode: "web",
    description: "官方网页登录后可打开本人订单页；行程可同时通过日历桥接。",
    loginUrl: "https://accounts.ctrip.com/H5Login?from=https%3A%2F%2Fm.ctrip.com%2Fwebapp%2Fmyctrip%2Forders%2Fallorders.html",
    tripUrl: "https://m.ctrip.com/webapp/myctrip/orders/allorders.html",
    allowedHosts: ["ctrip.com", "trip.com"],
    authCookieNames: ["cticket"],
    calendarPattern: /携程|ctrip/i,
  },
  {
    id: "fliggy",
    name: "飞猪旅行",
    shortName: "飞猪",
    icon: "fliggy.jpg",
    color: "#FF6A00",
    mode: "web",
    description: "使用淘宝/飞猪官方账号登录，打开飞猪本人订单页。",
    loginUrl: "https://login.taobao.com/member/login.jhtml?redirectURL=https%3A%2F%2Fh5.m.taobao.com%2Ftrip%2Fhome%2Findex.html",
    tripUrl: "https://market.m.taobao.com/app/trip/rx-order-list-new/pages/index",
    allowedHosts: ["taobao.com", "alitrip.com", "fliggy.com", "tmall.com"],
    authCookieNames: ["unb", "cookie2"],
    calendarPattern: /飞猪|fliggy|alitrip/i,
  },
  {
    id: "qunar",
    name: "去哪儿旅行",
    shortName: "去哪儿",
    icon: "qunar.jpg",
    color: "#00A6A7",
    mode: "web",
    description: "官方网页登录，订单页和日历桥接均可作为行程来源。",
    loginUrl: "https://user.qunar.com/passport/login.jsp?ret=http%3A%2F%2Forder.qunar.com%2F",
    tripUrl: "https://order.qunar.com/",
    allowedHosts: ["qunar.com"],
    calendarPattern: /去哪儿|qunar/i,
  },
  {
    id: "ly",
    name: "同程旅行",
    shortName: "同程",
    icon: "ly.jpg",
    color: "#FF7A00",
    mode: "web",
    description: "官方网页登录，行程可通过同程日历或文本导入。",
    loginUrl: "https://passport.ly.com/",
    allowedHosts: ["ly.com"],
    calendarPattern: /同程|ly\.com/i,
  },
  {
    id: "umetrip",
    name: "航旅纵横",
    shortName: "航旅纵横",
    icon: "umetrip.jpg",
    color: "#2367E8",
    mode: "calendar",
    description: "移动 H5 已转下载页，不抓取私有接口；读取官方写入系统日历的行程。",
    calendarPattern: /航旅纵横|umetrip/i,
  },
  {
    id: "variflight",
    name: "飞常准",
    shortName: "飞常准",
    icon: "variflight.jpg",
    color: "#1677FF",
    mode: "calendar",
    description: "通过飞常准写入系统日历的行程和官方入口展示航班。",
    calendarPattern: /飞常准|variflight/i,
  },
  {
    id: "zhixing",
    name: "智行火车票",
    shortName: "智行",
    icon: "zhixing.jpg",
    color: "#287DFA",
    mode: "calendar",
    description: "智行写入系统日历的火车票行程可自动进入列表。",
    calendarPattern: /智行|zhixing/i,
  },
  {
    id: "gaotie",
    name: "高铁管家",
    shortName: "高铁管家",
    icon: "gaotie.jpg",
    color: "#E5484D",
    mode: "calendar",
    description: "高铁管家写入系统日历的火车票行程可自动进入列表。",
    calendarPattern: /高铁管家|gaotie/i,
  },
  {
    id: "wallet",
    name: "Apple 钱包登机牌",
    shortName: "钱包",
    icon: "wallet",
    color: "#111111",
    mode: "import",
    description: "导入官方 .pkpass，读取真实字段和二维码 / Code 128 条码。",
  },
]

export function platformById(id: PlatformId): PlatformDef {
  return PLATFORMS.find(item => item.id === id) ?? PLATFORMS[0]
}

export function sourceToPlatformId(source?: TripSource | string): PlatformId | null {
  if (source === "pkpass") return "wallet"
  if (PLATFORMS.some(item => item.id === source)) return source as PlatformId
  return null
}

export function platformIconForSource(source?: TripSource | string): PlatformId | null {
  return sourceToPlatformId(source)
}

export function platformOfficialUrl(id: PlatformId): string {
  const def = platformById(id)
  if (id === "12306") return "https://kyfw.12306.cn/otn/view/index.html"
  if (def.tripUrl) return def.tripUrl
  if (def.loginUrl) return def.loginUrl
  if (id === "umetrip") return "https://www.umetrip.com"
  if (id === "variflight") return "https://www.variflight.com"
  if (id === "ly") return "https://www.ly.com"
  if (id === "zhixing") return "https://www.suanya.com"
  if (id === "gaotie") return "https://www.gaotie.cn"
  if (id === "wallet") return "https://support.apple.com/guide/wallet/welcome/ios"
  return ""
}

export function officialUrlForTrip(trip: Pick<Trip, "kind" | "source">): string {
  const id = sourceToPlatformId(trip.source)
  if (id) return platformOfficialUrl(id)
  return trip.kind === "rail" ? "https://kyfw.12306.cn/otn/view/index.html" : "https://www.umetrip.com"
}

const SESSION_KEY = (id: PlatformId) => `trippal.platform.session.${id}`

function keychain(): any | null {
  try { return (globalThis as any).Keychain ?? null } catch { return null }
}

export function loadPlatformCookies(id: PlatformId): any[] {
  try {
    const raw = keychain()?.get(SESSION_KEY(id))
    if (!raw) return []
    const parsed = JSON.parse(String(raw))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function hasPlatformSession(id: PlatformId): boolean {
  if (id === "12306") return hasRailCookies()
  return loadPlatformCookies(id).length > 0
}

export function savePlatformSession(id: PlatformId, cookies: any[]): boolean {
  try {
    return keychain()?.set(SESSION_KEY(id), JSON.stringify(cookies), {
      accessibility: "first_unlock_this_device",
    }) !== false
  } catch {
    return false
  }
}

export function clearPlatformSession(id: PlatformId): void {
  try { keychain()?.remove(SESSION_KEY(id)) } catch { }
}

export function platformCalendarReady(settings = loadSettings(), trips = loadTrips()): boolean {
  return settings.calendarIds.length > 0 || trips.some(trip => !!trip.calendarId)
}

export function platformConnected(id: PlatformId, trips = loadTrips(), settings = loadSettings()): boolean {
  if (id === "12306") return hasRailCookies()
  const def = platformById(id)
  if (def.mode === "calendar") {
    if (trips.some(trip => trip.source === id)) return true
    return settings.calendarIds.length > 0 && settings.calendarTitles.some(title => !!def.calendarPattern?.test(title))
  }
  if (def.mode === "import") {
    return trips.some(trip => trip.source === "pkpass")
  }
  return hasPlatformSession(id)
}

export function platformStatus(id: PlatformId, trips = loadTrips(), settings = loadSettings()): PlatformStatusInfo {
  const def = platformById(id)
  const connected = platformConnected(id, trips, settings)
  const sync = loadSyncState()
  if (def.mode === "direct") {
    const error = sync.last12306Error
    return {
      connected,
      label: !connected ? "未登录" : error ? (/失效|登录|验证/.test(error) ? "登录已失效" : "同步失败") : "已登录",
      detail: !connected ? "官方扫码或网页登录" : error || (sync.last12306At ? "已同步本人行程" : "已登录，等待同步"),
      modeLabel: "账号直连",
    }
  }
  if (def.mode === "web") {
    return {
      connected,
      label: connected ? "账号已登录" : "未登录",
      detail: connected ? "已保存官方网页会话，可打开行程页或读取本页" : "打开官方网页登录，只保存本机 Keychain",
      modeLabel: "官方网页",
    }
  }
  if (def.mode === "calendar") {
    const count = trips.filter(trip => trip.source === id).length
    return {
      connected,
      label: connected ? "日历已授权" : "未授权",
      detail: connected ? (count ? `已读取 ${count} 条行程` : `已选择 ${settings.calendarIds.length} 个行程日历`) : "读取官方写入系统日历的行程",
      modeLabel: "日历桥接",
    }
  }
  const count = trips.filter(trip => trip.source === "pkpass").length
  return {
    connected,
    label: connected ? "已导入" : "未导入",
    detail: connected ? `已导入 ${count} 份登机牌` : "从 Files 导入 .pkpass 官方登机牌",
    modeLabel: "本地导入",
  }
}

export function connectedPlatforms(trips = loadTrips(), settings = loadSettings()): PlatformDef[] {
  return PLATFORMS.filter(item => platformConnected(item.id, trips, settings))
}
