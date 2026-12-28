import { HStack, Image, Spacer, Text, VStack } from "scripting"
import {
  KIND_META,
  SOURCE_META,
  countdownLabel,
  dateTimeLabel,
  dayLabel,
  durationLabel,
  routeText,
  statusLabel,
  timeOf,
  tripStatusOf,
  type Trip,
} from "../model"
import { C, FONT, GAP } from "../theme"
import { Card, Divider, Tag } from "./kit"
import { PlatformIcon } from "./platformIcon"
import { platformIconForSource } from "../platforms"

export function seatLabel(trip: Trip): string {
  const cabin = trip.cabin || ""
  const coach = trip.coach ? `${trip.coach}车` : ""
  const seat = trip.seat || ""
  return [cabin, coach, seat].filter(Boolean).join(" · ") || "座位待定"
}

export function gateLabel(trip: Trip): string {
  const prefix = trip.kind === "flight" ? "登机口" : "检票口"
  return trip.gate ? `${prefix} ${trip.gate}` : `${prefix} 待定`
}

function statusColor(status: string): any {
  if (status === "cancelled") return C.red
  if (status === "boarding") return C.orange
  if (status === "departed") return C.blue
  if (status === "arrived") return C.green
  return C.blue
}

function kindColor(trip: Trip): any {
  return trip.kind === "rail" ? "#E5484D" : "#0A84FF"
}

function routeCode(trip: Trip, side: "from" | "to"): string {
  const value = side === "from" ? trip.fromCode : trip.toCode
  if (value) return value
  const name = side === "from" ? trip.from : trip.to
  return (name || "—").replace(/机场|国际|站/g, "").slice(0, 4)
}

export function TripHeroCard(props: { trip: Trip; now?: number }) {
  const { trip } = props
  const now = props.now ?? Date.now()
  const status = tripStatusOf(trip, now)
  const color = kindColor(trip)
  const meta = KIND_META[trip.kind]
  const source = SOURCE_META[trip.source]?.name ?? trip.source
  const platformId = platformIconForSource(trip.source)
  return (
    <Card inner={0}>
      <VStack spacing={0}>
        <HStack spacing={10} padding={{ horizontal: 16, top: 14, bottom: 10 }}>
          {platformId ? (
            <PlatformIcon id={platformId} size={34} />
          ) : (
            <VStack frame={{ width: 34, height: 34 }} background={{ style: color, shape: { type: "rect", cornerRadius: 11, style: "continuous" } }}>
              <Image systemName={meta.icon} font={17} fontWeight="semibold" foregroundStyle="white" />
            </VStack>
          )}
          <VStack alignment="leading" spacing={1}>
            <Text font={FONT.text} fontWeight="bold">{trip.code || meta.name}</Text>
            <Text font={FONT.note} foregroundStyle={C.secondary}>{`${source} · ${dayLabel(trip.departAt, now)}`}</Text>
          </VStack>
          <Spacer />
          <Tag text={statusLabel(status)} color={statusColor(status)} filled={status === "boarding"} />
        </HStack>
        <VStack alignment="leading" spacing={12} padding={{ horizontal: 16, bottom: 14 }}>
          <HStack spacing={8} alignment="center">
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={trip.fromCode ? 28 : 22} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.65}>{routeCode(trip, "from")}</Text>
              <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={1}>{trip.from || "出发地"}</Text>
            </VStack>
            <VStack spacing={2}>
              <Text font={FONT.note} foregroundStyle={C.secondary}>{timeOf(trip.departAt)}</Text>
              <Image systemName={trip.kind === "flight" ? "airplane" : "arrow.right"} font={14} foregroundStyle={color} />
              <Text font={FONT.note} foregroundStyle={C.secondary}>{trip.arriveAt ? timeOf(trip.arriveAt) : "--:--"}</Text>
            </VStack>
            <VStack alignment="trailing" spacing={2} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
              <Text font={trip.toCode ? 28 : 22} fontWeight="bold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.65}>{routeCode(trip, "to")}</Text>
              <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={1}>{trip.to || "目的地"}</Text>
            </VStack>
          </HStack>
          <Divider />
          <HStack spacing={8}>
            <VStack alignment="leading" spacing={1}>
              <Text font={FONT.note} foregroundStyle={C.secondary}>出发</Text>
              <Text font={FONT.label} fontWeight="semibold">{dateTimeLabel(trip.departAt)}</Text>
            </VStack>
            <Spacer />
            <VStack alignment="trailing" spacing={1}>
              <Text font={FONT.note} foregroundStyle={C.secondary}>{durationLabel(trip.departAt, trip.arriveAt) || "行程"}</Text>
              <Text font={FONT.label} fontWeight="semibold" foregroundStyle={color}>{countdownLabel(trip.departAt, now)}</Text>
            </VStack>
          </HStack>
          <HStack spacing={8}>
            <Text font={FONT.label} fontWeight="medium" foregroundStyle={color}>{seatLabel(trip)}</Text>
            <Text font={FONT.label} foregroundStyle={C.tertiary}>·</Text>
            <Text font={FONT.label} foregroundStyle={C.secondary}>{gateLabel(trip)}</Text>
            {trip.terminal ? <Text font={FONT.label} foregroundStyle={C.secondary}>{`· ${trip.terminal}`}</Text> : null}
          </HStack>
        </VStack>
      </VStack>
    </Card>
  )
}

export function TripRowContent(props: { trip: Trip; now?: number; showDate?: boolean }) {
  const { trip } = props
  const now = props.now ?? Date.now()
  const status = tripStatusOf(trip, now)
  const color = kindColor(trip)
  const platformId = platformIconForSource(trip.source)
  return (
    <HStack spacing={12} padding={{ horizontal: 14, vertical: 12 }} frame={{ maxWidth: "infinity", minHeight: 72 }} contentShape="rect">
      {platformId ? (
        <PlatformIcon id={platformId} size={40} />
      ) : (
        <VStack frame={{ width: 40, height: 40 }} background={{ style: color, shape: { type: "rect", cornerRadius: 13, style: "continuous" } }}>
          <Image systemName={KIND_META[trip.kind].icon} font={19} fontWeight="semibold" foregroundStyle="white" />
        </VStack>
      )}
      <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <HStack spacing={6}>
          <Text font={FONT.text} fontWeight="semibold" lineLimit={1}>{trip.code || KIND_META[trip.kind].name}</Text>
          <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={1}>{routeText(trip)}</Text>
        </HStack>
        <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={1}>
          {`${props.showDate === false ? dayLabel(trip.departAt, now) : dateTimeLabel(trip.departAt)} · ${seatLabel(trip)}`}
        </Text>
      </VStack>
      <VStack alignment="trailing" spacing={3}>
        <Text font={FONT.label} fontWeight="semibold" foregroundStyle={status === "cancelled" ? C.red : color}>{statusLabel(status)}</Text>
        <Text font={FONT.note} foregroundStyle={C.secondary}>{SOURCE_META[trip.source]?.name ?? ""}</Text>
      </VStack>
    </HStack>
  )
}

export function TripTicketStub(props: { trip: Trip; now?: number }) {
  const { trip } = props
  const now = props.now ?? Date.now()
  const status = tripStatusOf(trip, now)
  const color = kindColor(trip)
  const platformId = platformIconForSource(trip.source)
  return (
    <Card inner={0}>
      <VStack spacing={0}>
        <HStack spacing={12} padding={{ horizontal: 16, top: 15, bottom: 12 }}>
          {platformId ? <PlatformIcon id={platformId} size={36} /> : null}
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.note} foregroundStyle={C.secondary}>{trip.kind === "flight" ? "BOARDING PASS" : "TRAIN TICKET"}</Text>
            <Text font={24} fontWeight="bold" fontDesign="rounded" lineLimit={1}>{trip.code || KIND_META[trip.kind].name}</Text>
            <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={1}>{routeText(trip)}</Text>
          </VStack>
          <VStack alignment="trailing" spacing={2}>
            <Text font={FONT.note} foregroundStyle={C.secondary}>{dayLabel(trip.departAt, now)}</Text>
            <Text font={FONT.big} fontWeight="bold" fontDesign="rounded">{timeOf(trip.departAt)}</Text>
            <Text font={FONT.note} foregroundStyle={status === "cancelled" ? C.red : color}>{statusLabel(status)}</Text>
          </VStack>
        </HStack>
        <HStack spacing={12} padding={{ horizontal: 16, bottom: 15 }}>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.note} foregroundStyle={C.secondary}>{trip.kind === "flight" ? "登机口" : "检票口"}</Text>
            <Text font={FONT.title} fontWeight="bold">{trip.gate || "待定"}</Text>
          </VStack>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.note} foregroundStyle={C.secondary}>座位</Text>
            <Text font={FONT.title} fontWeight="bold" lineLimit={1}>{trip.seat || "待定"}</Text>
          </VStack>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.note} foregroundStyle={C.secondary}>{trip.kind === "flight" ? "航站楼" : "车厢"}</Text>
            <Text font={FONT.title} fontWeight="bold" lineLimit={1}>{trip.terminal || trip.coach || "待定"}</Text>
          </VStack>
        </HStack>
      </VStack>
    </Card>
  )
}
