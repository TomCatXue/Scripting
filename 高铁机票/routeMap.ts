export interface MapPoint {
  x: number
  y: number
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function quadratic(from: MapPoint, control: MapPoint, to: MapPoint, t: number): MapPoint {
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t
  return { x: a * from.x + b * control.x + c * to.x, y: a * from.y + b * control.y + c * to.y }
}

export function buildRouteGeometry(
  fromName: string | undefined,
  toName: string | undefined,
  fromCode: string | undefined,
  toCode: string | undefined,
  width: number,
  height: number,
): RouteGeometry {
  const padX = 34
  const padTop = 31
  const padBottom = 26
  const fromCoord = coordinatesOf(fromName, fromCode)
  const toCoord = coordinatesOf(toName, toCode)
  let from: MapPoint
  let to: MapPoint
  let knownCoordinates = !!fromCoord && !!toCoord
  if (fromCoord && toCoord) {
    const same = Math.abs(fromCoord[0] - toCoord[0]) < 0.01 && Math.abs(fromCoord[1] - toCoord[1]) < 0.01
    if (same) {
      from = { x: padX, y: height - padBottom - 6 }
      to = { x: width - padX, y: padTop + 8 }
      knownCoordinates = false
    } else {
      const minLon = Math.min(fromCoord[1], toCoord[1]), maxLon = Math.max(fromCoord[1], toCoord[1])
      const minLat = Math.min(fromCoord[0], toCoord[0]), maxLat = Math.max(fromCoord[0], toCoord[0])
      const x0 = padX, x1 = width - padX
      const y0 = padTop + 4, y1 = height - padBottom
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
    from = { x: padX, y: height - padBottom - 8 }
    to = { x: width - padX, y: padTop + 12 }
  }
  const dx = to.x - from.x, dy = to.y - from.y
  const distance = Math.hypot(dx, dy) || 1
  const nx = -dy / distance, ny = dx / distance
  const bend = Math.min(26, Math.max(12, distance * 0.16))
  const control = {
    x: clamp((from.x + to.x) / 2 + nx * bend, padX, width - padX),
    y: clamp((from.y + to.y) / 2 + ny * bend, padTop + 4, height - padBottom),
  }
  const mid = quadratic(from, control, to, 0.5)
  const path = Array.from({ length: 17 }, (_, index) => quadratic(from, control, to, index / 16))
  const angle = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI
  return { from, to, control, mid, path, angle, knownCoordinates }
}
