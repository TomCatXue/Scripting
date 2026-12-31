export type ConnectorCategoryId = "life" | "productivity" | "health" | "device"
export type ConnectorId =
  | "calendar"
  | "reminders"
  | "alarms"
  | "contacts"
  | "fileSystem"
  | "clipboard"
  | "photos"
  | "health"
  | "location"
  | "homeKit"

export type ConnectorCategory = {
  id: ConnectorCategoryId
  name: string
  icon: string
}

export type ConnectorDef = {
  id: ConnectorId
  name: string
  description: string
  icon: string
  color: string
  category: ConnectorCategoryId
  permission: ConnectorId
}

export const CATEGORIES: ConnectorCategory[] = [
  { id: "life", name: "生活", icon: "sparkles" },
  { id: "productivity", name: "效率", icon: "bolt.fill" },
  { id: "health", name: "健康", icon: "heart" },
  { id: "device", name: "设备", icon: "cpu" },
]

export const CONNECTORS: ConnectorDef[] = [
  {
    id: "calendar",
    name: "日历",
    description: "安排日程，准时提醒每一件事",
    icon: "calendar",
    color: "systemRed",
    category: "life",
    permission: "calendar",
  },
  {
    id: "reminders",
    name: "提醒事项",
    description: "记下待办，到点替你惦记",
    icon: "checklist",
    color: "systemOrange",
    category: "life",
    permission: "reminders",
  },
  {
    id: "alarms",
    name: "闹钟",
    description: "定好闹钟，重要时刻不迟到",
    icon: "alarm.fill",
    color: "systemBlue",
    category: "life",
    permission: "alarms",
  },
  {
    id: "contacts",
    name: "通讯录",
    description: "按姓名查找联系人与号码",
    icon: "person.crop.circle.fill",
    color: "systemGreen",
    category: "productivity",
    permission: "contacts",
  },
  {
    id: "fileSystem",
    name: "文件",
    description: "读取与整理文件、文档和附件",
    icon: "folder.fill",
    color: "systemIndigo",
    category: "productivity",
    permission: "fileSystem",
  },
  {
    id: "clipboard",
    name: "剪贴板",
    description: "在脚本与 App 之间传递文本",
    icon: "doc.on.clipboard",
    color: "systemPurple",
    category: "productivity",
    permission: "clipboard",
  },
  {
    id: "photos",
    name: "照片",
    description: "挑选照片，理解画面与回忆",
    icon: "photo.on.rectangle.angled",
    color: "systemPink",
    category: "productivity",
    permission: "photos",
  },
  {
    id: "health",
    name: "健康",
    description: "查看步数、睡眠和运动趋势",
    icon: "heart.fill",
    color: "systemRed",
    category: "health",
    permission: "health",
  },
  {
    id: "location",
    name: "位置",
    description: "获取当前位置，出门心里有数",
    icon: "location.fill",
    color: "systemTeal",
    category: "device",
    permission: "location",
  },
  {
    id: "homeKit",
    name: "家庭",
    description: "控制灯光、场景与智能家居",
    icon: "house.fill",
    color: "systemOrange",
    category: "device",
    permission: "homeKit",
  },
]

export const ALL_CATEGORY = "all" as const
export type CategoryFilter = typeof ALL_CATEGORY | ConnectorCategoryId

export type ConnectorToolParams = {
  title?: string
  description?: string
  suggestedIds?: unknown
  requiredIds?: unknown
  finishLabel?: string
  mode?: string
}

export type NormalizedToolParams = {
  title: string
  description: string
  suggestedIds: ConnectorId[]
  requiredIds: ConnectorId[]
  invalidRequiredIds: string[]
  finishLabel: string
  mode: "suggest" | "manage"
}

export type ConnectorToolPayload = {
  connectedIds: ConnectorId[]
  newlyConnectedIds: ConnectorId[]
  suggestedIds: ConnectorId[]
  requiredIds: ConnectorId[]
  missingRequiredIds: ConnectorId[]
  invalidRequiredIds: string[]
  completed: boolean
  connectors: Array<{
    id: ConnectorId
    name: string
    permission: ConnectorId
  }>
}

const CONNECTOR_IDS = new Set<string>(CONNECTORS.map(item => item.id))
const CATEGORY_IDS = new Set<string>(CATEGORIES.map(item => item.id))
const CONNECTOR_MAP = new Map<string, ConnectorDef>(CONNECTORS.map(item => [item.id, item]))

export function isConnectorId(value: unknown): value is ConnectorId {
  return typeof value === "string" && CONNECTOR_IDS.has(value)
}

export function connectorById(id: string): ConnectorDef | undefined {
  return CONNECTOR_MAP.get(id)
}

function rawIdList(value: unknown): unknown[] {
  let source: unknown[] = []
  if (Array.isArray(value)) {
    source = value
  } else if (typeof value === "string") {
    const trimmed = value.trim()
    if (!trimmed) return []
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) source = parsed
      else if (typeof parsed === "string") source = [parsed]
    } catch {
      source = [trimmed]
    }
  }
  return source
}

export function normalizeConnectorIds(value: unknown): ConnectorId[] {
  const source = rawIdList(value)
  const seen = new Set<ConnectorId>()
  const result: ConnectorId[] = []
  for (const item of source) {
    if (!isConnectorId(item) || seen.has(item)) continue
    seen.add(item)
    result.push(item)
  }
  return result
}

export function invalidConnectorIds(value: unknown): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of rawIdList(value)) {
    if (isConnectorId(item)) continue
    const text = String(item ?? "")
    if (seen.has(text)) continue
    seen.add(text)
    result.push(text)
  }
  return result
}

export function normalizeCategoryFilter(value: unknown, fallback: CategoryFilter = ALL_CATEGORY): CategoryFilter {
  return value === ALL_CATEGORY || (typeof value === "string" && CATEGORY_IDS.has(value))
    ? (value as CategoryFilter)
    : fallback
}

export function connectedConnectors(ids: ConnectorId[]): ConnectorDef[] {
  const enabled = new Set(normalizeConnectorIds(ids))
  return CONNECTORS.filter(item => enabled.has(item.id))
}

export function availableConnectors(ids: ConnectorId[], filter: CategoryFilter = ALL_CATEGORY): ConnectorDef[] {
  const enabled = new Set(normalizeConnectorIds(ids))
  return CONNECTORS.filter(item => !enabled.has(item.id) && (filter === ALL_CATEGORY || item.category === filter))
}

export function availableGroups(
  ids: ConnectorId[],
  filter: CategoryFilter = ALL_CATEGORY
): Array<{ category: ConnectorCategory; items: ConnectorDef[] }> {
  const available = availableConnectors(ids, filter)
  return CATEGORIES
    .map(category => ({
      category,
      items: available.filter(item => item.category === category.id),
    }))
    .filter(group => group.items.length > 0)
}

export function connectedSummary(ids: ConnectorId[]): {
  count: number
  names: string[]
  text: string
} {
  const defs = connectedConnectors(ids)
  const names = defs.map(item => item.name)
  if (names.length === 0) return { count: 0, names, text: "还没有连接" }
  if (names.length === 1) return { count: 1, names, text: names[0] }
  if (names.length === 2) return { count: 2, names, text: `${names[0]}、${names[1]}` }
  return { count: names.length, names, text: `${names[0]}、${names[1]}等 ${names.length} 个` }
}

export function normalizeToolParams(params: ConnectorToolParams | null | undefined): NormalizedToolParams {
  const raw = params && typeof params === "object" ? params : {}
  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "应用连接",
    description:
      typeof raw.description === "string" && raw.description.trim()
        ? raw.description.trim()
        : "只连接你需要的能力，授权范围由你决定。",
    suggestedIds: normalizeConnectorIds(raw.suggestedIds),
    requiredIds: normalizeConnectorIds(raw.requiredIds),
    invalidRequiredIds: invalidConnectorIds(raw.requiredIds),
    finishLabel: typeof raw.finishLabel === "string" && raw.finishLabel.trim() ? raw.finishLabel.trim() : "完成",
    mode: raw.mode === "manage" ? "manage" : "suggest",
  }
}

export function buildToolPayload(input: {
  connectedIds: unknown
  newlyConnectedIds?: unknown
  suggestedIds?: unknown
  requiredIds?: unknown
  invalidRequiredIds?: unknown
}): ConnectorToolPayload {
  const connectedIds = normalizeConnectorIds(input.connectedIds)
  const connectedSet = new Set(connectedIds)
  const newlyConnectedIds = normalizeConnectorIds(input.newlyConnectedIds).filter(id => connectedSet.has(id))
  const suggestedIds = normalizeConnectorIds(input.suggestedIds)
  const requiredIds = normalizeConnectorIds(input.requiredIds)
  const missingRequiredIds = requiredIds.filter(id => !connectedSet.has(id))
  const invalidRequiredIds = invalidConnectorIds(input.invalidRequiredIds)
  return {
    connectedIds,
    newlyConnectedIds,
    suggestedIds,
    requiredIds,
    missingRequiredIds,
    invalidRequiredIds,
    completed: missingRequiredIds.length === 0 && invalidRequiredIds.length === 0,
    connectors: connectedIds.map(id => {
      const def = CONNECTOR_MAP.get(id)!
      return { id: def.id, name: def.name, permission: def.permission }
    }),
  }
}

export function toAssistantText(payload: ConnectorToolPayload): string {
  return JSON.stringify(payload)
}

export function toUserSummary(payload: ConnectorToolPayload): string {
  const names = payload.connectors.map(item => item.name)
  const missingNames = payload.missingRequiredIds
    .map(id => CONNECTOR_MAP.get(id)?.name ?? id)
  const invalidText = payload.invalidRequiredIds.length > 0
    ? `；无效的必需能力 ID：${payload.invalidRequiredIds.join("、")}`
    : ""
  const base = names.length === 0
    ? "当前没有已连接的能力"
    : `已连接 ${names.length} 项：${names.join("、")}`
  const newNames = payload.newlyConnectedIds
    .map(id => CONNECTOR_MAP.get(id)?.name)
    .filter((name): name is string => !!name)
  const newText = newNames.length > 0 ? `；本次新连接：${newNames.join("、")}` : ""
  if (missingNames.length > 0) {
    return `${base}${newText}；尚未连接必需能力：${missingNames.join("、")}${invalidText}。`
  }
  return `${base}${newText}${invalidText}。`
}
