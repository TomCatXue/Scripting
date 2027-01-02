// @ts-nocheck
/// <reference path="./global.d.ts" />
import { Device, fetch } from "scripting"

const GEO_APIS = [
  "https://ipwho.is/?lang=zh-CN",
  "http://ip-api.com/json/?lang=zh-CN",
  "https://ipapi.co/json/",
]

const CHINA_IP_APIS = [
  "https://myip.ipip.net",
  "https://api.ipify.org?format=json",
  "https://checkip.amazonaws.com",
]

const RISK_KEYWORDS = {
  dataCenter: [
    "数据中心",
    "Amazon",
    "Google",
    "Tencent",
    "Alibaba",
    "Cloudflare",
    "IDC",
    "DMIT",
    "Vultr",
    "DigitalOcean",
    "Linode",
    "OVH",
  ],
  homeBroadband: [
    "电信",
    "移动",
    "联通",
    "宽带",
    "Comcast",
    "Verizon",
    "ChinaNet",
    "家庭",
    "住宅",
  ],
  highRiskCountries: ["俄罗斯", "印度", "乌克兰"],
  vpnKeywords: ["VPN", "Proxy", "Tunnel", "虚拟", "加速器", "节点"],
}

export type LoonIpInfo = {
  ip: string
  country: string
  countryCode: string
  regionName: string
  city: string
  isp: string
  org: string
  as: string
  lat?: number
  lon?: number
  riskValue: number
  purityValue: number
  isNative: string
  isHomeBroadband: string
  vpnStatus: string
  vpnConfidence: number
  vpnMethod: string
  updatedAt: number
  stale?: boolean
}

type GeoInfo = {
  ip: string
  country: string
  countryCode: string
  regionName: string
  city: string
  isp: string
  org: string
  as: string
  lat?: number
  lon?: number
}

const IP_CACHE_KEY = "loon_panel_ip_cache_v1"
const IP_CACHE_TTL_MS = 5 * 60 * 1000
const IP_CACHE_STALE_MS = 30 * 60 * 1000

const LOCATION_ALIASES: Record<string, string> = {
  "東京": "东京都",
  "東京都": "东京都",
  "东京": "东京都",
  "东京都": "东京都",
  "tokyo": "东京都",
  "tokyo metropolis": "东京都",
  "tokyo-to": "东京都",
}

function cleanLocationPart(value: any): string {
  return String(value || "")
    .replace(/[\u3000\s]+/g, " ")
    .trim()
}

function normalizeLocationPart(value: any): string {
  const cleaned = cleanLocationPart(value)
  if (!cleaned) return ""
  return LOCATION_ALIASES[cleaned.toLowerCase()] || cleaned
}

function locationKey(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·・._-]+/g, "")
    .replace(/(都|府|县|県|省|州|市)$/u, "")
}

export function formatIpLocation(
  info?: Pick<LoonIpInfo, "country" | "regionName" | "city"> | null,
  fallback?: string
): string {
  const parts: string[] = []
  const seen = new Set<string>()
  for (const raw of [info?.country, info?.regionName, info?.city]) {
    const value = normalizeLocationPart(raw)
    if (!value) continue
    const key = locationKey(value)
    if (!key || seen.has(key)) continue
    seen.add(key)
    parts.push(value)
  }
  if (parts.length) return parts.join(" ")
  return cleanLocationPart(fallback) || "--"
}

function readCache(): LoonIpInfo | null {
  try {
    const value =
      Storage.get<LoonIpInfo>(IP_CACHE_KEY, { shared: true }) ||
      Storage.get<LoonIpInfo>(IP_CACHE_KEY)
    if (value && typeof value === "object" && value.ip) return value
  } catch {}
  return null
}

function writeCache(value: LoonIpInfo): void {
  try {
    Storage.set(IP_CACHE_KEY, value, { shared: true })
    Storage.set(IP_CACHE_KEY, value)
  } catch {}
}

export function clearIpCache(): void {
  try {
    Storage.remove(IP_CACHE_KEY, { shared: true })
    Storage.remove(IP_CACHE_KEY)
  } catch {}
}

function isPrivateIP(ip: string): boolean {
  const parts = String(ip || "").split(".").map(Number)
  if (parts.length !== 4) return false
  if (parts[0] === 10) return true
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true
  if (parts[0] === 192 && parts[1] === 168) return true
  if (parts[0] === 127) return true
  return false
}

function hasVpnInterface(): boolean {
  try {
    const interfaces = Device.networkInterfaces()
    const words = ["utun", "ppp", "ipsec", "tun", "tap", "wireguard", "wg"]
    for (const [name, addresses] of Object.entries<any>(interfaces)) {
      if (!words.some((word) => name.toLowerCase().includes(word))) continue
      if ((addresses || []).some((address: any) => !address.isInternal && address.family === "IPv4")) {
        return true
      }
    }
  } catch {}
  return false
}

function analyzeISP(isp: string, org: string) {
  const combined = `${isp || ""} ${org || ""}`.toLowerCase()
  const isDataCenter = RISK_KEYWORDS.dataCenter.some((word) =>
    combined.includes(word.toLowerCase())
  )
  const isHomeBroadband = RISK_KEYWORDS.homeBroadband.some((word) =>
    combined.includes(word.toLowerCase())
  )
  const isVPNService = RISK_KEYWORDS.vpnKeywords.some((word) =>
    combined.includes(word.toLowerCase())
  )
  let confidence = 50
  if (isDataCenter) confidence += 30
  if (isVPNService) confidence += 20
  if (isHomeBroadband) confidence -= 20
  return {
    isDataCenter,
    isHomeBroadband,
    isVPNService,
    confidence: Math.max(0, Math.min(100, confidence)),
  }
}

function isOverseas(info: GeoInfo): boolean {
  if (info.countryCode && info.countryCode !== "CN") return true
  return Boolean(info.country && !info.country.includes("中国"))
}

function detectVPNStatus(
  info: GeoInfo,
  chinaIP: string | null,
  vpnConnected?: boolean
) {
  const isp = analyzeISP(info.isp, info.org)
  const localVPN = hasVpnInterface()
  let score = 0
  let isProxy = false
  let proxyType = ""
  const methods: string[] = []
  const isV6 = (value: string | null) => Boolean(value && value.includes(":"))
  const comparableChinaIP =
    chinaIP && isV6(chinaIP) === isV6(info.ip) ? chinaIP : null

  if (comparableChinaIP && comparableChinaIP !== info.ip) {
    isProxy = true
    proxyType = "分流代理"
    score += 50
    methods.push("IP分流")
  }
  if (!comparableChinaIP && isOverseas(info)) {
    isProxy = true
    proxyType = "代理"
    score += 45
    methods.push("海外IP")
  }
  if (localVPN || vpnConnected) {
    score += 40
    methods.push(vpnConnected ? "Loon VPN" : "VPN接口")
  }
  if (isp.isVPNService) {
    score += 35
    methods.push("VPN服务商")
  } else if (isp.isDataCenter) {
    score += 25
    methods.push("数据中心")
  }
  if (isp.isHomeBroadband && !isp.isDataCenter) {
    score -= 20
    methods.push("家宽特征")
  }

  let confidence = isp.confidence
  confidence = score > 0 ? Math.min(95, confidence + score) : Math.max(5, confidence)
  const isVPN = score >= 60
  if (isProxy && (localVPN || vpnConnected)) {
    return {
      isVPN: true,
      isProxy: true,
      proxyType: "VPN",
      confidence: Math.min(95, confidence),
      method: methods.join("+") || "Loon VPN",
    }
  }
  return {
    isVPN,
    isProxy,
    proxyType,
    confidence,
    method: methods.length ? methods.join("+") : "直连",
  }
}

function calculateIpData(
  info: GeoInfo,
  chinaIP: string | null,
  vpnConnected?: boolean
): LoonIpInfo {
  const vpn = detectVPNStatus(info, chinaIP, vpnConnected)
  const isp = analyzeISP(info.isp, info.org)
  let riskValue = 0
  if (vpn.isVPN || vpn.isProxy) riskValue += vpn.confidence * 0.5
  if (isp.isDataCenter) riskValue += 20
  if (isp.isHomeBroadband) riskValue -= 15
  if (RISK_KEYWORDS.highRiskCountries.some((word) => info.country.includes(word))) {
    riskValue += 25
  }
  riskValue = Math.max(0, Math.min(100, Math.round(riskValue)))

  let vpnStatusText = "未连接"
  if (vpn.isVPN) vpnStatusText = "已连接"
  else if (vpn.isProxy) vpnStatusText = vpn.proxyType

  return {
    ...info,
    riskValue,
    purityValue: 100 - riskValue,
    isNative: riskValue < 50 ? "原生" : "非原生",
    isHomeBroadband: isp.isHomeBroadband ? "家宽" : "非家宽",
    vpnStatus: vpnStatusText,
    vpnConfidence: vpn.confidence,
    vpnMethod: vpn.method,
    updatedAt: Date.now(),
  }
}

function normalizeGeo(raw: any): GeoInfo | null {
  if (!raw || raw.success === false) return null
  if (raw.query && raw.status === "success") {
    return {
      ip: raw.query,
      lat: Number(raw.lat) || 0,
      lon: Number(raw.lon) || 0,
      country: raw.country ?? "",
      countryCode: raw.countryCode ?? "",
      regionName: raw.regionName ?? "",
      city: raw.city ?? "",
      isp: raw.isp ?? "",
      org: raw.org ?? "",
      as: raw.as ?? "",
    }
  }
  if (raw.ip && raw.country_code && raw.latitude !== undefined && raw.isp !== undefined) {
    return {
      ip: raw.ip,
      lat: Number(raw.latitude) || 0,
      lon: Number(raw.longitude) || 0,
      country: raw.country_name ?? "",
      countryCode: raw.country_code ?? "",
      regionName: raw.region ?? "",
      city: raw.city ?? "",
      isp: raw.org ?? "",
      org: raw.org ?? "",
      as: raw.asn ? `AS${raw.asn}` : "",
    }
  }
  if (raw.ip) {
    const connection = raw.connection ?? {}
    return {
      ip: raw.ip,
      lat: Number(raw.latitude) || 0,
      lon: Number(raw.longitude) || 0,
      country: raw.country ?? "",
      countryCode: raw.country_code ?? "",
      regionName: raw.region ?? "",
      city: raw.city ?? "",
      isp: connection.isp || connection.org || "",
      org: connection.org || connection.isp || "",
      as: connection.asn ? `AS${connection.asn}` : "",
    }
  }
  return null
}

export async function fetchGeoInfo(timeout = 4): Promise<GeoInfo | null> {
  for (const api of GEO_APIS) {
    try {
      const response = await fetch(api, { timeout })
      if (!response.ok) continue
      const info = normalizeGeo(await response.json())
      if (info) return info
    } catch {}
  }
  return null
}

export async function fetchChinaIP(timeout = 2): Promise<string | null> {
  for (const api of CHINA_IP_APIS) {
    try {
      const response = await fetch(api, { timeout })
      if (!response.ok) continue
      const text = await response.text()
      let ip: string | null = null
      try {
        const json = JSON.parse(text)
        ip = json.ip || json.query || json.origin || null
      } catch {
        const match =
          text.match(/\d{1,3}(?:\.\d{1,3}){3}/) ||
          text.match(/[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){2,7}/i)
        ip = match ? match[0] : null
      }
      if (ip && !isPrivateIP(ip)) return ip
    } catch {}
  }
  return null
}

export function getCachedIpInfo(): LoonIpInfo | null {
  const cache = readCache()
  if (!cache) return null
  return cache
}

export async function fetchIPInfoData(options: {
  force?: boolean
  vpnConnected?: boolean
  timeout?: number
} = {}): Promise<LoonIpInfo | null> {
  const cache = readCache()
  if (!options.force && cache && Date.now() - cache.updatedAt < IP_CACHE_TTL_MS) {
    return cache
  }

  const timeout = options.timeout ?? 4
  const [geo, chinaIP] = await Promise.all([
    fetchGeoInfo(timeout),
    fetchChinaIP(Math.min(2, timeout)),
  ])
  if (geo) {
    const info = calculateIpData(geo, chinaIP, options.vpnConnected)
    writeCache(info)
    return info
  }
  if (cache && Date.now() - cache.updatedAt < IP_CACHE_STALE_MS) {
    return { ...cache, stale: true }
  }
  return null
}

export function purityColorValue(riskValue: number): "green" | "orange" | "red" {
  if (riskValue > 60) return "red"
  if (riskValue > 20) return "orange"
  return "green"
}
