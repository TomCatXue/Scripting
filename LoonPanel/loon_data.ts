// @ts-nocheck
/// <reference path="./global.d.ts" />
import { fetch } from "scripting"
import { formatTime } from "./theme"
import {
  clearIpCache,
  fetchIPInfoData,
  getCachedIpInfo,
  type LoonIpInfo,
} from "./ip_data"

export const DEFAULT_MCP_ENDPOINT = "http://127.0.0.1:9270/mcp"
export const MCP_ENDPOINT_KEY = "loon_panel_mcp_endpoint_v1"
export const MCP_TOKEN_KEY = "loon_panel_mcp_token_v1"
export const LOON_CACHE_KEY = "loon_panel_cache_v1"
export const CACHE_TTL_MS = 60 * 1000
export const MCP_TIMEOUT_SECONDS = 5
export const MCP_PROTOCOL_VERSION = "2025-06-18"

export type LoonConnections = {
  total?: number
  direct?: number
  proxy?: number
  reject?: number
}

export type LoonPanelData = {
  serviceId: "loon"
  configured: boolean
  connected?: boolean
  uploadBytes?: number
  downloadBytes?: number
  totalBytes?: number
  directBytes?: number
  proxyBytes?: number
  connections: LoonConnections
  startedAt?: number
  uptimeSeconds?: number
  proxyMode?: string
  flowMode?: string
  activeProfile?: string
  globalPolicy?: string
  version?: string
  vpnIp?: string
  vpnLocation?: string
  nodeName?: string
  trafficSource?: "status" | "requestStats" | "none"
  ipInfo?: LoonIpInfo
  updatedAt: number
  hasTrafficData: boolean
  stale?: boolean
  errorText?: string
}

export const DEFAULT_LOON_DATA: LoonPanelData = {
  serviceId: "loon",
  configured: false,
  connections: {},
  updatedAt: 0,
  hasTrafficData: false,
  errorText: "请先在设置页填写 Loon MCP 地址和授权 Key",
}

export type LoonMcpConfig = {
  endpoint: string
  token: string
}

type CacheEnvelope = {
  expiresAt: number
  data: LoonPanelData
}

let serial = 0

function readStorage<T>(key: string): T | null {
  try {
    return (
      Storage.get<T>(key, { shared: true }) ??
      Storage.get<T>(key)
    ) as T | null
  } catch {
    return null
  }
}

function writeStorage(key: string, value: any): void {
  try {
    Storage.set(key, value, { shared: true })
    Storage.set(key, value)
  } catch {}
}

function removeStorage(key: string): void {
  try {
    Storage.remove(key, { shared: true })
    Storage.remove(key)
  } catch {}
}

export function normalizeMcpEndpoint(raw?: string): string {
  let value = String(raw || "").trim()
  if (!value) return DEFAULT_MCP_ENDPOINT
  if (!/^https?:\/\//i.test(value)) {
    const authority = value.split(/[/?#]/, 1)[0].replace(/^.*@/, "")
    const host = authority.startsWith("[")
      ? authority.slice(1, authority.indexOf("]"))
      : authority.replace(/:\d+$/, "")
    const tailscaleHost = /(?:^|\.)(?:ts\.net|beta\.tailscale\.net)$/i.test(host)
    value = `${tailscaleHost ? "https" : "http"}://${value}`
  }
  if (/^https?:\/\/[^/?#]+\/?$/i.test(value)) {
    value = value.replace(/\/+$/g, "") + "/mcp"
  } else {
    value = value.replace(/\/+$/g, "")
  }
  return value
}

export function loadMcpConfig(): LoonMcpConfig {
  const endpoint = normalizeMcpEndpoint(
    readStorage<string>(MCP_ENDPOINT_KEY) || DEFAULT_MCP_ENDPOINT
  )
  let token = ""
  try {
    token = String(Keychain.get(MCP_TOKEN_KEY) || "").trim()
  } catch {}
  return { endpoint, token }
}

export function saveMcpConfig(endpoint: string, token: string): LoonMcpConfig {
  const next: LoonMcpConfig = {
    endpoint: normalizeMcpEndpoint(endpoint),
    token: String(token || "").trim(),
  }
  writeStorage(MCP_ENDPOINT_KEY, next.endpoint)
  try {
    if (next.token) Keychain.set(MCP_TOKEN_KEY, next.token)
    else if (Keychain.contains(MCP_TOKEN_KEY)) Keychain.remove(MCP_TOKEN_KEY)
  } catch {}
  return next
}

export function hasLoonConfig(): boolean {
  const config = loadMcpConfig()
  return Boolean(config.endpoint && config.token)
}

function isRecord(value: any): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function numberValue(value: any): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : undefined
  }
  if (typeof value === "string" && value.trim()) {
    const n = Number(value)
    return Number.isFinite(n) && n >= 0 ? n : undefined
  }
  return undefined
}

function pickNumber(objects: any[], keys: string[]): number | undefined {
  for (const object of objects) {
    if (!isRecord(object)) continue
    for (const key of keys) {
      const value = numberValue(object[key])
      if (value !== undefined) return value
    }
  }
  return undefined
}

function labelOf(value: any): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim()
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  if (isRecord(value)) {
    for (const key of ["name", "label", "value", "id"]) {
      if (typeof value[key] === "string" && value[key].trim()) {
        return value[key].trim()
      }
    }
  }
  return undefined
}

function pickLabel(objects: any[], keys: string[]): string | undefined {
  for (const object of objects) {
    if (!isRecord(object)) continue
    for (const key of keys) {
      const value = labelOf(object[key])
      if (value !== undefined) return value
    }
  }
  return undefined
}

function parseConnected(root: Record<string, any>): boolean | undefined {
  for (const key of ["connected", "isRunning", "running"]) {
    if (typeof root[key] === "boolean") return root[key]
  }
  for (const key of ["vpnStatus", "status", "state"]) {
    const value = String(root[key] || "").trim().toLowerCase()
    if (!value) continue
    if (/^(connected|running|on|active|started)$/.test(value)) return true
    if (/^(disconnected|offline|stopped|off|inactive)$/.test(value)) return false
  }
  return undefined
}

function parseConnections(root: Record<string, any>): LoonConnections {
  const nested = [
    root.connections,
    root.connectionStats,
    root.connectionsStats,
    root.stats?.connections,
    root.session?.connections,
    root.traffic?.connections,
  ].find(isRecord)

  const total =
    pickNumber(nested ? [nested] : [], [
      "total",
      "count",
      "active",
      "totalConnections",
      "connectionCount",
    ]) ??
    numberValue(root.connections) ??
    pickNumber([root], [
      "totalConnections",
      "connectionCount",
      "activeConnections",
      "activeConns",
    ])

  const direct = pickNumber(nested ? [nested] : [], [
    "direct",
    "directConnections",
  ])
  const proxy = pickNumber(nested ? [nested] : [], [
    "proxy",
    "proxyConnections",
  ])
  const reject = pickNumber(nested ? [nested] : [], [
    "reject",
    "rejected",
    "blocked",
    "rejectConnections",
  ])

  return {
    ...(total !== undefined ? { total } : {}),
    ...(direct !== undefined ? { direct } : {}),
    ...(proxy !== undefined ? { proxy } : {}),
    ...(reject !== undefined ? { reject } : {}),
  }
}

export function parseLoonStatus(raw: any): LoonPanelData {
  const root =
    isRecord(raw) && isRecord(raw.data) && !raw.traffic && !raw.flowMode
      ? raw.data
      : isRecord(raw)
        ? raw
        : {}
  if (!isRecord(root) || Object.keys(root).length === 0) {
    throw new Error("未识别到 Loon 状态")
  }

  const trafficObjects = [
    root.traffic,
    root.traffic?.bytes,
    root.trafficStats,
    root.trafficStats?.bytes,
    root.payloadTraffic,
    root.payloadTraffic?.bytes,
    root.payload,
    root.payload?.bytes,
    root.stats?.traffic,
    root.stats?.trafficStats,
    root.stats?.bytes,
    root.stats,
    root.session?.traffic,
    root.session?.trafficStats,
    root.session?.stats,
    root.session,
    root,
  ].filter(isRecord)

  const uploadBytes = pickNumber(trafficObjects, [
    "uploadBytes",
    "uploadedBytes",
    "bytesUploaded",
    "uploaded",
    "upload",
    "uploadTrafficBytes",
    "sentBytes",
    "bytesSent",
    "txBytes",
    "tx",
  ])
  const downloadBytes = pickNumber(trafficObjects, [
    "downloadBytes",
    "downloadedBytes",
    "bytesDownloaded",
    "downloaded",
    "download",
    "downloadTrafficBytes",
    "receivedBytes",
    "bytesReceived",
    "rxBytes",
    "rx",
  ])
  const directBytes = pickNumber(trafficObjects, [
    "directBytes",
    "bytesDirect",
    "direct",
    "directTrafficBytes",
  ])
  const proxyBytes = pickNumber(trafficObjects, [
    "proxyBytes",
    "bytesProxy",
    "proxy",
    "proxyTrafficBytes",
  ])
  let totalBytes = pickNumber(trafficObjects, [
    "totalBytes",
    "totalTrafficBytes",
    "totalTraffic",
    "bytesTotal",
  ])
  if (totalBytes === undefined) {
    totalBytes = pickNumber(
      trafficObjects.filter((object) => object !== root),
      ["total"]
    )
  }
  if (totalBytes === undefined && (uploadBytes !== undefined || downloadBytes !== undefined)) {
    totalBytes = (uploadBytes ?? 0) + (downloadBytes ?? 0)
  }

  let startedAt = pickNumber([root, root.session], [
    "startedAt",
    "sessionStartedAt",
    "startTime",
  ])
  if (startedAt !== undefined && startedAt > 0 && startedAt < 1e11) {
    startedAt *= 1000
  }

  const uptimeSeconds = pickNumber([root, root.session], [
    "uptimeSeconds",
    "uptime",
    "durationSeconds",
  ])

  const connections = parseConnections(root)
  const hasTrafficData =
    uploadBytes !== undefined ||
    downloadBytes !== undefined ||
    totalBytes !== undefined ||
    directBytes !== undefined ||
    proxyBytes !== undefined

  return {
    serviceId: "loon",
    configured: true,
    connected: parseConnected(root),
    ...(uploadBytes !== undefined ? { uploadBytes } : {}),
    ...(downloadBytes !== undefined ? { downloadBytes } : {}),
    ...(totalBytes !== undefined ? { totalBytes } : {}),
    ...(directBytes !== undefined ? { directBytes } : {}),
    ...(proxyBytes !== undefined ? { proxyBytes } : {}),
    connections,
    ...(startedAt !== undefined ? { startedAt } : {}),
    ...(uptimeSeconds !== undefined ? { uptimeSeconds } : {}),
    ...(pickLabel([root], ["proxyMode", "appliedProxyMode", "proxy_mode"])
      ? { proxyMode: pickLabel([root], ["proxyMode", "appliedProxyMode", "proxy_mode"]) }
      : {}),
    ...(pickLabel([root], ["flowMode", "mode", "runningMode"])
      ? { flowMode: pickLabel([root], ["flowMode", "mode", "runningMode"]) }
      : {}),
    ...(pickLabel([root], ["activeProfile", "profile", "active_profile"])
      ? { activeProfile: pickLabel([root], ["activeProfile", "profile", "active_profile"]) }
      : {}),
    ...(pickLabel([root], ["globalPolicy", "globalGroup", "globalProxy", "global_policy"])
      ? {
          globalPolicy: pickLabel([root], [
            "globalPolicy",
            "globalGroup",
            "globalProxy",
            "global_policy",
          ]),
        }
      : {}),
    ...(pickLabel([root], ["appVersion", "version", "build"])
      ? { version: pickLabel([root], ["appVersion", "version", "build"]) }
      : {}),
    ...(pickLabel([root], ["vpnIp", "externalIp", "publicIp", "ipAddress"])
      ? {
          vpnIp: pickLabel([root], [
            "vpnIp",
            "externalIp",
            "publicIp",
            "ipAddress",
          ]),
        }
      : {}),
    ...(pickLabel([root], ["vpnLocation", "location", "region"])
      ? {
          vpnLocation: pickLabel([root], ["vpnLocation", "location", "region"]),
        }
      : {}),
    ...(pickLabel([root], ["nodeName", "node", "selectedPolicy", "currentNode"])
      ? {
          nodeName: pickLabel([root], [
            "nodeName",
            "node",
            "selectedPolicy",
            "currentNode",
          ]),
        }
      : {}),
    updatedAt: Date.now(),
    hasTrafficData,
    trafficSource: hasTrafficData ? "status" : "none",
  }
}

function errorMessage(error: any): string {
  if (typeof error === "string" && error.trim()) return error.trim()
  if (error?.message) return String(error.message)
  try {
    return JSON.stringify(error)
  } catch {
    return "未知错误"
  }
}

function decodeMcpPacket(raw: string, id: number): any {
  const text = String(raw || "").trim()
  if (!text) throw new Error("Loon MCP 返回为空")

  const candidates: string[] = []
  if (text.startsWith("{") || text.startsWith("[")) {
    candidates.push(text)
  } else {
    for (const frame of text.split(/\r?\n\r?\n/)) {
      const data = frame
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n")
      if (data) candidates.push(data)
    }
    if (!candidates.length) candidates.push(text)
  }

  for (const candidate of candidates) {
    try {
      const packet = JSON.parse(candidate)
      if (packet && String(packet.id) === String(id) && (packet.result || packet.error)) {
        return packet
      }
      if (packet && (packet.result || packet.error)) return packet
    } catch {}
  }
  throw new Error("未收到有效的 MCP 回复，请检查端口和协议")
}

function mcpErrorText(result: any): string {
  const content = Array.isArray(result?.content) ? result.content : []
  const text = content
    .map((item: any) => (typeof item?.text === "string" ? item.text : ""))
    .filter(Boolean)
    .join(" ")
  return text || errorMessage(result)
}

function unwrapMcpResult(result: any): any {
  if (!result) return null
  if (result.structuredContent && typeof result.structuredContent === "object") {
    return result.structuredContent
  }
  const content = Array.isArray(result.content) ? result.content : []
  const text =
    content.find((item: any) => typeof item?.text === "string")?.text || ""
  if (text) {
    try {
      return JSON.parse(text)
    } catch {
      return { text }
    }
  }
  return result
}

function friendlyMcpFailure(tool: string, raw: any): Error {
  const message = errorMessage(raw)
  if (/unauthori[sz]ed|authentication|invalid.?token|鉴权/i.test(message)) {
    return new Error("MCP 鉴权失败，请检查 Loon 授权 Key")
  }
  if (/permission|denied|forbidden|disabled|权限/i.test(message)) {
    return new Error(`Loon 未授权 ${tool}`)
  }
  if (/not found|unknown tool|not supported/i.test(message)) {
    return new Error(`当前 Loon 版本未提供 ${tool}`)
  }
  return new Error(`Loon MCP 调用失败（${tool}）：${message}`)
}

export async function callMcpTool(
  tool: string,
  args: Record<string, any> = {},
  override?: Partial<LoonMcpConfig>
): Promise<any> {
  const current = loadMcpConfig()
  const config: LoonMcpConfig = {
    endpoint: normalizeMcpEndpoint(override?.endpoint ?? current.endpoint),
    token: String(override?.token ?? current.token ?? "").trim(),
  }
  if (!config.token) throw new Error("未配置 Loon MCP 授权 Key")

  const id = ++serial
  let response: any
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      timeout: MCP_TIMEOUT_SECONDS,
      allowInsecureRequest: /^http:\/\//i.test(config.endpoint),
      handleRedirect: async () => null,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
        Authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name: tool, arguments: args },
      }),
    })
  } catch {
    throw new Error("无法连接 Loon MCP，请检查开关、地址、端口与 Tailscale 状态")
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("MCP 鉴权失败，请检查 Loon 授权 Key")
  }
  if (!response.ok) throw new Error(`Loon MCP HTTP ${response.status}`)

  let raw = ""
  try {
    raw = await response.text()
  } catch {
    throw new Error("无法读取 Loon MCP 响应")
  }

  const packet = decodeMcpPacket(raw, id)
  if (packet.error) throw friendlyMcpFailure(tool, packet.error)
  if (packet.result?.isError) {
    throw friendlyMcpFailure(tool, mcpErrorText(packet.result))
  }
  return unwrapMcpResult(packet.result)
}

export function formatBytes(value?: number): string {
  if (value === undefined || value === null) return "--"
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes < 0) return "--"
  if (bytes === 0) return "0 B"
  const units = ["B", "KB", "MB", "GB", "TB"]
  let index = 0
  let size = bytes
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024
    index++
  }
  const text = index === 0 ? String(Math.round(size)) : size.toFixed(1)
  return `${text.replace(/\.0$/, "")} ${units[index]}`
}

export function formatDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "--"
  const total = Math.round(seconds)
  if (total < 60) return `${total} 秒`
  if (total < 3600) return `${Math.floor(total / 60)} 分`
  if (total < 86400) {
    return `${Math.floor(total / 3600)} 时 ${Math.floor((total % 3600) / 60)} 分`
  }
  return `${Math.floor(total / 86400)} 天 ${Math.floor((total % 86400) / 3600)} 时`
}

export function flowModeText(mode?: string): string {
  const value = String(mode || "").trim().toLowerCase()
  if (["0", "direct"].includes(value)) return "全局直连"
  if (["1", "rule", "auto", "filter"].includes(value)) return "规则分流"
  if (["2", "global", "proxy"].includes(value)) return "全局代理"
  return mode ? String(mode) : "--"
}

export function proxyModeText(mode?: string): string {
  const value = String(mode || "").trim().toLowerCase()
  if (value === "tun_only") return "TUN"
  if (value === "http_proxy_tun") return "HTTP 代理 + TUN"
  return mode ? String(mode) : "--"
}

export function getLoonData(): LoonPanelData {
  const cached = readStorage<any>(LOON_CACHE_KEY)
  const data = isRecord(cached?.data) ? cached.data : isRecord(cached) ? cached : null
  if (!data) return { ...DEFAULT_LOON_DATA, connections: {} }
  return {
    ...DEFAULT_LOON_DATA,
    ...data,
    connections: isRecord(data.connections) ? { ...data.connections } : {},
    ...(data.ipInfo || getCachedIpInfo()
      ? { ipInfo: data.ipInfo || getCachedIpInfo() || undefined }
      : {}),
    configured: data.configured ?? true,
    updatedAt: numberValue(data.updatedAt) ?? 0,
  }
}

function saveLoonData(data: LoonPanelData): void {
  const envelope: CacheEnvelope = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    data,
  }
  writeStorage(LOON_CACHE_KEY, envelope)
}

async function fetchLoonStatusWithTraffic(
  config: LoonMcpConfig
): Promise<LoonPanelData> {
  const raw = await callMcpTool("loon_status", {}, config)
  const status = parseLoonStatus(raw)
  if (status.uploadBytes !== undefined && status.downloadBytes !== undefined) {
    return status
  }

  // 某些 Loon 版本只在请求记录统计里返回上下行；仅作为
  // loon_status 缺少流量字段时的兼容兜底，不改变默认口径。
  try {
    const statsRaw = await callMcpTool("loon_request_stats", {}, config)
    const stats = parseLoonStatus(statsRaw)
    if (stats.uploadBytes === undefined && stats.downloadBytes === undefined) {
      return status
    }
    return {
      ...status,
      ...(stats.uploadBytes !== undefined ? { uploadBytes: stats.uploadBytes } : {}),
      ...(stats.downloadBytes !== undefined ? { downloadBytes: stats.downloadBytes } : {}),
      ...(stats.totalBytes !== undefined ? { totalBytes: stats.totalBytes } : {}),
      ...(stats.directBytes !== undefined ? { directBytes: stats.directBytes } : {}),
      ...(stats.proxyBytes !== undefined ? { proxyBytes: stats.proxyBytes } : {}),
      connections: {
        ...status.connections,
        ...(stats.connections.total !== undefined ? { total: stats.connections.total } : {}),
        ...(stats.connections.direct !== undefined ? { direct: stats.connections.direct } : {}),
        ...(stats.connections.proxy !== undefined ? { proxy: stats.connections.proxy } : {}),
        ...(stats.connections.reject !== undefined ? { reject: stats.connections.reject } : {}),
      },
      hasTrafficData: true,
      trafficSource: "requestStats",
    }
  } catch {
    return status
  }
}

export function clearLoonCache(): void {
  removeStorage(LOON_CACHE_KEY)
  clearIpCache()
}

export async function fetchLoonData(forceRefresh = false): Promise<LoonPanelData> {
  const config = loadMcpConfig()
  if (!config.token) {
    return {
      ...DEFAULT_LOON_DATA,
      connections: {},
      configured: false,
      errorText: "请先在设置页填写 Loon MCP 授权 Key",
    }
  }

  if (!forceRefresh) {
    const cached = readStorage<CacheEnvelope>(LOON_CACHE_KEY)
    if (cached?.data && cached.expiresAt > Date.now()) {
      return {
        ...DEFAULT_LOON_DATA,
        ...cached.data,
        connections: isRecord(cached.data.connections) ? { ...cached.data.connections } : {},
        configured: true,
      }
    }
  }

  try {
    const parsed = await fetchLoonStatusWithTraffic(config)
    const data: LoonPanelData = {
      ...parsed,
      configured: true,
      stale: false,
      updatedAt: Date.now(),
      errorText: undefined,
    }
    saveLoonData(data)
    return data
  } catch (error) {
    const message = errorMessage(error)
    const cached = getLoonData()
    if (cached.configured && (cached.hasTrafficData || cached.flowMode || cached.connections.total !== undefined)) {
      return {
        ...cached,
        stale: true,
        errorText: `刷新失败：${message}，展示 ${formatTime(cached.updatedAt)} 的缓存`,
      }
    }
    return {
      ...DEFAULT_LOON_DATA,
      connections: {},
      configured: true,
      errorText: `Loon MCP 获取失败：${message}`,
    }
  }
}

export async function refreshLoonData(): Promise<LoonPanelData> {
  return fetchLoonData(true)
}

export async function fetchLoonSnapshot(
  forceRefresh = false
): Promise<LoonPanelData> {
  const status = await fetchLoonData(forceRefresh)
  const cachedIp = status.ipInfo || getCachedIpInfo() || undefined
  let ipInfo = cachedIp
  if (forceRefresh || !cachedIp || (cachedIp.updatedAt && Date.now() - cachedIp.updatedAt > 5 * 60 * 1000)) {
    const fetched = await withTimeout(
      fetchIPInfoData({
        force: forceRefresh,
        vpnConnected: status.connected === true ? true : undefined,
        timeout: 2,
      }),
      1300
    )
    if (fetched) ipInfo = fetched
  }
  return ipInfo ? { ...status, ipInfo } : status
}

export async function refreshLoonSnapshot(): Promise<LoonPanelData> {
  return fetchLoonSnapshot(true)
}

export async function testMcpConnection(
  endpoint: string,
  token: string
): Promise<{ ok: boolean; data?: LoonPanelData; message: string }> {
  try {
    const data = await fetchLoonStatusWithTraffic({ endpoint, token })
    const traffic = data.hasTrafficData
      ? `下行 ${formatBytes(data.downloadBytes)} · 上行 ${formatBytes(data.uploadBytes)}`
      : "当前版本未返回流量字段"
    return {
      ok: true,
      data,
      message: `连接成功 · ${flowModeText(data.flowMode)} · ${traffic}`,
    }
  } catch (error) {
    return { ok: false, message: errorMessage(error) }
  }
}

export function withTimeout<T>(job: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        resolve(null)
      }
    }, ms)
    job.then(
      (value) => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          resolve(value)
        }
      },
      () => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          resolve(null)
        }
      }
    )
  })
}
