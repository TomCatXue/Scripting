import { Button, Capsule, HStack, Image, Rectangle, Spacer, Text, VStack, Widget } from "scripting"
import {
  KIND_META,
  SOURCE_META,
  countdownLabel,
  dayLabel,
  routeText,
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

function largeMapWidth(): number {
  return Math.max(260, Math.floor((Widget.displaySize?.width ?? 338) - 30))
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

function ActionButtons(props: { compact?: boolean }) {
  return (
    <HStack spacing={6}>
      <Button intent={RefreshTripsIntent(undefined)} accessibilityLabel="刷新行程">
        <Image systemName="arrow.clockwise" font={props.compact ? 11 : 13} fontWeight="semibold" foregroundStyle="secondaryLabel" />
      </Button>
      <Button intent={NextTripIntent(undefined)} accessibilityLabel="下一条行程">
        <Image systemName="arrow.right.circle" font={props.compact ? 11 : 13} fontWeight="semibold" foregroundStyle="secondaryLabel" />
      </Button>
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

function AutoLarge(props: { trip: WidgetTrip; trips: WidgetTrip[]; now: number }) {
  const { trip, now } = props
  const color = trip.kind === "rail" ? "#E5484D" : "#0A84FF"
  const mapHeight = props.trips.length > 1 ? 104 : 132
  return (
    <VStack alignment="leading" spacing={8} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      <RouteMap trip={trip} width={largeMapWidth()} height={mapHeight} theme="auto" />
      <HStack spacing={8}>
        <Text font={14} fontWeight="bold">下一程</Text>
        <TagText text={statusLabel(trip.status)} color={statusColor(trip)} />
        <Spacer />
        <ActionButtons compact />
      </HStack>
      <VStack alignment="leading" spacing={3}>
        <HStack spacing={5}>
          <PlatformIcon id={trip.source} size={20} />
          <Text font={13} fontWeight="semibold" foregroundStyle={color}>{trip.code} · {trip.kind === "rail" ? "火车" : "航班"}</Text>
        </HStack>
        <HStack spacing={8}>
          <Text font={30} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.from, trip.fromCode)}</Text>
          <Image systemName={trip.kind === "flight" ? "airplane" : "arrow.right"} font={17} foregroundStyle={color} />
          <Text font={30} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.55}>{shortPlace(trip.to, trip.toCode)}</Text>
        </HStack>
        <Text font={12} foregroundStyle="secondaryLabel" lineLimit={1}>{routeText(trip)} · {dayLabel(trip.departAt, now)}</Text>
      </VStack>
      <HStack spacing={8}>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={10} foregroundStyle="secondaryLabel">出发</Text>
          <Text font={18} fontWeight="bold">{timeOf(trip.departAt)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={10} foregroundStyle="secondaryLabel">{trip.kind === "flight" ? "登机口" : "检票口"}</Text>
          <Text font={18} fontWeight="bold">{gateText(trip)}</Text>
        </VStack>
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={10} foregroundStyle="secondaryLabel">座位</Text>
          <Text font={16} fontWeight="bold" lineLimit={1}>{trip.seat || "待定"}</Text>
        </VStack>
        <VStack alignment="trailing" spacing={1}>
          <Text font={10} foregroundStyle="secondaryLabel">{countdownLabel(trip.departAt, now)}</Text>
          <Text font={11} fontWeight="semibold" foregroundStyle={color} lineLimit={1}>{trip.hasCode ? "码已导入" : "官方出示"}</Text>
        </VStack>
      </HStack>
      {props.trips.length > 1 ? (
        <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Rectangle fill="separator" frame={{ height: 0.5 }} />
          {props.trips.slice(1, 3).map(item => (
            <HStack key={item.id} spacing={8}>
              <Image systemName={KIND_META[item.kind].icon} font={11} foregroundStyle={item.kind === "rail" ? "#E5484D" : "#0A84FF"} frame={{ width: 16 }} />
              <Text font={11} fontWeight="semibold" lineLimit={1}>{item.code}</Text>
              <Text font={11} foregroundStyle="secondaryLabel" lineLimit={1}>{shortPlace(item.from, item.fromCode)} → {shortPlace(item.to, item.toCode)}</Text>
              <Spacer />
              <Text font={11} foregroundStyle="secondaryLabel">{dayLabel(item.departAt, now)} {timeOf(item.departAt)}</Text>
            </HStack>
          ))}
        </VStack>
      ) : null}
    </VStack>
  )
}

function TagText(props: { text: string; color: string }) {
  return (
    <Text font={10} fontWeight="semibold" foregroundStyle={props.color} padding={{ horizontal: 7, vertical: 3 }} background={<Capsule fill="tertiarySystemFill" />}>
      {props.text}
    </Text>
  )
}

function BoardingView(props: { trip: WidgetTrip; family: string; now: number; next?: WidgetTrip }) {
  const { trip, now } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  const medium = props.family === "systemMedium"
  const bg = "#0B1F3A"
  return (
    <VStack alignment="leading" spacing={medium || large ? 8 : 7} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={bg} widgetBackground={bg}>
      {large ? <RouteMap trip={trip} width={largeMapWidth()} height={116} theme="boarding" /> : null}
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

function RailView(props: { trip: WidgetTrip; family: string; now: number; next?: WidgetTrip }) {
  const { trip, now } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  const medium = props.family === "systemMedium"
  return (
    <VStack alignment="leading" spacing={medium || large ? 8 : 7} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="#F7F4EE" widgetBackground="#F7F4EE">
      {large ? <RouteMap trip={trip} width={largeMapWidth()} height={116} theme="rail" /> : null}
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

function AgendaView(props: { trips: WidgetTrip[]; family: string; now: number; trip: WidgetTrip }) {
  const { trips, now, trip } = props
  const large = props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait"
  const count = large ? 4 : props.family === "systemMedium" ? 2 : 1
  return (
    <VStack alignment="leading" spacing={8} padding={15} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground" widgetBackground="systemBackground">
      {large ? <RouteMap trip={trip} width={largeMapWidth()} height={122} theme="agenda" /> : null}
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
  if (chosen === "agenda") return <AgendaView trips={trips.slice(index)} family={props.family} now={now} trip={trip} />
  if (chosen === "boarding") return <BoardingView trip={trip} family={props.family} now={now} next={trips[index + 1]} />
  if (chosen === "rail") return <RailView trip={trip} family={props.family} now={now} next={trips[index + 1]} />
  if (props.family === "systemMedium") return <AutoMedium trip={trip} next={trips[index + 1]} now={now} />
  if (props.family === "systemLarge" || props.family === "systemExtraLarge" || props.family === "systemExtraLargePortrait") return <AutoLarge trip={trip} trips={trips.slice(index)} now={now} />
  return <AutoSmall trip={trip} now={now} />
}
