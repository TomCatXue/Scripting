import type { WidgetSnapshot, WidgetStyle } from "./store"
import type { WidgetTrip } from "./model"

export type WidgetFamilyKey =
  | "systemSmall"
  | "systemMedium"
  | "systemLarge"
  | "systemExtraLarge"
  | "systemExtraLargePortrait"
  | "accessoryCircular"
  | "accessoryRectangular"
  | "accessoryInline"

export type WidgetStyleSlot = "systemSmall" | "systemMedium" | "systemLarge" | "accessory"
export type WidgetDefaults = Partial<Record<WidgetStyleSlot, WidgetStyle>>

export interface WidgetStyleDef {
  id: WidgetStyle
  name: string
  kind: string
  description: string
  parameter: string
  families: WidgetFamilyKey[]
}

export interface WidgetFamilyDef {
  id: WidgetFamilyKey
  name: string
  width: number
  height: number
  slot: WidgetStyleSlot
  accessory?: boolean
}

const DESKTOP_FAMILIES: WidgetFamilyKey[] = ["systemSmall", "systemMedium", "systemLarge", "systemExtraLarge", "systemExtraLargePortrait"]
const ACCESSORY_FAMILIES: WidgetFamilyKey[] = ["accessoryRectangular", "accessoryCircular", "accessoryInline"]
const ALL_FAMILIES: WidgetFamilyKey[] = [...DESKTOP_FAMILIES, ...ACCESSORY_FAMILIES]

export const WIDGET_STYLES: WidgetStyleDef[] = [
  {
    id: "auto",
    name: "系统行程卡",
    kind: "系统",
    description: "跟随系统深浅色的行程卡，突出出发时间、路线、登机口/检票口和座位；大号顶部为全出血路线图。",
    parameter: "自动",
    families: ALL_FAMILIES,
  },
  {
    id: "boarding",
    name: "登机牌",
    kind: "出行",
    description: "深蓝登机牌视觉，突出机场代码、航班号、登机口和座位；大号顶部融合全出血路线图，火车行程会自动切换为铁路车票。",
    parameter: "登机牌",
    families: DESKTOP_FAMILIES,
  },
  {
    id: "rail",
    name: "铁路车票",
    kind: "出行",
    description: "暖白票面配铁路红强调，显示车次、车站、出发到达时间、检票口和车厢座位；大号顶部融合全出血路线图。",
    parameter: "火车票",
    families: DESKTOP_FAMILIES,
  },
  {
    id: "agenda",
    name: "日程列表",
    kind: "日程",
    description: "iOS 日程式列表，中号显示两条、大号显示多条待出发行程；大号顶部融合第一程路线图。",
    parameter: "日程",
    families: DESKTOP_FAMILIES,
  },
]

export const WIDGET_FAMILIES: WidgetFamilyDef[] = [
  { id: "systemSmall", name: "小组件 · 小", width: 158, height: 158, slot: "systemSmall" },
  { id: "systemMedium", name: "小组件 · 中", width: 338, height: 158, slot: "systemMedium" },
  { id: "systemLarge", name: "小组件 · 大", width: 338, height: 354, slot: "systemLarge" },
  { id: "accessoryRectangular", name: "锁屏长条", width: 172, height: 76, slot: "accessory", accessory: true },
  { id: "accessoryCircular", name: "锁屏圆形", width: 76, height: 76, slot: "accessory", accessory: true },
  { id: "accessoryInline", name: "锁屏一行", width: 240, height: 26, slot: "accessory", accessory: true },
]

export function widgetFamilyDef(family: string): WidgetFamilyDef | undefined {
  return WIDGET_FAMILIES.find(item => item.id === family)
}

export function styleSlot(family: string): WidgetStyleSlot {
  if (family === "systemSmall") return "systemSmall"
  if (family === "systemMedium") return "systemMedium"
  if (family === "systemLarge" || family === "systemExtraLarge" || family === "systemExtraLargePortrait") return "systemLarge"
  return "accessory"
}

export function stylesForFamily(family: string): WidgetStyleDef[] {
  const def = widgetFamilyDef(family)
  if (!def || def.accessory) return [WIDGET_STYLES[0]]
  return WIDGET_STYLES.filter(style => style.families.includes(def.id))
}

export function defaultStyleFor(family: string, settings: { widgetStyle: WidgetStyle; widgetDefaults?: WidgetDefaults }): WidgetStyle {
  const slot = styleSlot(family)
  const chosen = settings.widgetDefaults?.[slot]
  if (chosen) return chosen
  return slot === "accessory" ? "auto" : settings.widgetStyle
}

export function sampleSnapshot(now = Date.now()): WidgetSnapshot {
  const flightAt = new Date(now + 5 * 60 * 60_000)
  const railAt = new Date(now + 29 * 60 * 60_000)
  const nextFlightAt = new Date(now + 53 * 60 * 60_000)
  const trips: WidgetTrip[] = [
    {
      id: "sample-flight",
      kind: "flight",
      source: "umetrip",
      code: "MU5101",
      airline: "东方航空",
      from: "北京首都国际机场 T2",
      to: "上海虹桥国际机场 T2",
      fromCode: "PEK",
      toCode: "SHA",
      departAt: flightAt.toISOString(),
      arriveAt: new Date(flightAt.getTime() + 2 * 60 * 60_000 + 20 * 60_000).toISOString(),
      terminal: "T2",
      gate: "C12",
      seat: "32A",
      cabin: "经济舱",
      passenger: "张*",
      status: "upcoming",
      hasCode: true,
      updatedAt: now,
    },
    {
      id: "sample-rail",
      kind: "rail",
      source: "12306",
      code: "G101",
      from: "北京南站",
      to: "上海虹桥站",
      departAt: railAt.toISOString(),
      arriveAt: new Date(railAt.getTime() + 4 * 60 * 60_000 + 58 * 60_000).toISOString(),
      gate: "12B",
      coach: "05",
      seat: "12A",
      cabin: "二等座",
      passenger: "张*",
      status: "upcoming",
      hasCode: true,
      updatedAt: now,
    },
    {
      id: "sample-flight-next",
      kind: "flight",
      source: "ctrip",
      code: "CA1831",
      airline: "中国国航",
      from: "北京首都国际机场 T3",
      to: "广州白云国际机场 T1",
      fromCode: "PEK",
      toCode: "CAN",
      departAt: nextFlightAt.toISOString(),
      arriveAt: new Date(nextFlightAt.getTime() + 3 * 60 * 60_000 + 15 * 60_000).toISOString(),
      terminal: "T3",
      gate: "D18",
      seat: "18F",
      cabin: "经济舱",
      passenger: "张*",
      status: "upcoming",
      hasCode: false,
      updatedAt: now,
    },
  ]
  return { version: 1, trips, updatedAt: now, lastSyncAt: now }
}
