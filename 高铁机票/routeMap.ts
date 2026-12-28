export interface MapPoint {
  x: number
  y: number
}

export interface RouteRegion {
  center: {
    latitude: number
    longitude: number
  }
  span: {
    latitudeDelta: number
    longitudeDelta: number
  }
}

export interface RouteGeometry {
  from: MapPoint
  to: MapPoint
  control: MapPoint
  mid: MapPoint
  path: MapPoint[]
  angle: number
  knownCoordinates: boolean
}

const CITY_COORDS: Record<string, [number, number]> = {
  "北京": [39.9042, 116.4074],
  "上海": [31.2304, 121.4737],
  "广州": [23.1291, 113.2644],
  "深圳": [22.5431, 114.0579],
  "成都": [30.5728, 104.0668],
  "重庆": [29.563, 106.5516],
  "西安": [34.3416, 108.9398],
  "昆明": [25.0389, 102.7183],
  "杭州": [30.2741, 120.1551],
  "南京": [32.0603, 118.7969],
  "武汉": [30.5928, 114.3055],
  "长沙": [28.2282, 112.9388],
  "厦门": [24.4798, 118.0894],
  "青岛": [36.0671, 120.3826],
  "大连": [38.914, 121.6147],
  "天津": [39.0842, 117.2009],
  "郑州": [34.7466, 113.6254],
  "济南": [36.6512, 117.1201],
  "沈阳": [41.8057, 123.4315],
  "哈尔滨": [45.8038, 126.5349],
  "长春": [43.8171, 125.3235],
  "福州": [26.0745, 119.2965],
  "海口": [20.044, 110.1999],
  "三亚": [18.2528, 109.5119],
  "贵阳": [26.647, 106.6302],
  "南宁": [22.817, 108.3665],
  "合肥": [31.8206, 117.2272],
  "南昌": [28.682, 115.8579],
  "太原": [37.8706, 112.5489],
  "石家庄": [38.0428, 114.5149],
  "兰州": [36.0611, 103.8343],
  "乌鲁木齐": [43.8256, 87.6168],
  "呼和浩特": [40.8424, 111.749],
  "银川": [38.4872, 106.2309],
  "西宁": [36.6171, 101.7782],
  "拉萨": [29.652, 91.1721],
  "宁波": [29.8683, 121.544],
  "无锡": [31.4912, 120.3119],
  "珠海": [22.271, 113.5767],
  "香港": [22.3193, 114.1694],
  "澳门": [22.1987, 113.5439],
  "台北": [25.033, 121.5654],
  "东京": [35.6762, 139.6503],
  "大阪": [34.6937, 135.5023],
  "首尔": [37.5665, 126.978],
  "新加坡": [1.3521, 103.8198],
  "曼谷": [13.7563, 100.5018],
  "伦敦": [51.5074, -0.1278],
  "巴黎": [48.8566, 2.3522],
  "纽约": [40.7128, -74.006],
  "洛杉矶": [34.0522, -118.2437],
  "悉尼": [-33.8688, 151.2093],
}

const CODE_COORDS: Record<string, [number, number]> = {
  PEK: [39.9042, 116.4074], PKX: [39.5098, 116.4105], BJS: [39.9042, 116.4074],
  SHA: [31.2304, 121.4737], PVG: [31.1443, 121.8083],
  CAN: [23.1291, 113.2644], SZX: [22.5431, 114.0579],
  CTU: [30.5728, 104.0668], TFU: [30.3125, 104.4413],
  CKG: [29.563, 106.5516], XIY: [34.3416, 108.9398],
  KMG: [25.0389, 102.7183], HGH: [30.2741, 120.1551],
  NKG: [32.0603, 118.7969], WUH: [30.5928, 114.3055],
  CSX: [28.2282, 112.9388], XMN: [24.4798, 118.0894],
  TAO: [36.0671, 120.3826], DLC: [38.914, 121.6147],
  TSN: [39.0842, 117.2009], CGO: [34.7466, 113.6254],
  TNA: [36.6512, 117.1201], SHE: [41.8057, 123.4315],
  HRB: [45.8038, 126.5349], CGQ: [43.8171, 125.3235],
  FOC: [26.0745, 119.2965], HAK: [20.044, 110.1999],
  SYX: [18.2528, 109.5119], KWE: [26.647, 106.6302],
  NNG: [22.817, 108.3665], HFE: [31.8206, 117.2272],
  KHN: [28.682, 115.8579], TYN: [37.8706, 112.5489],
  SJW: [38.0428, 114.5149], LHW: [36.0611, 103.8343],
  URC: [43.8256, 87.6168], HET: [40.8424, 111.749],
  INC: [38.4872, 106.2309], XNN: [36.6171, 101.7782],
  LXA: [29.652, 91.1721], NGB: [29.8683, 121.544],
  WUX: [31.4912, 120.3119], ZUH: [22.271, 113.5767],
  HKG: [22.3193, 114.1694], MFM: [22.1987, 113.5439],
  TPE: [25.033, 121.5654], NRT: [35.6762, 139.6503],
  HND: [35.5494, 139.7798], KIX: [34.6937, 135.5023],
  ICN: [37.4602, 126.4407], SIN: [1.3521, 103.8198],
  BKK: [13.7563, 100.5018], LHR: [51.5074, -0.1278],
  CDG: [48.8566, 2.3522], JFK: [40.7128, -74.006],
  LAX: [34.0522, -118.2437], SYD: [-33.8688, 151.2093],
}

export function coordinatesOf(name?: string, code?: string): [number, number] | null {
  const c = String(code ?? "").trim().toUpperCase()
  if (c && CODE_COORDS[c]) return CODE_COORDS[c]
  const value = String(name ?? "").trim()
  if (!value) return null
  if (CODE_COORDS[value.toUpperCase()]) return CODE_COORDS[value.toUpperCase()]
  for (const key of Object.keys(CITY_COORDS).sort((a, b) => b.length - a.length)) {
    if (value.includes(key)) return CITY_COORDS[key]
  }
  return null
}

function mercatorY(latitude: number): number {
  const radians = Math.PI / 180
  return Math.log(Math.tan(Math.PI / 4 + latitude * radians / 2)) * 180 / Math.PI
}

function inverseMercatorY(y: number): number {
  const radians = Math.PI / 180
  return (2 * Math.atan(Math.exp(y * radians)) - Math.PI / 2) * 180 / Math.PI
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function quadratic(from: MapPoint, control: MapPoint, to: MapPoint, t: number): MapPoint {
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t
  return { x: a * from.x + b * control.x + c * to.x, y: a * from.y + b * control.y + c * to.y }
}

function curveGeometry(
  from: MapPoint,
  to: MapPoint,
  width: number,
  height: number,
  visibleHeight: number,
  knownCoordinates: boolean,
): RouteGeometry {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy) || 1
  let nx = -dy / distance
  let ny = dx / distance
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const bend = clamp(distance * 0.13, 9, 22)
  const control = {
    x: clamp((from.x + to.x) / 2 + nx * bend, 20, width - 20),
    y: clamp((from.y + to.y) / 2 + ny * bend, 27, Math.max(29, visibleHeight - 25)),
  }
  const mid = quadratic(from, control, to, 0.5)
  const path = Array.from({ length: 17 }, (_, index) => quadratic(from, control, to, index / 16))
  const angle = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI
  return { from, to, control, mid, path, angle, knownCoordinates }
}

export function buildRouteGeometry(
  fromName: string | undefined,
  toName: string | undefined,
  fromCode: string | undefined,
  toCode: string | undefined,
  width: number,
  height: number,
  options?: { visibleHeight?: number; from?: MapPoint; to?: MapPoint },
): RouteGeometry {
  const visibleHeight = clamp(options?.visibleHeight ?? height, 64, height)
  const padX = clamp(width * 0.14, 34, 58)
  const padTop = Math.min(35, Math.max(24, height * 0.22))
  const padBottom = Math.min(34, Math.max(22, height * 0.22))
  if (options?.from && options?.to) {
    const from = {
      x: clamp(options.from.x, 10, width - 10),
      y: clamp(options.from.y, 10, visibleHeight - 10),
    }
    const to = {
      x: clamp(options.to.x, 10, width - 10),
      y: clamp(options.to.y, 10, visibleHeight - 10),
    }
    return curveGeometry(from, to, width, height, visibleHeight, true)
  }
  const fromCoord = coordinatesOf(fromName, fromCode)
  const toCoord = coordinatesOf(toName, toCode)
  let from: MapPoint
  let to: MapPoint
  let knownCoordinates = !!fromCoord && !!toCoord
  if (fromCoord && toCoord) {
    const same = Math.abs(fromCoord[0] - toCoord[0]) < 0.01 && Math.abs(fromCoord[1] - toCoord[1]) < 0.01
    if (same) {
      from = { x: padX, y: visibleHeight - padBottom - 4 }
      to = { x: width - padX, y: padTop + 8 }
      knownCoordinates = false
    } else {
      const minLon = Math.min(fromCoord[1], toCoord[1]), maxLon = Math.max(fromCoord[1], toCoord[1])
      const minLat = Math.min(fromCoord[0], toCoord[0]), maxLat = Math.max(fromCoord[0], toCoord[0])
      const x0 = padX, x1 = width - padX
      const y0 = padTop + 4, y1 = visibleHeight - padBottom
      from = {
        x: x0 + (fromCoord[1] - minLon) / (maxLon - minLon) * (x1 - x0),
        y: y0 + (maxLat - fromCoord[0]) / (maxLat - minLat) * (y1 - y0),
      }
      to = {
        x: x0 + (toCoord[1] - minLon) / (maxLon - minLon) * (x1 - x0),
        y: y0 + (maxLat - toCoord[0]) / (maxLat - minLat) * (y1 - y0),
      }
    }
  } else {
    from = { x: padX, y: visibleHeight - padBottom - 6 }
    to = { x: width - padX, y: padTop + 12 }
  }
  return curveGeometry(from, to, width, height, visibleHeight, knownCoordinates)
}

export function routeRegion(
  fromName: string | undefined,
  toName: string | undefined,
  fromCode: string | undefined,
  toCode: string | undefined,
  width: number,
  height: number,
  padding?: { horizontal?: number; top?: number; bottom?: number },
): RouteRegion | null {
  const from = coordinatesOf(fromName, fromCode)
  const to = coordinatesOf(toName, toCode)
  if (!from || !to) return null
  if (Math.abs(from[0] - to[0]) < 0.01 && Math.abs(from[1] - to[1]) < 0.01) return null
  const safeWidth = Math.max(120, width)
  const safeHeight = Math.max(90, height)
  const padX = clamp(padding?.horizontal ?? safeWidth * 0.14, 24, safeWidth * 0.34)
  const padTop = clamp(padding?.top ?? 34, 16, safeHeight * 0.42)
  const padBottom = clamp(padding?.bottom ?? 46, 16, safeHeight * 0.48)
  const usableWidth = Math.max(32, safeWidth - padX * 2)
  const usableHeight = Math.max(24, safeHeight - padTop - padBottom)
  const fromMercator = mercatorY(from[0])
  const toMercator = mercatorY(to[0])
  let longitudeDelta = to[1] - from[1]
  if (longitudeDelta > 180) longitudeDelta -= 360
  else if (longitudeDelta < -180) longitudeDelta += 360
  const dx = Math.abs(longitudeDelta)
  const dy = Math.abs(fromMercator - toMercator)
  const verticalSpan = Math.max(
    dy * safeHeight / usableHeight,
    dx * safeHeight / usableWidth,
    0.65,
  )
  const horizontalSpan = verticalSpan * safeWidth / safeHeight
  const desiredMidY = padTop + usableHeight / 2
  const centerMercator = (fromMercator + toMercator) / 2 +
    (desiredMidY - safeHeight / 2) * verticalSpan / safeHeight
  const north = inverseMercatorY(centerMercator + verticalSpan / 2)
  const south = inverseMercatorY(centerMercator - verticalSpan / 2)
  const rawCenterLongitude = from[1] + longitudeDelta / 2
  const centerLongitude = ((rawCenterLongitude + 180) % 360 + 360) % 360 - 180
  return {
    center: {
      latitude: inverseMercatorY(centerMercator),
      longitude: centerLongitude,
    },
    span: {
      latitudeDelta: Math.max(0.01, north - south),
      longitudeDelta: Math.max(0.01, Math.min(330, horizontalSpan)),
    },
  }
}

export function normalizedMapPoint(x: number, y: number, width: number, height: number): MapPoint {
  return {
    x: x / Math.max(1, width),
    y: y / Math.max(1, height),
  }
}

export function routeMapCacheKey(route: {
  from?: string
  to?: string
  fromCode?: string
  toCode?: string
}): string {
  const from = coordinatesOf(route.from, route.fromCode)
  const to = coordinatesOf(route.to, route.toCode)
  if (!from || !to) return ""
  if (Math.abs(from[0] - to[0]) < 0.01 && Math.abs(from[1] - to[1]) < 0.01) return ""
  const identity = `${from[0].toFixed(4)},${from[1].toFixed(4)}>${to[0].toFixed(4)},${to[1].toFixed(4)}`
  let hash = 2166136261
  for (let index = 0; index < identity.length; index += 1) {
    hash ^= identity.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `route-${(hash >>> 0).toString(36)}`
}
