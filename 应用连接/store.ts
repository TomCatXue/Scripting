import { Script } from "scripting"
import {
  connectorById,
  normalizeConnectorIds,
  type ConnectorId,
} from "./connectors"

export const CONNECTOR_STORAGE_KEY = "connectors:enabled:v1"

export type ConnectFailureCode = "denied" | "unavailable" | "failed"

export type ConnectResult =
  | {
      ok: true
      enabledIds: ConnectorId[]
    }
  | {
      ok: false
      enabledIds: ConnectorId[]
      code: ConnectFailureCode
      message: string
    }

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message
  return String(error ?? "未知错误")
}

function errorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    return String((error as { code?: unknown }).code ?? "")
  }
  return ""
}

export function loadEnabledIds(): ConnectorId[] {
  try {
    const raw = Storage.get<unknown>(CONNECTOR_STORAGE_KEY)
    if (raw == null) return []
    if (typeof raw === "string") {
      try {
        return normalizeConnectorIds(JSON.parse(raw))
      } catch {
        return []
      }
    }
    return normalizeConnectorIds(raw)
  } catch {
    return []
  }
}

export function saveEnabledIds(ids: unknown): ConnectorId[] {
  const normalized = normalizeConnectorIds(ids)
  Storage.set(CONNECTOR_STORAGE_KEY, normalized)
  return normalized
}

export function disconnectConnector(id: ConnectorId): ConnectorId[] {
  const next = normalizeConnectorIds(loadEnabledIds().filter(item => item !== id))
  return saveEnabledIds(next)
}

export async function connectConnector(id: ConnectorId): Promise<ConnectResult> {
  const def = connectorById(id)
  const current = loadEnabledIds()
  if (!def) {
    return {
      ok: false,
      enabledIds: current,
      code: "failed",
      message: "未知的连接能力。",
    }
  }
  if (current.includes(id)) {
    return { ok: true, enabledIds: current }
  }

  const requestAccess = (Script as any)?.requestAccess
  if (typeof requestAccess !== "function") {
    return {
      ok: false,
      enabledIds: current,
      code: "unavailable",
      message: "当前环境不支持弹出授权面板。请打开独立的「应用连接」脚本完成连接，再回到这里。",
    }
  }

  let granted: unknown
  try {
    granted = await (Script as any).requestAccess([def.permission])
  } catch (error) {
    const code = errorCode(error)
    const message = errorMessage(error)
    if (code === "NO_UI_CONTEXT" || /no ui context|无法.*(弹|授权)/i.test(message)) {
      return {
        ok: false,
        enabledIds: current,
        code: "unavailable",
        message: "当前环境无法弹出授权面板。请打开独立的「应用连接」脚本完成连接，再回到这里。",
      }
    }
    return {
      ok: false,
      enabledIds: current,
      code: "failed",
      message: `连接「${def.name}」失败：${message}`,
    }
  }

  const grantedList = Array.isArray(granted)
    ? granted
    : Array.isArray((granted as { granted?: unknown } | null)?.granted)
      ? (granted as { granted: unknown[] }).granted
      : []

  if (!grantedList.includes(def.permission)) {
    return {
      ok: false,
      enabledIds: current,
      code: "denied",
      message: `未获得「${def.name}」的访问权限。若此前已拒绝，请到「设置 → 脚本权限」中修改。`,
    }
  }

  try {
    const latest = loadEnabledIds()
    if (latest.includes(id)) {
      return { ok: true, enabledIds: latest }
    }
    const enabledIds = saveEnabledIds([...latest, id])
    return { ok: true, enabledIds }
  } catch (error) {
    return {
      ok: false,
      enabledIds: current,
      code: "failed",
      message: `保存「${def.name}」连接状态失败：${errorMessage(error)}`,
    }
  }
}
