import { Button, Capsule, HStack, Image, Rectangle, Spacer, Text, VStack, Widget } from "scripting"
import {
  KIND_META,
  SOURCE_META,
  countdownLabel,
  dayLabel,
  statusLabel,
  timeOf,
  type WidgetTrip,
} from "../model"
import { resolveWidgetStyle, type WidgetSnapshot, type WidgetStyle } from "../store"
import { NextTripIntent, RefreshTripsIntent } from "../app_intents"
import { PlatformIcon } from "./platformIcon"
import { RouteMap } from "./routeMap"

function parameterStyle(raw: unknown, fallback: WidgetStyle): WidgetStyle {
  const value = String(raw ?? "").trim()
  if (value.startsWith("{")) {
    try {
      const parsed = JSON.parse(value)
      return resolveWidgetStyle(parsed.style ?? parsed.模式 ?? parsed.value ?? parsed.id, fallback)
    } catch { }
  }
  return resolveWidgetStyle(value, fallback)
}

function shortPlace(name?: string, code?: string): string {
  if (code) return code
  return (name || "—").replace(/国际机场|机场|高铁站|火车站|站/g, "").slice(0, 4) || "—"
}

function seatText(trip: WidgetTrip): string {
  const parts = [trip.cabin, trip.coach ? `${trip.coach}车` : "", trip.seat].filter(Boolean)
  return parts.join(" · ") || "座位待定"
}

function gateText(trip: WidgetTrip): string {
  return trip.gate || "待定"
}

function statusColor(trip: WidgetTrip): string {
  if (trip.status === "cancelled") return "#FF453A"
  if (trip.status === "boarding") return "#FF9F0A"
  if (trip.status === "departed") return "#64D2FF"
  if (trip.status === "arrived") return "#30D158"
  return "#0A84FF"
}

function largeMapWidth(displayWidth?: number): number {
  return Math.max(260, Math.floor(displayWidth ?? Widget.displaySize?.width ?? 338))
}

function largeMapHeight(displayHeight: number | undefined, solo: boolean): number {
  const height = Math.max(300, Number(displayHeight ?? Widget.displaySize?.height ?? 354))
  return Math.round(Math.max(146, Math.min(210, height - (solo ? 166 : 186))))
}

const LARGE_MAP_OVERLAP = 24
const TOP_PANEL = {
  type: "rect" as const,
  cornerRadii: { topLeading: 24, topTrailing: 24, bottomLeading: 0, bottomTrailing: 0 },
  style: "continuous" as const,
}

function effectiveStyle(style: WidgetStyle, trip: WidgetTrip): "auto" | "boarding" | "rail" | "agenda" {
  if (style === "agenda") return "agenda"
  if (style === "boarding") return trip.kind === "rail" ? "rail" : "boarding"
  if (style === "rail") return trip.kind === "flight" ? "boarding" : "rail"
  return "auto"
}

function EmptyWidget(props: { compact?: boolean }) {
  return (
    <VStack spacing={props.compact ? 4 : 8} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      <Image systemName="airplane.circle" font={props.compact ? 26 : 38} foregroundStyle="systemBlue" />
      <Text font={props.compact ? 13 : 16} fontWeight="bold" foregroundStyle="label">还没有行程</Text>
      <Text font={props.compact ? 10 : 12} foregroundStyle="secondaryLabel" multilineTextAlignment="center">打开高铁机票添加行程</Text>
    </VStack>
  )
}

function ActionButtons(props: { compact?: boolean; color?: string }) {
  const color = props.color ?? "secondaryLabel"
  return (
    <HStack spacing={6}>
      <Button intent={RefreshTripsIntent(undefined)} accessibilityLabel="刷新行程" buttonStyle="plain">
        <Image systemName="arrow.clockwise" font={props.compact ? 11 : 13} fontWeight="semibold" foregroundStyle={color} />
      </Button>
      <Button intent={NextTripIntent(undefined)} accessibilityLabel="下一条行程" buttonStyle="plain">
        <Image systemName="arrow.right.circle" font={props.compact ? 11 : 13} fontWeight="semibold" foregroundStyle={color} />
      </Button>
    </HStack>
  )
}

function LargeSurface(props: {
  trip: WidgetTrip
  theme: "auto" | "boarding" | "rail" | "agenda"
  width: number
  mapHeight: number
  background: string
  shadow: string
  children?: any
}) {
  const width = props.width
  return (
    <VStack
      alignment="leading"
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      background={props.background}
      widgetBackground={props.background}
    >
      <RouteMap
        trip={props.trip}
        width={width}
        height={props.mapHeight}
        visibleHeight={props.mapHeight - LARGE_MAP_OVERLAP}
        theme={props.theme}
      />
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} padding={{ top: -LARGE_MAP_OVERLAP }}>
        <VStack
          alignment="leading"
          spacing={0}
          frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
          padding={{ horizontal: 16, top: 12, bottom: 9 }}
          background={{ style: props.background as any, shape: TOP_PANEL }}
          shadow={{ color: props.shadow, radius: 8, y: -2 }}
        >
          {props.children}
        </VStack>
      </VStack>
    </VStack>
  )
}

function LargeRoute(props: {
  trip: WidgetTrip
  accent: string
  titleColor: string
  subColor: string
  codeSize?: number
}) {
  const { trip } = props
  return (
    <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={props.codeSize ?? 29} fontWeight="bold" fontDesign="rounded" foregroundStyle={props.titleColor} lineLimit={1} minScaleFactor={0.55}>
          {shortPlace(trip.from, trip.fromCode)}
        </Text>
        <Text font={10} foregroundStyle={props.subColor} lineLimit={1} minScaleFactor={0.62}>
          {trip.from}
        </Text>
      </VStack>
      <VStack spacing={1}>
        <Text font={15} fontWeight="bold" foregroundStyle={props.accent} lineLimit={1}>
          {timeOf(trip.departAt)}
        </Text>
        <Image
          systemName={trip.kind === "flight" ? "airplane" : "arrow.right"}
          font={13}
          foregroundStyle={props.accent}
        />
        <Text font={10} foregroundStyle={props.subColor} lineLimit={1}>
          {trip.arriveAt ? timeOf(trip.arriveAt) : "--:--"}
        </Text>
      </VStack>
      <VStack alignment="trailing" spacing={1} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
        <Text font={props.codeSize ?? 29} fontWeight="bold" fontDesign="rounded" foregroundStyle={props.titleColor} lineLimit={1} minScaleFactor={0.55}>
          {shortPlace(trip.to, trip.toCode)}
        </Text>
        <Text font={10} foregroundStyle={props.subColor} lineLimit={1} minScaleFactor={0.62}>
          {trip.to}
        </Text>
      </VStack>
    </HStack>
  )
}

function LargeMetric(props: { label: string; value: string; labelColor: string; valueColor: string; valueSize?: number }) {
  return (
    <VStack alignment="center" spacing={1} frame={{ maxWidth: "infinity" }}>
      <Text font={9} foregroundStyle={props.labelColor} lineLimit={1}>{props.label}</Text>
      <Text font={props.valueSize ?? 15} fontWeight="bold" foregroundStyle={props.valueColor} lineLimit={1} minScaleFactor={0.58}>
        {props.value}
      </Text>
    </VStack>
  )
}

function MetricRule(props: { color: string }) {
  return <Rectangle fill={props.color} frame={{ width: 1, height: 25 }} />
}

function LargeFooter(props: {
  trip: WidgetTrip
  chip: string
  text: string
  sub: string
  accent: string
}) {
  const { trip } = props
  return (
    <HStack
      spacing={6}
      frame={{ maxWidth: "infinity" }}
      padding={{ horizontal: 9, vertical: 6 }}
      background={{ style: props.chip as any, shape: { type: "rect", cornerRadius: 11, style: "continuous" } }}
    >
      <PlatformIcon id={trip.source} size={15} />
      <Text font={10} fontWeight="semibold" foregroundStyle={props.text} lineLimit={1} minScaleFactor={0.72}>
        {SOURCE_META[trip.source]?.name ?? "行程"}
      </Text>
      <Text font={9} foregroundStyle={props.sub} lineLimit={1}>
        {trip.cabin || (trip.kind === "rail" ? "铁路" : "航班")}
      </Text>
      <Spacer minLength={2} />
      <Image systemName={trip.hasCode ? "checkmark.seal.fill" : "qrcode"} font={10} foregroundStyle={props.accent} />
      <Text font={10} fontWeight="semibold" foregroundStyle={props.accent} lineLimit={1}>
        {trip.hasCode ? "码已保存" : "打开 App 出示"}
      </Text>
    </HStack>
  )
}

function NextTripRow(props: {
  trip: WidgetTrip
  now: number
  text: string
  sub: string
  accent: string
}) {
  const { trip } = props
  return (
    <HStack spacing={7} frame={{ maxWidth: "infinity" }}>
      <PlatformIcon id={trip.source} size={18} />
      <Text font={12} fontWeight="semibold" foregroundStyle={props.text} lineLimit={1}>{trip.code}</Text>
      <Text font={11} foregroundStyle={props.sub} lineLimit={1} minScaleFactor={0.7}>
        {shortPlace(trip.from, trip.fromCode)} → {shortPlace(trip.to, trip.toCode)}
      </Text>
      <Spacer minLength={3} />
      <Text font={10} foregroundStyle={props.accent} lineLimit={1}>
        {dayLabel(trip.departAt, props.now)} {timeOf(trip.departAt)}
      </Text>
    </HStack>
  )
}

function AutoSmall(props: { trip: WidgetTrip; now: number }) {
  const { trip, now } = props
  const color = trip.kind === "rail" ? "#E5484D" : "#0A84FF"
  return (
    <VStack alignment="leading" spacing={7} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      <HStack spacing={7}>
        <PlatformIcon id={trip.source} size={20} />
        <Text font={12} fontWeight="semibold" foregroundStyle="secondaryLabel">{trip.kind === "rail" ? "火车" : "航班"} · {trip.code}</Text>
        <Spacer />
        <Text font={10} foregroundStyle="secondaryLabel">{statusLabel(trip.status)}</Text>
      </HStack>
      <VStack alignment="leading" spacing={1}>
        <Text font={28} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.6}>{shortPlace(trip.from, trip.fromCode)}</Text>
        <HStack spacing={5}>
          <Image systemName={trip.kind === "flight" ? "airplane" : "arrow.right"} font={12} foregroundStyle={color} />
          <Text font={13} fontWeight="semibold" lineLimit={1}>{shortPlace(trip.to, trip.toCode)}</Text>
        </HStack>
      </VStack>
      <Spacer minLength={0} />
      <HStack spacing={5}>
        <Text font={13} fontWeight="bold" foregroundStyle={color} lineLimit={1}>{timeOf(trip.departAt)}</Text>
        <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1}>{countdownLabel(trip.departAt, now)}</Text>
      </HStack>
      <HStack spacing={4}>
        <Text font={10} foregroundStyle="secondaryLabel" lineLimit={1}>{trip.gate ? `${trip.kind === "flight" ? "登机口" : "检票口"} ${trip.gate}` : "口待定"}</Text>
        <Text font={10} foregroundStyle="tertiaryLabel">·</Text>
        <Text font={10} foregroundStyle="secondaryLabel" lineLimit={1}>{trip.seat || "座位待定"}</Text>
        <Spacer />
        <ActionButtons compact />
      </HStack>
    </VStack>
  )
}

function AutoMedium(props: { trip: WidgetTrip; next?: WidgetTrip; now: number }) {
  const { trip, now } = props
  const color = trip.kind === "rail" ? "#E5484D" : "#0A84FF"
  return (
    <VStack alignment="leading" spacing={10} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      <HStack spacing={8}>
        <PlatformIcon id={trip.source} size={22} />
        <Text font={13} fontWeight="bold">{trip.code}</Text>
        <Text font={11} foregroundStyle="secondaryLabel">{SOURCE_META[trip.source]?.name ?? ""} · {dayLabel(trip.departAt, now)}</Text>
        <Spacer />
        <ActionButtons compact />
      </HStack>
      <HStack spacing={8} alignment="center">
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={27} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.6}>{shortPlace(trip.from, trip.fromCode)}</Text>
          <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1}>{trip.from}</Text>
        </VStack>
        <VStack spacing={1}>
          <Text font={12} fontWeight="semibold" foregroundStyle={color}>{timeOf(trip.departAt)}</Text>
          <Image systemName={trip.kind === "flight" ? "airplane" : "arrow.right"} font={13} foregroundStyle={color} />
          <Text font={11} foregroundStyle="secondaryLabel">{trip.arriveAt ? timeOf(trip.arriveAt) : "--:--"}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
          <Text font={27} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.6}>{shortPlace(trip.to, trip.toCode)}</Text>
          <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1}>{trip.to}</Text>
        </VStack>
      </HStack>
      <HStack spacing={8}>
        <Text font={11} fontWeight="semibold" foregroundStyle={color} lineLimit={1}>{seatText(trip)}</Text>
        <Text font={11} foregroundStyle="secondaryLabel">·</Text>
        <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1}>{`${trip.kind === "flight" ? "登机口" : "检票口"} ${gateText(trip)}`}</Text>
        <Spacer />
        {props.next ? <Text font={10} foregroundStyle="tertiaryLabel" lineLimit={1}>下一程 {props.next.code}</Text> : null}
      </HStack>
    </VStack>
  )
}

function AutoLarge(props: { trip: WidgetTrip; trips: WidgetTrip[]; now: number; width: number; height?: number }) {
  const { trip, now } = props
  const color = trip.kind === "rail" ? "#E5484D" : "#0A84FF"
  const extras = props.trips.slice(1, 3)
  const mapHeight = largeMapHeight(props.height, !extras.length)
  return (
    <LargeSurface trip={trip} theme="auto" width={props.width} mapHeight={mapHeight} background="systemBackground" shadow="rgba(0,0,0,0.13)">
      <HStack spacing={7} frame={{ maxWidth: "infinity" }}>
        <PlatformIcon id={trip.source} size={19} />
        <VStack alignment="leading" spacing={0}>
          <HStack spacing={4}>
            <Text font={13} fontWeight="bold" lineLimit={1}>{trip.code}</Text>
            <Text font={10} foregroundStyle="secondaryLabel">{trip.kind === "rail" ? "火车" : "航班"}</Text>
          </HStack>
          <Text font={9} foregroundStyle="secondaryLabel" lineLimit={1}>
            {dayLabel(trip.departAt, now)} · {countdownLabel(trip.departAt, now)}
          </Text>
        </VStack>
        <TagText text={statusLabel(trip.status)} color={statusColor(trip)} />
        <Spacer minLength={3} />
        <ActionButtons compact />
      </HStack>
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 5 }}>
        <LargeRoute trip={trip} accent={color} titleColor="label" subColor="secondaryLabel" />
      </VStack>
      <HStack spacing={0} frame={{ maxWidth: "infinity" }} padding={{ top: 7 }}>
        <LargeMetric label={trip.kind === "flight" ? "登机口" : "检票口"} value={gateText(trip)} labelColor="secondaryLabel" valueColor="label" />
        <MetricRule color="separator" />
        <LargeMetric label="座位" value={trip.seat || "待定"} labelColor="secondaryLabel" valueColor="label" />
        <MetricRule color="separator" />
        <LargeMetric label="舱位" value={trip.cabin || (trip.kind === "rail" ? "铁路" : "航班")} labelColor="secondaryLabel" valueColor="label" />
      </HStack>
      <Spacer minLength={0} />
      {extras.length ? (
        <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 6 }}>
          <Rectangle fill="separator" frame={{ height: 0.5 }} />
          {extras.map(item => (
            <VStack key={item.id} padding={{ top: 2 }}>
              <NextTripRow trip={item} now={now} text="label" sub="secondaryLabel" accent={item.kind === "rail" ? "#E5484D" : "#0A84FF"} />
            </VStack>
          ))}
        </VStack>
      ) : null}
      {extras.length <= 1 ? (
        <VStack frame={{ maxWidth: "infinity" }} padding={{ top: extras.length ? 5 : 0 }}>
          <LargeFooter
            trip={trip}
            chip="rgba(120,120,128,0.12)"
            text="label"
            sub="secondaryLabel"
            accent={color}
          />
        </VStack>
      ) : null}
    </LargeSurface>
  )
}

function TagText(props: { text: string; color: string }) {
  return (
    <Text font={10} fontWeight="semibold" foregroundStyle={props.color} padding={{ horizontal: 7, vertical: 3 }} background={<Capsule fill="tertiarySystemFill" />}>
      {props.text}
    </Text>
  )
}

function BoardingLarge(props: { trip: WidgetTrip; now: number; next?: WidgetTrip; width: number; height?: number }) {
  const { trip, now } = props
  const mapHeight = largeMapHeight(props.height, !props.next)
  return (
    <LargeSurface trip={trip} theme="boarding" width={props.width} mapHeight={mapHeight} background="#0B1F3A" shadow="rgba(0,0,20,0.36)">
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <PlatformIcon id={trip.source} size={18} />
        <Text font={13} fontWeight="bold" foregroundStyle="#FFFFFF" lineLimit={1}>{trip.code}</Text>
        <Text font={9} fontWeight="bold" foregroundStyle="#64D2FF">BOARDING PASS</Text>
        <Spacer minLength={3} />
        <ActionButtons compact color="rgba(218,231,247,0.72)" />
      </HStack>
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 5 }}>
        <LargeRoute trip={trip} accent="#64D2FF" titleColor="#FFFFFF" subColor="#B8C7DD" />
      </VStack>
      <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <Rectangle fill="rgba(255,255,255,0.17)" frame={{ height: 0.5 }} />
      </VStack>
      <HStack spacing={0} frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <LargeMetric
          label={`登机口${trip.terminal ? ` ${trip.terminal}` : ""}`}
          value={gateText(trip)}
          labelColor="#8FA5C4"
          valueColor="#FFFFFF"
        />
        <MetricRule color="rgba(255,255,255,0.16)" />
        <LargeMetric label="座位" value={trip.seat || "待定"} labelColor="#8FA5C4" valueColor="#FFFFFF" />
        <MetricRule color="rgba(255,255,255,0.16)" />
        <LargeMetric label="日期" value={dayLabel(trip.departAt, now)} labelColor="#8FA5C4" valueColor="#FFFFFF" valueSize={13} />
      </HStack>
      <Spacer minLength={0} />
      {props.next ? (
        <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 5 }}>
          <NextTripRow trip={props.next} now={now} text="#FFFFFF" sub="#9BB0CB" accent="#64D2FF" />
        </VStack>
      ) : null}
      <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <LargeFooter trip={trip} chip="rgba(255,255,255,0.085)" text="#FFFFFF" sub="#92A8C5" accent="#64D2FF" />
      </VStack>
    </LargeSurface>
  )
}

function RailLarge(props: { trip: WidgetTrip; now: number; next?: WidgetTrip; width: number; height?: number }) {
  const { trip, now } = props
  const mapHeight = largeMapHeight(props.height, !props.next)
  return (
    <LargeSurface trip={trip} theme="rail" width={props.width} mapHeight={mapHeight} background="#F7F4EE" shadow="rgba(68,42,22,0.17)">
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <PlatformIcon id={trip.source} size={18} />
        <Text font={13} fontWeight="bold" foregroundStyle="#1C1C1E" lineLimit={1}>{trip.code}</Text>
        <Text font={9} fontWeight="bold" foregroundStyle="#D93A32">TRAIN TICKET</Text>
        <Spacer minLength={3} />
        <ActionButtons compact color="#8A776A" />
      </HStack>
      <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 5 }}>
        <LargeRoute trip={trip} accent="#D93A32" titleColor="#1C1C1E" subColor="#77716A" />
      </VStack>
      <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <Rectangle fill="rgba(54,36,24,0.13)" frame={{ height: 0.5 }} />
      </VStack>
      <HStack spacing={0} frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <LargeMetric label="检票口" value={gateText(trip)} labelColor="#77716A" valueColor="#1C1C1E" />
        <MetricRule color="rgba(54,36,24,0.12)" />
        <LargeMetric
          label={`座位${trip.coach ? ` ${trip.coach}车` : ""}`}
          value={trip.seat || "待定"}
          labelColor="#77716A"
          valueColor="#1C1C1E"
        />
        <MetricRule color="rgba(54,36,24,0.12)" />
        <LargeMetric label="日期" value={dayLabel(trip.departAt, now)} labelColor="#77716A" valueColor="#1C1C1E" valueSize={13} />
      </HStack>
      <Spacer minLength={0} />
      {props.next ? (
        <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 5 }}>
          <NextTripRow trip={props.next} now={now} text="#1C1C1E" sub="#77716A" accent="#D93A32" />
        </VStack>
      ) : null}
      <VStack frame={{ maxWidth: "infinity" }} padding={{ top: 6 }}>
        <LargeFooter trip={trip} chip="rgba(68,45,25,0.055)" text="#2A211C" sub="#7A6A5E" accent="#D93A32" />
      </VStack>
    </LargeSurface>
  )
}

function AgendaLarge(props: { trips: WidgetTrip[]; now: number; trip: WidgetTrip; width: number; height?: number }) {
  const { trips, now, trip } = props
  const count = Math.min(4, trips.length)
  const items = trips.slice(0, count)
  const mapHeight = Math.min(210, largeMapHeight(props.height, false) + (4 - count) * 6)
  return (
    <LargeSurface trip={trip} theme="agenda" width={props.width} mapHeight={mapHeight} background="systemBackground" shadow="rgba(0,0,0,0.13)">
      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <Text font={13} fontWeight="bold">接下来</Text>
        <Text font={10} foregroundStyle="secondaryLabel">{trips.length} 程</Text>
        <Spacer />
        <ActionButtons compact />
      </HStack>
      <VStack alignment="leading" spacing={count <= 2 ? 10 : 7} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 7 }}>
        {items.map((item, index) => (
          <HStack key={item.id} spacing={8} frame={{ maxWidth: "infinity" }}>
            <PlatformIcon id={item.source} size={count <= 2 ? 31 : 27} />
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <HStack spacing={5}>
                <Text font={13} fontWeight="bold" lineLimit={1}>{item.code}</Text>
                <Text font={10} foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.68}>
                  {shortPlace(item.from, item.fromCode)} → {shortPlace(item.to, item.toCode)}
                </Text>
              </HStack>
              <Text font={9} foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.7}>
                {dayLabel(item.departAt, now)} {timeOf(item.departAt)} · {item.gate ? `${item.kind === "flight" ? "登机口" : "检票口"} ${item.gate}` : seatText(item)}
              </Text>
            </VStack>
            {index === 0 ? <TagText text={statusLabel(item.status)} color={statusColor(item)} /> : null}
          </HStack>
        ))}
      </VStack>
      <Spacer minLength={0} />
      {count < 4 ? (
        <HStack
          spacing={6}
          frame={{ maxWidth: "infinity" }}
          padding={{ horizontal: 9, vertical: 6 }}
          background={{ style: "rgba(120,120,128,0.12)" as any, shape: { type: "rect", cornerRadius: 11, style: "continuous" } }}
        >
          <Image systemName="calendar" font={10} foregroundStyle="secondaryLabel" />
          <Text font={10} foregroundStyle="secondaryLabel" lineLimit={1}>已显示 {count} 程</Text>
          <Spacer />
          <Text font={10} fontWeight="semibold" foregroundStyle="#0A84FF">打开 App 查看全部</Text>
        </HStack>
      ) : null}
    </LargeSurface>
  )
}

function BoardingView(props: { trip: WidgetTrip; family: string; now: number; next?: WidgetTrip; width: number; height?: number }) {
  const { trip, now } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  const medium = props.family === "systemMedium"
  const bg = "#0B1F3A"
  if (large) return <BoardingLarge trip={trip} now={now} next={props.next} width={props.width} height={props.height} />
  return (
    <VStack alignment="leading" spacing={medium || large ? 8 : 7} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={bg} widgetBackground={bg}>
      <HStack spacing={6}>
        <PlatformIcon id={trip.source} size={18} />
        <Text font={10} fontWeight="bold" foregroundStyle="#64D2FF">BOARDING PASS</Text>
        <Spacer />
        <Text font={11} fontWeight="semibold" foregroundStyle="#FFFFFF">{trip.code}</Text>
        <ActionButtons compact />
      </HStack>
      <HStack spacing={7} alignment="center">
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={medium || large ? 30 : 25} fontWeight="bold" fontDesign="rounded" foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.from, trip.fromCode)}</Text>
          <Text font={10} foregroundStyle="#B8C7DD" lineLimit={1}>{trip.from}</Text>
        </VStack>
        <VStack spacing={1}>
          <Text font={medium || large ? 17 : 14} fontWeight="bold" foregroundStyle="#FFFFFF">{timeOf(trip.departAt)}</Text>
          <Image systemName="airplane" font={14} foregroundStyle="#64D2FF" />
          <Text font={10} foregroundStyle="#B8C7DD">{trip.arriveAt ? timeOf(trip.arriveAt) : "--:--"}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
          <Text font={medium || large ? 30 : 25} fontWeight="bold" fontDesign="rounded" foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.to, trip.toCode)}</Text>
          <Text font={10} foregroundStyle="#B8C7DD" lineLimit={1}>{trip.to}</Text>
        </VStack>
      </HStack>
      <Rectangle fill="rgba(255,255,255,0.2)" frame={{ height: 0.5 }} />
      <HStack spacing={8}>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#8FA5C4">登机口</Text>
          <Text font={medium || large ? 17 : 14} fontWeight="bold" foregroundStyle="#FFFFFF">{gateText(trip)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#8FA5C4">座位</Text>
          <Text font={medium || large ? 17 : 14} fontWeight="bold" foregroundStyle="#FFFFFF" lineLimit={1}>{trip.seat || "待定"}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1}>
          <Text font={9} foregroundStyle="#8FA5C4">{dayLabel(trip.departAt, now)}</Text>
          <Text font={11} fontWeight="semibold" foregroundStyle="#64D2FF" lineLimit={1}>{trip.hasCode ? "码已导入" : "打开 App 出示"}</Text>
        </VStack>
      </HStack>
      {large && props.next ? (
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#8FA5C4">下一程</Text>
          <Text font={11} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1}>{props.next.code} · {shortPlace(props.next.from, props.next.fromCode)} → {shortPlace(props.next.to, props.next.toCode)} · {dayLabel(props.next.departAt, now)}</Text>
        </VStack>
      ) : null}
    </VStack>
  )
}

function RailView(props: { trip: WidgetTrip; family: string; now: number; next?: WidgetTrip; width: number; height?: number }) {
  const { trip, now } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  const medium = props.family === "systemMedium"
  if (large) return <RailLarge trip={trip} now={now} next={props.next} width={props.width} height={props.height} />
  return (
    <VStack alignment="leading" spacing={medium || large ? 8 : 7} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="#F7F4EE" widgetBackground="#F7F4EE">
      <HStack spacing={6}>
        <PlatformIcon id={trip.source} size={18} />
        <Text font={10} fontWeight="bold" foregroundStyle="#D93A32">TRAIN TICKET</Text>
        <Spacer />
        <Text font={12} fontWeight="bold" foregroundStyle="#1C1C1E">{trip.code}</Text>
        <ActionButtons compact />
      </HStack>
      <HStack spacing={8} alignment="center">
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={medium || large ? 27 : 23} fontWeight="bold" fontDesign="rounded" foregroundStyle="#1C1C1E" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.from, trip.fromCode)}</Text>
          <Text font={10} foregroundStyle="#77716A" lineLimit={1}>{trip.from}</Text>
        </VStack>
        <VStack spacing={1}>
          <Text font={medium || large ? 16 : 13} fontWeight="bold" foregroundStyle="#D93A32">{timeOf(trip.departAt)}</Text>
          <Image systemName="arrow.right" font={13} foregroundStyle="#D93A32" />
          <Text font={10} foregroundStyle="#77716A">{trip.arriveAt ? timeOf(trip.arriveAt) : "--:--"}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
          <Text font={medium || large ? 27 : 23} fontWeight="bold" fontDesign="rounded" foregroundStyle="#1C1C1E" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.to, trip.toCode)}</Text>
          <Text font={10} foregroundStyle="#77716A" lineLimit={1}>{trip.to}</Text>
        </VStack>
      </HStack>
      <Rectangle fill="rgba(0,0,0,0.12)" frame={{ height: 0.5 }} />
      <HStack spacing={8}>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#77716A">检票口</Text>
          <Text font={medium || large ? 16 : 13} fontWeight="bold" foregroundStyle="#1C1C1E">{gateText(trip)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#77716A">座位</Text>
          <Text font={medium || large ? 15 : 13} fontWeight="bold" foregroundStyle="#1C1C1E" lineLimit={1}>{seatText(trip)}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1}>
          <Text font={9} foregroundStyle="#77716A">{dayLabel(trip.departAt, now)}</Text>
          <Text font={11} fontWeight="semibold" foregroundStyle="#D93A32" lineLimit={1}>{trip.hasCode ? "码已导入" : "打开 App 出示"}</Text>
        </VStack>
      </HStack>
      {large && props.next ? (
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={9} foregroundStyle="#77716A">下一程</Text>
          <Text font={11} fontWeight="semibold" foregroundStyle="#1C1C1E" lineLimit={1}>{props.next.code} · {shortPlace(props.next.from, props.next.fromCode)} → {shortPlace(props.next.to, props.next.toCode)} · {dayLabel(props.next.departAt, now)}</Text>
        </VStack>
      ) : null}
    </VStack>
  )
}

function AgendaView(props: { trips: WidgetTrip[]; family: string; now: number; trip: WidgetTrip; width: number; height?: number }) {
  const { trips, now, trip } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  if (large) return <AgendaLarge trips={trips} now={now} trip={trip} width={props.width} height={props.height} />
  const count = large ? 4 : props.family === "systemMedium" ? 2 : 1
  return (
    <VStack alignment="leading" spacing={8} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      <HStack spacing={6}>
        <Text font={13} fontWeight="bold">接下来</Text>
        <Text font={10} foregroundStyle="secondaryLabel">{dayLabel(trip.departAt, now)}</Text>
        <Spacer />
        <ActionButtons compact />
      </HStack>
      {trips.slice(0, count).map((item, index) => (
        <HStack key={item.id} spacing={8}>
          <PlatformIcon id={item.source} size={large ? 30 : 24} />
          <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <HStack spacing={5}>
              <Text font={large ? 13 : 11} fontWeight="bold" lineLimit={1}>{item.code}</Text>
              <Text font={large ? 11 : 9} foregroundStyle="secondaryLabel" lineLimit={1}>{shortPlace(item.from, item.fromCode)} → {shortPlace(item.to, item.toCode)}</Text>
            </HStack>
            <Text font={large ? 10 : 9} foregroundStyle="secondaryLabel" lineLimit={1}>{dayLabel(item.departAt, now)} {timeOf(item.departAt)} · {item.gate ? `${item.kind === "flight" ? "登机口" : "检票口"} ${item.gate}` : seatText(item)}</Text>
          </VStack>
          {index === 0 ? <TagText text={statusLabel(item.status)} color={statusColor(item)} /> : null}
        </HStack>
      ))}
    </VStack>
  )
}

function AccessoryRectangular(props: { trip: WidgetTrip; now: number }) {
  const { trip, now } = props
  return (
    <VStack alignment="leading" spacing={2} padding={4} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} foregroundStyle="white">
      <HStack spacing={4}>
        <Image systemName={KIND_META[trip.kind].icon} font={11} foregroundStyle="white" />
        <Text font={11} fontWeight="bold" lineLimit={1}>{trip.code}</Text>
        <Spacer />
        <Text font={11} fontWeight="semibold">{timeOf(trip.departAt)}</Text>
      </HStack>
      <Text font={13} fontWeight="bold" lineLimit={1}>{shortPlace(trip.from, trip.fromCode)} → {shortPlace(trip.to, trip.toCode)}</Text>
      <Text font={10} foregroundStyle="rgba(255,255,255,0.7)" lineLimit={1}>{dayLabel(trip.departAt, now)} · {trip.gate ? `口 ${trip.gate}` : seatText(trip)}</Text>
    </VStack>
  )
}

function AccessoryCircular(props: { trip: WidgetTrip; now: number }) {
  const { trip } = props
  return (
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} foregroundStyle="white">
      <Image systemName={KIND_META[trip.kind].icon} font={13} foregroundStyle="white" />
      <Text font={13} fontWeight="bold" lineLimit={1}>{timeOf(trip.departAt)}</Text>
      <Text font={8} foregroundStyle="rgba(255,255,255,0.7)" lineLimit={1}>{trip.code}</Text>
    </VStack>
  )
}

function AccessoryInline(props: { trip: WidgetTrip }) {
  return <Text font={13} fontWeight="semibold" foregroundStyle="white" lineLimit={1}>{`${props.trip.code} ${timeOf(props.trip.departAt)} ${shortPlace(props.trip.from, props.trip.fromCode)}→${shortPlace(props.trip.to, props.trip.toCode)}`}</Text>
}

export function WidgetView(props: {
  snapshot: WidgetSnapshot | null
  family: string
  parameter?: string
  selectedIndex?: number
  now?: number
  fallbackStyle?: WidgetStyle
  displayWidth?: number
  displayHeight?: number
}) {
  const now = props.now ?? Date.now()
  const trips = props.snapshot?.trips ?? []
  if (!trips.length) return <EmptyWidget compact={props.family !== "systemMedium" && props.family !== "systemLarge"} />
  const index = Math.abs(Number(props.selectedIndex) || 0) % trips.length
  const trip = trips[index]
  const style = parameterStyle(props.parameter, props.fallbackStyle ?? "auto")
  if (props.family === "accessoryRectangular") return <AccessoryRectangular trip={trip} now={now} />
  if (props.family === "accessoryCircular") return <AccessoryCircular trip={trip} now={now} />
  if (props.family === "accessoryInline") return <AccessoryInline trip={trip} />
  const chosen = effectiveStyle(style, trip)
  const width = largeMapWidth(props.displayWidth)
  const height = props.displayHeight
  if (chosen === "agenda") return <AgendaView trips={trips.slice(index)} family={props.family} now={now} trip={trip} width={width} height={height} />
  if (chosen === "boarding") return <BoardingView trip={trip} family={props.family} now={now} next={trips[index + 1]} width={width} height={height} />
  if (chosen === "rail") return <RailView trip={trip} family={props.family} now={now} next={trips[index + 1]} width={width} height={height} />
  if (props.family === "systemMedium") return <AutoMedium trip={trip} next={trips[index + 1]} now={now} />
  if (props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait") return <AutoLarge trip={trip} trips={trips.slice(index)} now={now} width={width} height={height} />
  return <AutoSmall trip={trip} now={now} />
}
