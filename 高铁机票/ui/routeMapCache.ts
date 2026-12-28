import { Script } from "scripting"
import type { WidgetTrip } from "../model"
import {
  coordinatesOf,
  normalizedMapPoint,
  routeMapCacheKey,
  routeRegion,
  type MapPoint,
} from "../routeMap"

export type MapAppearance = "light" | "dark"

interface CachedPositions {
  from: MapPoint
  to: MapPoint
}

interface CachedRouteRecord {
  key: string
  renderVersion: number
  width: number
  height: number
  updatedAt: number
  positions: Partial<Record<MapAppearance, CachedPositions>>
}

interface CacheIndex {
  version: 1
  routes: CachedRouteRecord[]
}

export interface RouteMapSnapshot {
  image: UIImage
  from: MapPoint
  to: MapPoint
}

export const ROUTE_MAP_WIDTH = 338
export const ROUTE_MAP_HEIGHT = 168
export const ROUTE_MAP_VISIBLE_HEIGHT = 144
const MAP_RENDER_VERSION = 2

const MAP_DIR = "trippal/maps"
const INDEX_FILE = "cache.json"
const MAX_CACHED_ROUTES = 8
const imageCache = new Map<string, UIImage>()
let prepareChain: Promise<boolean> = Promise.resolve(false)

function mapDirectory(): string {
  return `${FileManager.appGroupDocumentsDirectory}/${MAP_DIR}`
}

function indexFile(): string {
  return `${mapDirectory()}/${INDEX_FILE}`
}

function imageFile(key: string, appearance: MapAppearance): string {
  return `${mapDirectory()}/${key}-${appearance}.jpg`
}

function ensureDirectory(): void {
  const dir = mapDirectory()
  if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
}

function readIndex(): CacheIndex {
  try {
    ensureDirectory()
    if (!FileManager.existsSync(indexFile())) return { version: 1, routes: [] }
    const parsed = JSON.parse(FileManager.readAsStringSync(indexFile()) || "null")
    if (parsed?.version === 1 && Array.isArray(parsed.routes)) {
      return {
        version: 1,
        routes: parsed.routes.filter((record: unknown): record is CachedRouteRecord => {
          const item = record as CachedRouteRecord
          return !!item && typeof item.key === "string" && !!item.positions && typeof item.positions === "object"
        }),
      }
    }
  } catch { }
  return { version: 1, routes: [] }
}

function writeIndex(index: CacheIndex): void {
  ensureDirectory()
  const kept = [...index.routes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CACHED_ROUTES)
  const keep = new Set(kept.map(record => record.key))
  for (const record of index.routes) {
    if (keep.has(record.key)) continue
    for (const appearance of ["light", "dark"] as const) {
      try {
        const path = imageFile(record.key, appearance)
        if (FileManager.existsSync(path)) FileManager.removeSync(path)
      } catch { }
    }
  }
  FileManager.writeAsStringSync(indexFile(), JSON.stringify({ version: 1, routes: kept }))
}

function readSnapshotPoint(snapshot: any, coordinate: { latitude: number; longitude: number }): MapPoint | null {
  try {
    const convert = typeof snapshot?.point === "function"
      ? snapshot.point.bind(snapshot)
      : typeof snapshot?.pointForCoordinate === "function"
        ? snapshot.pointForCoordinate.bind(snapshot)
        : null
    if (!convert) return null
    const point = convert(coordinate)
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null
    const width = Number(snapshot?.size?.width) || ROUTE_MAP_WIDTH
    const height = Number(snapshot?.size?.height) || ROUTE_MAP_HEIGHT
    return normalizedMapPoint(Number(point.x), Number(point.y), width, height)
  } catch {
    return null
  }
}

function hasRealMapAccess(): boolean {
  try {
    const env = (Script as any).env
    if (env && env !== "index") return false
    if (typeof (Script as any).hasFullAccess === "function" && !(Script as any).hasFullAccess()) return false
    return typeof (globalThis as any).MapSnapshotter?.take === "function" &&
      typeof (globalThis as any).UIImage !== "undefined" &&
      typeof FileManager !== "undefined"
  } catch {
    return false
  }
}

function tripCoordinates(trip: WidgetTrip): {
  from: { latitude: number; longitude: number }
  to: { latitude: number; longitude: number }
} | null {
  const from = coordinatesOf(trip.from, trip.fromCode)
  const to = coordinatesOf(trip.to, trip.toCode)
  if (!from || !to) return null
  if (Math.abs(from[0] - to[0]) < 0.01 && Math.abs(from[1] - to[1]) < 0.01) return null
  return {
    from: { latitude: from[0], longitude: from[1] },
    to: { latitude: to[0], longitude: to[1] },
  }
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  let timer: any = null
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error("地图截图超时")), milliseconds)
    }),
  ]).finally(() => {
    if (timer !== null) clearTimeout(timer)
  })
}

async function takeAppearance(
  key: string,
  region: NonNullable<ReturnType<typeof routeRegion>>,
  coordinate: NonNullable<ReturnType<typeof tripCoordinates>>,
  appearance: MapAppearance,
): Promise<CachedPositions | null> {
  const snapshotter = (globalThis as any).MapSnapshotter
  const snapshot: any = await withTimeout<any>(
    snapshotter.take({
      region,
      size: { width: ROUTE_MAP_WIDTH, height: ROUTE_MAP_HEIGHT },
      scale: 2,
      appearance,
      mapStyle: { style: "standard", pointsOfInterest: "excludingAll" },
    }),
    8000,
  )
  const from = readSnapshotPoint(snapshot, coordinate.from)
  const to = readSnapshotPoint(snapshot, coordinate.to)
  if (!from || !to) throw new Error("地图坐标映射失败")
  if (
    from.x < 0.04 || from.x > 0.96 || to.x < 0.04 || to.x > 0.96 ||
    from.y < 0.04 || from.y > 0.82 || to.y < 0.04 || to.y > 0.82
  ) {
    throw new Error("地图端点超出可见区域")
  }
  let data: any = null
  try { data = snapshot?.image?.toJPEGData?.(0.84) } catch { }
  if (!data) {
    try { data = snapshot?.image?.toPNGData?.() } catch { }
  }
  if (!data) throw new Error("地图截图编码失败")
  ensureDirectory()
  FileManager.writeAsDataSync(imageFile(key, appearance), data)
  imageCache.delete(imageFile(key, appearance))
  return { from, to }
}

async function prepareTrips(trips: WidgetTrip[], maxRoutes: number): Promise<boolean> {
  if (!hasRealMapAccess()) return false
  const queued = new Set<string>()
  const candidates: Array<{
    key: string
    region: NonNullable<ReturnType<typeof routeRegion>>
    coordinate: NonNullable<ReturnType<typeof tripCoordinates>>
  }> = []
  for (const trip of trips) {
    if (candidates.length >= maxRoutes) break
    const key = routeMapCacheKey(trip)
    if (!key || queued.has(key)) continue
    const coordinate = tripCoordinates(trip)
    const region = routeRegion(trip.from, trip.to, trip.fromCode, trip.toCode, ROUTE_MAP_WIDTH, ROUTE_MAP_HEIGHT)
    if (!coordinate || !region) continue
    queued.add(key)
    candidates.push({ key, region, coordinate })
  }
  if (!candidates.length) return false

  const index = readIndex()
  let changed = false
  for (const candidate of candidates) {
    let record = index.routes.find(item => item.key === candidate.key)
    if (
      !record ||
      record.renderVersion !== MAP_RENDER_VERSION ||
      record.width !== ROUTE_MAP_WIDTH ||
      record.height !== ROUTE_MAP_HEIGHT
    ) {
      record = {
        key: candidate.key,
        renderVersion: MAP_RENDER_VERSION,
        width: ROUTE_MAP_WIDTH,
        height: ROUTE_MAP_HEIGHT,
        updatedAt: Date.now(),
        positions: {},
      }
      index.routes = index.routes.filter(item => item.key !== candidate.key)
      index.routes.push(record)
    }
    const missing = (["light", "dark"] as const).filter(appearance => {
      return !record!.positions[appearance] || !FileManager.existsSync(imageFile(candidate.key, appearance))
    })
    if (!missing.length) continue
    const results = await Promise.allSettled(missing.map(appearance =>
      takeAppearance(candidate.key, candidate.region, candidate.coordinate, appearance)))
    let generated = false
    results.forEach((result, position) => {
      if (result.status !== "fulfilled" || !result.value) return
      record!.positions[missing[position]] = result.value
      generated = true
    })
    if (generated) {
      record.updatedAt = Date.now()
      changed = true
    }
  }
  if (changed) writeIndex(index)
  return changed
}

export function prepareRouteMapSnapshots(trips: WidgetTrip[], maxRoutes = 4): Promise<boolean> {
  const next = prepareChain
    .catch(() => false)
    .then(() => prepareTrips(trips, maxRoutes))
    .catch(() => false)
  prepareChain = next
  return next
}

export function readRouteMapSnapshot(trip: WidgetTrip, appearance: MapAppearance): RouteMapSnapshot | null {
  try {
    const key = routeMapCacheKey(trip)
    if (!key) return null
    const record = readIndex().routes.find(item => item.key === key)
    const positions = record?.positions[appearance]
    if (
      !record ||
      record.renderVersion !== MAP_RENDER_VERSION ||
      record.width !== ROUTE_MAP_WIDTH ||
      record.height !== ROUTE_MAP_HEIGHT ||
      !positions
    ) return null
    const file = imageFile(key, appearance)
    if (!FileManager.existsSync(file)) return null
    let image = imageCache.get(file)
    if (!image) {
      const loaded = UIImage.fromFile(file)
      if (!loaded) return null
      image = loaded
      imageCache.set(file, image)
    }
    return { image, from: positions.from, to: positions.to }
  } catch {
    return null
  }
}
