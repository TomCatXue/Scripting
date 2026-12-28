import { Canvas, Capsule, Circle, HStack, Image, Spacer, Text, VStack, ZStack } from "scripting"
import { buildRouteGeometry } from "../routeMap"
import type { WidgetTrip } from "../model"

type MapTheme = "auto" | "boarding" | "rail" | "agenda"

const THEMES: Record<MapTheme, {
  bg: string
  grid: string
  road: string
  line: string
  halo: string
  label: string
  sub: string
  badge: string
}> = {
  auto: { bg: "#EAF3FF", grid: "rgba(50,120,210,0.13)", road: "rgba(90,145,215,0.22)", line: "#0A84FF", halo: "rgba(10,132,255,0.16)", label: "#183A62", sub: "#5D7798", badge: "rgba(255,255,255,0.82)" },
  boarding: { bg: "#0D2742", grid: "rgba(100,210,255,0.12)", road: "rgba(100,180,235,0.18)", line: "#64D2FF", halo: "rgba(100,210,255,0.16)", label: "#FFFFFF", sub: "#B8C7DD", badge: "rgba(255,255,255,0.12)" },
  rail: { bg: "#F4EADF", grid: "rgba(160,110,75,0.12)", road: "rgba(190,145,105,0.24)", line: "#D93A32", halo: "rgba(217,58,50,0.14)", label: "#382820", sub: "#856E60", badge: "rgba(255,255,255,0.7)" },
  agenda: { bg: "#EEF2F9", grid: "rgba(55,85,130,0.12)", road: "rgba(95,125,175,0.2)", line: "#5E5CE6", halo: "rgba(94,92,230,0.14)", label: "#1C1C1E", sub: "#6C6C70", badge: "rgba(255,255,255,0.8)" },
}

function shortPlace(name?: string, code?: string): string {
  if (code) return code
  return (name || "—").replace(/国际机场|机场|高铁站|火车站|站/g, "").slice(0, 4) || "—"
}

export function RouteMap(props: { trip: WidgetTrip; width: number; height: number; theme: MapTheme }) {
  const { trip, width, height, theme } = props
  const colors = THEMES[theme]
  const geo = buildRouteGeometry(trip.from, trip.to, trip.fromCode, trip.toCode, width, height)
  const fromLabel = shortPlace(trip.from, trip.fromCode)
  const toLabel = shortPlace(trip.to, trip.toCode)
  return (
    <ZStack
      frame={{ width, height }}
      background={{ style: colors.bg, shape: { type: "rect", cornerRadius: 16, style: "continuous" } }}
      clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
    >
      <Canvas
        opaque={false}
        frame={{ width, height }}
        draw={(ctx: any) => {
          ctx.strokeStyle = colors.grid
          ctx.lineWidth = 0.7
          ctx.setLineDash([])
          for (let x = 18; x < width; x += 27) {
            ctx.beginPath()
            ctx.moveTo(x, 0)
            ctx.lineTo(x + 9, height)
            ctx.stroke()
          }
          for (let y = 18; y < height; y += 24) {
            ctx.beginPath()
            ctx.moveTo(0, y)
            ctx.lineTo(width, y - 9)
            ctx.stroke()
          }
          ctx.strokeStyle = colors.road
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(-8, height * 0.72)
          ctx.lineTo(width * 0.24, height * 0.6)
          ctx.lineTo(width * 0.42, height * 0.76)
          ctx.lineTo(width * 0.64, height * 0.62)
          ctx.lineTo(width * 0.82, height * 0.5)
          ctx.lineTo(width + 8, height * 0.42)
          ctx.stroke()
          ctx.strokeStyle = colors.halo
          ctx.lineWidth = 10
          ctx.lineCap = "round"
          ctx.lineJoin = "round"
          ctx.beginPath()
          ctx.moveTo(geo.path[0].x, geo.path[0].y)
          for (const point of geo.path.slice(1)) ctx.lineTo(point.x, point.y)
          ctx.stroke()
          ctx.strokeStyle = colors.line
          ctx.lineWidth = 3
          ctx.setLineDash([7, 5])
          ctx.beginPath()
          ctx.moveTo(geo.path[0].x, geo.path[0].y)
          for (const point of geo.path.slice(1)) ctx.lineTo(point.x, point.y)
          ctx.stroke()
          ctx.setLineDash([])
        }}
      />
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }} padding={{ horizontal: 10, top: 8 }}>
        <HStack spacing={5}>
          <Text font={9} fontWeight="bold" foregroundStyle={colors.sub}>ROUTE MAP</Text>
          <Spacer />
          <Text font={10} fontWeight="semibold" foregroundStyle={colors.label} padding={{ horizontal: 7, vertical: 2 }} background={<Capsule fill={colors.badge} />}>{fromLabel} → {toLabel}</Text>
        </HStack>
      </VStack>
      <ZStack frame={{ width: 11, height: 11 }} position={geo.from}>
        <Circle fill={colors.line} />
        <Circle fill={colors.bg} frame={{ width: 4, height: 4 }} />
      </ZStack>
      <Image
        systemName="mappin.circle.fill"
        font={18}
        foregroundStyle={colors.line}
        position={geo.to}
      />
      <ZStack frame={{ width: 27, height: 27 }} position={geo.mid}>
        <Circle fill={colors.line} />
        <Image
          systemName={trip.kind === "flight" ? "airplane" : "tram.fill"}
          font={12}
          fontWeight="semibold"
          foregroundStyle="#FFFFFF"
          rotationEffect={trip.kind === "flight" ? geo.angle : 0}
        />
      </ZStack>
    </ZStack>
  )
}
