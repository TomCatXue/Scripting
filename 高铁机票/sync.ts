import { syncCalendarEvents } from "./calendar"
import {
  loadSnapshot,
  loadTrips,
  loadSettings,
  loadSyncState,
  patchSyncState,
  saveTrips,
  syncSnapshot,
  writeSnapshot,
  type WidgetSnapshot,
} from "./store"
import { hasRailCookies, refreshRail12306 } from "./railway12306"
import { buildWidgetTrips, localDateKey, mergeTrips, normalizeTripCode, replaceCalendarTrips, tripStatusOf, type Trip, type WidgetTrip } from "./model"
import { hasTripCode } from "./codes"

export interface RefreshResult {
  trips: Trip[]
  railState: "ok" | "off" | "expired" | "error" | "skipped"
  calendarState: "ok" | "off" | "error" | "skipped"
  errors: string[]
}

function railTrips(existing: Trip[], incoming: Trip[]): Trip[] {
  const kept = existing.filter(trip => trip.source !== "12306")
  return mergeTrips(kept, incoming)
}

export async function refreshRailOnly(now = Date.now()): Promise<RefreshResult> {
  const existing = loadTrips()
  const rail = await refreshRail12306()
  let trips = existing
  const errors: string[] = []
  if (rail.ok) {
    trips = railTrips(existing, rail.trips)
    saveTrips(trips)
    patchSyncState({ last12306At: now, last12306Error: undefined })
  } else if (rail.state !== "off") {
    errors.push(rail.error || "12306 更新失败")
    patchSyncState({ last12306At: now, last12306Error: rail.error || "12306 更新失败" })
  } else {
    patchSyncState({ last12306Error: undefined })
  }
  if (rail.ok || !loadSnapshot()) syncSnapshot(trips, now)
  if (rail.ok) patchSyncState({ lastFullAt: now })
  return { trips, railState: rail.state, calendarState: "skipped", errors }
}

function widgetKey(trip: Pick<WidgetTrip, "id" | "kind" | "code" | "departAt">): string {
  const code = normalizeTripCode(trip.code, trip.kind)
  const date = localDateKey(trip.departAt)
  return code && date ? `${trip.kind}:${code}:${date}` : trip.id
}

/** Widget 扩展只更新共享快照，不写 App 的私有 Storage，避免两个容器状态分叉。 */
export async function refreshWidget12306(now = Date.now()): Promise<{ ok: boolean; snapshot: WidgetSnapshot | null }> {
  const current = loadSnapshot()
  const rail = await refreshRail12306()
  if (!rail.ok) return { ok: false, snapshot: current }
  const settings = loadSettings()
  const incoming = buildWidgetTrips(rail.trips, {
    maskPassenger: settings.maskPassenger,
    hasCode: hasTripCode,
    now,
  })
  const oldByKey = new Map((current?.trips ?? []).map(trip => [widgetKey(trip), trip]))
  const kept = (current?.trips ?? []).filter(trip => trip.source !== "12306")
  const merged = new Map<string, WidgetTrip>(kept.map(trip => [widgetKey(trip), trip]))
  for (const trip of incoming) {
    const key = widgetKey(trip)
    const old = merged.get(key) ?? oldByKey.get(key)
    if (!old) {
      merged.set(key, trip)
      continue
    }
    merged.set(key, {
      ...old,
      ...trip,
      id: trip.id,
      gate: trip.gate || old.gate,
      seat: trip.seat || old.seat,
      boardingAt: trip.boardingAt || old.boardingAt,
      hasCode: trip.hasCode || old.hasCode,
    })
  }
  const trips = [...merged.values()]
    .map(trip => ({ ...trip, status: tripStatusOf(trip as any, now) }))
    .filter(trip => trip.status !== "cancelled")
    .sort((a, b) => new Date(a.departAt).getTime() - new Date(b.departAt).getTime())
    .slice(0, 8)
  const snapshot: WidgetSnapshot = {
    version: 1,
    trips,
    updatedAt: now,
    lastSyncAt: now,
  }
  writeSnapshot(snapshot)
  return { ok: true, snapshot }
}

export async function refreshCalendarOnly(now = Date.now()): Promise<RefreshResult> {
  const existing = loadTrips()
  const settings = loadSettings()
  if (!settings.calendarIds.length) {
    return { trips: existing, railState: "skipped", calendarState: "off", errors: [] }
  }
  try {
    const incoming = await syncCalendarEvents(settings.calendarIds, { now })
    const trips = replaceCalendarTrips(existing, incoming)
    saveTrips(trips)
    patchSyncState({ lastCalendarAt: now, lastCalendarError: undefined })
    syncSnapshot(trips, now)
    return { trips, railState: "skipped", calendarState: "ok", errors: [] }
  } catch (error) {
    const message = String((error as Error)?.message ?? error)
    patchSyncState({ lastCalendarAt: now, lastCalendarError: message })
    return { trips: existing, railState: "skipped", calendarState: "error", errors: [message] }
  }
}

export async function refreshAll(options: { force?: boolean; now?: number; calendar?: boolean; rail?: boolean } = {}): Promise<RefreshResult> {
  const now = options.now ?? Date.now()
  const settings = loadSettings()
  const state = loadSyncState()
  const interval = settings.refreshIntervalMin * 60_000
  const doRail = options.rail !== false && hasRailCookies()
  const doCalendar = options.calendar !== false && settings.calendarIds.length > 0
  if (!options.force && state.lastFullAt && now - state.lastFullAt < interval) {
    return { trips: loadTrips(), railState: "skipped", calendarState: "skipped", errors: [] }
  }

  const existing = loadTrips()
  const errors: string[] = []
  let trips = existing
  let railState: RefreshResult["railState"] = doRail ? "error" : "off"
  let calendarState: RefreshResult["calendarState"] = doCalendar ? "error" : "off"

  const railPromise = doRail ? refreshRail12306() : Promise.resolve(null)
  const calendarPromise = doCalendar ? syncCalendarEvents(settings.calendarIds, { now }).catch(error => error as Error) : Promise.resolve(null)
  const [railResult, calendarResult] = await Promise.all([railPromise, calendarPromise])

  if (railResult) {
    if (railResult.ok) {
      trips = railTrips(trips, railResult.trips)
      railState = "ok"
      patchSyncState({ last12306At: now, last12306Error: undefined })
    } else {
      railState = railResult.state
      const message = railResult.error || "12306 更新失败"
      if (railState !== "off") errors.push(message)
      patchSyncState({ last12306At: now, last12306Error: railResult.state === "off" ? undefined : message })
    }
  }

  if (calendarResult) {
    if (calendarResult instanceof Error) {
      calendarState = "error"
      const message = calendarResult.message || "日历读取失败"
      errors.push(message)
      patchSyncState({ lastCalendarAt: now, lastCalendarError: message })
    } else {
      trips = replaceCalendarTrips(trips, calendarResult)
      calendarState = "ok"
      patchSyncState({ lastCalendarAt: now, lastCalendarError: undefined })
    }
  }

  const succeeded = railState === "ok" || calendarState === "ok"
  const allOff = !doRail && !doCalendar
  if (succeeded || allOff) {
    saveTrips(trips)
    syncSnapshot(trips, now)
    patchSyncState({ lastFullAt: now })
  }
  return { trips, railState, calendarState, errors }
}
