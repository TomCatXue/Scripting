import { Canvas, Capsule, Circle, Image, Text, ZStack } from "scripting"
import { buildRouteGeometry } from "../routeMap"
import type { WidgetTrip } from "../model"
import { readRouteMapSnapshot, type MapAppearance } from "./routeMapCache"

type MapTheme = "auto" | "boarding" | "rail" | "agenda"

type MapPalette = {
  bg: string
  land: string
  park: string
  water: string
  label: string
  badge: string
  isDark?: boolean
}

const THEMES: Record<MapTheme, MapPalette> = {
  auto: {
    bg: "#F2F4F7",
    land: "rgba(255,255,255,0.76)",
    park: "rgba(205,227,197,0.42)",
    water: "rgba(175,214,239,0.5)",
    label: "#1C1C1E",
    badge: "rgba(255,255,255,0.94)",
  },
  boarding: {
    bg: "#152631",
    land: "rgba(255,255,255,0.04)",
    park: "rgba(82,132,107,0.11)",
    water: "rgba(38,92,124,0.5)",
    label: "#FFFFFF",
    badge: "rgba(18,29,39,0.9)",
    isDark: true,
  },
  rail: {
    bg: "#F3F1EC",
    land: "rgba(255,255,255,0.66)",
    park: "rgba(211,226,194,0.4)",
    water: "rgba(190,218,235,0.5)",
    label: "#1C1C1E",
    badge: "rgba(255,255,255,0.94)",
  },
  agenda: {
    bg: "#F1F3F6",
    land: "rgba(255,255,255,0.72)",
    park: "rgba(205,224,206,0.4)",
    water: "rgba(180,213,235,0.48)",
    label: "#1C1C1E",
    badge: "rgba(255,255,255,0.94)",
  },
}

const DARK_THEMES: Partial<Record<MapTheme, MapPalette>> = {
  auto: {
    bg: "#17232E",
    land: "rgba(255,255,255,0.045)",
    park: "rgba(83,130,101,0.12)",
    water: "rgba(54,108,142,0.42)",
    label: "#FFFFFF",
    badge: "rgba(18,29,39,0.9)",
    isDark: true,
  },
  agenda: {
    bg: "#1A2028",
    land: "rgba(255,255,255,0.035)",
    park: "rgba(79,123,98,0.1)",
    water: "rgba(52,102,134,0.42)",
    label: "#FFFFFF",
    badge: "rgba(20,28,37,0.9)",
    isDark: true,
  },
}

const MAP_BLUE = "#0A84FF"
const MAP_BLUE_DARK = "#3B9CFF"
const MAP_RED = "#FF3B30"
const MAP_RED_DARK = "#FF453A"

function mapLabel(name?: string, code?: string): string {
  const clean = (name || "").replace(/国际机场|机场|高铁站|火车站|站/g, "").trim()
  const short = clean ? clean.slice(0, 4) : (code || "—")
  if (!code) return short
  return short.toUpperCase().includes(code.toUpperCase()) ? short : `${short} ${code}`
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function labelPosition(
  point: { x: number; y: number },
  width: number,
  visibleHeight: number,
  xBias: number,
): { x: number; y: number } {
  return {
    x: clamp(point.x + xBias, 56, width - 56),
    y: point.y < visibleHeight * 0.54
      ? clamp(point.y + 24, 22, visibleHeight - 18)
      : clamp(point.y - 25, 22, visibleHeight - 18),
  }
}

function strokePath(ctx: any, points: Array<{ x: number; y: number }>): void {
  if (!points.length) return
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y)
  ctx.stroke()
}

function drawFallbackBackdrop(ctx: any, width: number, height: number, colors: MapPalette): void {
  ctx.fillStyle = colors.bg
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = colors.land
  ctx.beginPath()
  ctx.ellipse(width * 0.84, height * 0.1, width * 0.43, height * 0.64, -0.28, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = colors.park
  ctx.beginPath()
  ctx.ellipse(width * 0.13, height * 0.9, width * 0.4, height * 0.44, -0.36, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = colors.water
  ctx.lineWidth = 27
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  const river: Array<{ x: number; y: number }> = []
  for (let index = 0; index <= 12; index += 1) {
    const t = index / 12
    river.push({
      x: -18 + (width + 36) * t,
      y: height * 0.77 - height * 0.55 * t + 11 * Math.sin(t * Math.PI * 2.2),
    })
  }
  strokePath(ctx, river)
}

export function RouteMap(props: { trip: WidgetTrip; width: number; height: number; visibleHeight?: number; theme: MapTheme }) {
  const { trip, width, height, theme } = props
  const visibleHeight = clamp(props.visibleHeight ?? height, 96, height)
  const dark = typeof Device !== "undefined" && Device.colorScheme === "dark"
  const colors = dark && DARK_THEMES[theme] ? DARK_THEMES[theme]! : THEMES[theme]
  const isDarkMap = colors.isDark === true
  const appearance: MapAppearance = theme === "boarding" ? "dark" : theme === "rail" ? "light" : (dark ? "dark" : "light")
  const snapshot = readRouteMapSnapshot(trip, appearance)
  const geo = buildRouteGeometry(trip.from, trip.to, trip.fromCode, trip.toCode, width, height, {
    visibleHeight,
    from: snapshot ? { x: snapshot.from.x * width, y: snapshot.from.y * height } : undefined,
    to: snapshot ? { x: snapshot.to.x * width, y: snapshot.to.y * height } : undefined,
  })
  const lineColor = isDarkMap ? MAP_BLUE_DARK : MAP_BLUE
  const pinColor = isDarkMap ? MAP_RED_DARK : MAP_RED
  const casingColor = isDarkMap ? "rgba(14,23,32,0.86)" : "rgba(255,255,255,0.96)"
  const haloColor = isDarkMap ? "rgba(59,156,255,0.2)" : "rgba(10,132,255,0.17)"
  const fromText = mapLabel(trip.from, trip.fromCode)
  const toText = mapLabel(trip.to, trip.toCode)
  const closeX = Math.abs(geo.from.x - geo.to.x) < 96
  const fromPosition = labelPosition(geo.from, width, visibleHeight, closeX ? -38 : 0)
  const toPosition = labelPosition(geo.to, width, visibleHeight, closeX ? 38 : 0)

  return (
    <ZStack
      frame={{ width, height }}
      background={colors.bg}
      allowsHitTesting={false}
    >
      {snapshot ? (
        <Image
          image={snapshot.image}
          resizable
          antialiased
          interpolation="high"
          frame={{ width, height }}
        />
      ) : (
        <Canvas
          opaque={false}
          frame={{ width, height }}
          draw={(ctx: any) => drawFallbackBackdrop(ctx, width, height, colors)}
        />
      )}
      <Canvas
        opaque={false}
        frame={{ width, height }}
        draw={(ctx: any) => {
          ctx.lineCap = "round"
          ctx.lineJoin = "round"
          ctx.strokeStyle = haloColor
          ctx.lineWidth = snapshot ? 9 : 10
          strokePath(ctx, geo.path)
          ctx.strokeStyle = casingColor
          ctx.lineWidth = snapshot ? 5 : 5.5
          strokePath(ctx, geo.path)
          ctx.strokeStyle = lineColor
          ctx.lineWidth = snapshot ? 3.2 : 3.4
          strokePath(ctx, geo.path)
          ctx.fillStyle = haloColor
          ctx.beginPath()
          ctx.arc(geo.from.x, geo.from.y, 16, 0, Math.PI * 2)
          ctx.fill()
        }}
      />
      <ZStack frame={{ width: 18, height: 18 }} position={geo.from}>
        <Circle fill="#FFFFFF" frame={{ width: 18, height: 18 }} />
        <Circle fill={lineColor} frame={{ width: 10, height: 10 }} />
      </ZStack>
      <Image
        systemName="mappin.circle.fill"
        font={26}
        foregroundStyle={pinColor}
        position={geo.to}
      />
      <Text
        font={10}
        fontWeight="semibold"
        foregroundStyle={colors.label}
        padding={{ horizontal: 8, vertical: 4 }}
        background={<Capsule fill={colors.badge} />}
        position={fromPosition}
      >
        {fromText}
      </Text>
      <Text
        font={10}
        fontWeight="semibold"
        foregroundStyle={colors.label}
        padding={{ horizontal: 8, vertical: 4 }}
        background={<Capsule fill={colors.badge} />}
        position={toPosition}
      >
        {toText}
      </Text>
    </ZStack>
  )
}
