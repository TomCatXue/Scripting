import {
  buildWidgetTrips,
  mergeTrips,
  sortTrips,
  tripDedupeKey,
  type Trip,
  type TripKind,
  type WidgetTrip,
} from "./model"
import { cleanupExpiredCodes, hasTripCode, removeTripCode, tripCodeKey } from "./codes"

export type WidgetStyle = "auto" | "boarding" | "rail" | "agenda"
export type WidgetDefaults = Partial<Record<"systemSmall" | "systemMedium" | "systemLarge" | "accessory", WidgetStyle>>

export interface TripSettings {
  widgetStyle: WidgetStyle
  widgetDefaults: WidgetDefaults
  widgetAutoRefresh: boolean
  refreshIntervalMin: number
  maskPassenger: boolean
  calendarIds: string[]
  calendarTitles: string[]
}

export interface WidgetSnapshot {
  version: 1
  trips: WidgetTrip[]
  updatedAt: number
  lastSyncAt: number
}

export interface SyncState {
  last12306At: number
  lastCalendarAt: number
  last12306Error?: string
  lastCalendarError?: string
  lastFullAt: number
}

export const SETTINGS_KEY = "trippal.settings.v1"
export const TRIPS_KEY = "trippal.trips.v1"
export const SNAPSHOT_KEY = "trippal.snapshot.v1"
export const SYNC_STATE_KEY = "trippal.sync.v1"
export const WIDGET_INDEX_KEY = "trippal.widget.index"
export const WIDGET_FORCE_KEY = "trippal.widget.force"

export const DEFAULT_SETTINGS: TripSettings = {
  widgetStyle: "auto",
  widgetDefaults: {},
  widgetAutoRefresh: true,
  refreshIntervalMin: 15,
  maskPassenger: true,
  calendarIds: [],
  calendarTitles: [],
}

export function resolveWidgetStyle(raw: unknown, fallback: WidgetStyle = "auto"): WidgetStyle {
  const value = String(raw ?? "").trim().toLowerCase()
  if (!value) return fallback
  if (value === "auto" || value === "system" || value.includes("自动") || value.includes("系统")) return "auto"
  if (value === "boarding" || value.includes("登机")) return "boarding"
  if (value === "rail" || value.includes("火车") || value.includes("铁路")) return "rail"
  if (value === "agenda" || value.includes("日程") || value.includes("列表")) return "agenda"
  return fallback
}

export function loadSettings(): TripSettings {
  const saved = Storage.get<Partial<TripSettings>>(SETTINGS_KEY, { shared: true }) ??
    Storage.get<Partial<TripSettings>>(SETTINGS_KEY) ?? {}
  const merged = { ...DEFAULT_SETTINGS, ...saved }
  return {
    ...merged,
    widgetStyle: resolveWidgetStyle(merged.widgetStyle, DEFAULT_SETTINGS.widgetStyle),
    widgetDefaults: normalizeWidgetDefaults(merged.widgetDefaults, resolveWidgetStyle(merged.widgetStyle, DEFAULT_SETTINGS.widgetStyle)),
    widgetAutoRefresh: merged.widgetAutoRefresh !== false,
    refreshIntervalMin: Math.max(5, Number(merged.refreshIntervalMin) || DEFAULT_SETTINGS.refreshIntervalMin),
    maskPassenger: merged.maskPassenger !== false,
    calendarIds: Array.isArray(merged.calendarIds) ? merged.calendarIds.map(String) : [],
    calendarTitles: Array.isArray(merged.calendarTitles) ? merged.calendarTitles.map(String) : [],
  }
}

export function saveSettings(next: TripSettings): void {
  const style = resolveWidgetStyle(next.widgetStyle, DEFAULT_SETTINGS.widgetStyle)
  const normalized: TripSettings = {
    ...next,
    widgetStyle: style,
    widgetDefaults: normalizeWidgetDefaults(next.widgetDefaults, style),
    refreshIntervalMin: Math.max(5, Number(next.refreshIntervalMin) || DEFAULT_SETTINGS.refreshIntervalMin),
    calendarIds: Array.isArray(next.calendarIds) ? next.calendarIds.map(String) : [],
    calendarTitles: Array.isArray(next.calendarTitles) ? next.calendarTitles.map(String) : [],
  }
  Storage.set(SETTINGS_KEY, normalized, { shared: true })
  try { Storage.set(SETTINGS_KEY, normalized) } catch { }
}

function normalizeWidgetDefaults(raw: unknown, fallback: WidgetStyle): WidgetDefaults {
  const input = raw && typeof raw === "object" ? raw as Record<string, unknown> : {}
  const out: WidgetDefaults = {}
  for (const slot of ["systemSmall", "systemMedium", "systemLarge", "accessory"] as const) {
    if (input[slot] !== undefined && input[slot] !== null && String(input[slot]).trim() !== "") {
      out[slot] = resolveWidgetStyle(input[slot], fallback)
    }
  }
  return out
}

export function patchSettings(patch: Partial<TripSettings>): TripSettings {
  const next = { ...loadSettings(), ...patch }
  saveSettings(next)
  return loadSettings()
}

export function loadTrips(): Trip[] {
  const raw = Storage.get<Trip[]>(TRIPS_KEY)
  return Array.isArray(raw) ? raw.filter(item => item && item.id && item.kind) : []
}

export function saveTrips(trips: Trip[]): Trip[] {
  const sorted = sortTrips(trips)
  Storage.set(TRIPS_KEY, sorted)
  return sorted
}

export function loadSyncState(): SyncState {
  const saved = Storage.get<Partial<SyncState>>(SYNC_STATE_KEY) ?? {}
  return {
    last12306At: Number(saved.last12306At) || 0,
    lastCalendarAt: Number(saved.lastCalendarAt) || 0,
    last12306Error: saved.last12306Error ? String(saved.last12306Error) : undefined,
    lastCalendarError: saved.lastCalendarError ? String(saved.lastCalendarError) : undefined,
    lastFullAt: Number(saved.lastFullAt) || 0,
  }
}

export function patchSyncState(patch: Partial<SyncState>): SyncState {
  const next = { ...loadSyncState(), ...patch }
  Storage.set(SYNC_STATE_KEY, next)
  return next
}

export function upsertTrip(trip: Trip): Trip[] {
  const existing = loadTrips()
  const byId = existing.findIndex(item => item.id === trip.id)
  let next: Trip[]
  if (byId >= 0) {
    next = existing.map(item => item.id === trip.id ? { ...item, ...trip, createdAt: item.createdAt || trip.createdAt } : item)
  } else {
    next = mergeTrips(existing, [trip])
  }
  return saveTrips(next)
}

export function deleteTripById(id: string): Trip[] {
  const existing = loadTrips()
  const target = existing.find(trip => trip.id === id)
  const next = existing.filter(trip => trip.id !== id)
  if (target) {
    const key = tripCodeKey(target)
    if (!next.some(trip => tripCodeKey(trip) === key)) removeTripCode(key)
  }
  return saveTrips(next)
}

export function updateTrip(id: string, patch: Partial<Trip>): Trip[] {
  return saveTrips(loadTrips().map(trip => trip.id === id ? { ...trip, ...patch, id: trip.id, updatedAt: Date.now() } : trip))
}

export function buildSnapshot(trips: Trip[], now = Date.now()): WidgetSnapshot {
  const settings = loadSettings()
  const sync = loadSyncState()
  return {
    version: 1,
    trips: buildWidgetTrips(trips, {
      maskPassenger: settings.maskPassenger,
      hasCode: hasTripCode,
      now,
    }),
    updatedAt: now,
    lastSyncAt: sync.lastFullAt || now,
  }
}

export function snapshotPath(): string {
  try { return `${FileManager.appGroupDocumentsDirectory}/trippal/widget.json` } catch { return "" }
}

export function writeSnapshot(snapshot: WidgetSnapshot): boolean {
  let ok = false
  try {
    Storage.set(SNAPSHOT_KEY, JSON.stringify(snapshot), { shared: true })
    ok = true
  } catch { }
  try {
    const path = snapshotPath()
    if (path) {
      const slash = path.lastIndexOf("/")
      const dir = slash >= 0 ? path.slice(0, slash) : ""
      if (dir && !FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
      FileManager.writeAsStringSync(path, JSON.stringify(snapshot))
      ok = true
    }
  } catch { }
  return ok
}

export function loadSnapshot(): WidgetSnapshot | null {
  try {
    const path = snapshotPath()
    if (path && FileManager.existsSync(path)) {
      const parsed = JSON.parse(FileManager.readAsStringSync(path) || "null")
      if (parsed && Array.isArray(parsed.trips)) return parsed as WidgetSnapshot
    }
  } catch { }
  try {
    const raw = Storage.get<string>(SNAPSHOT_KEY, { shared: true })
    if (raw) {
      const parsed = JSON.parse(String(raw))
      if (parsed && Array.isArray(parsed.trips)) return parsed as WidgetSnapshot
    }
  } catch { }
  return null
}

export function syncSnapshot(trips = loadTrips(), now = Date.now()): WidgetSnapshot {
  cleanupExpiredCodes(trips, now)
  const snapshot = buildSnapshot(trips, now)
  writeSnapshot(snapshot)
  return snapshot
}

export function setWidgetIndex(index: number): void {
  Storage.set(WIDGET_INDEX_KEY, Math.max(0, Math.floor(index)), { shared: true })
}

export function getWidgetIndex(): number {
  return Math.max(0, Math.floor(Number(Storage.get<number>(WIDGET_INDEX_KEY, { shared: true }) ?? 0) || 0))
}

export function markWidgetForceRefresh(): void {
  Storage.set(WIDGET_FORCE_KEY, Date.now(), { shared: true })
}

export function consumeWidgetForceRefresh(maxAgeMs = 30_000): boolean {
  try {
    const at = Number(Storage.get<number>(WIDGET_FORCE_KEY, { shared: true }) ?? 0)
    if (!at || Date.now() - at > maxAgeMs) return false
    Storage.remove(WIDGET_FORCE_KEY, { shared: true })
    return true
  } catch {
    return false
  }
}

export function countTripsByKind(trips: Trip[]): Record<TripKind, number> {
  return {
    flight: trips.filter(trip => trip.kind === "flight").length,
    rail: trips.filter(trip => trip.kind === "rail").length,
  }
}

export function tripKeyOf(trip: Trip): string {
  return tripDedupeKey(trip)
}
