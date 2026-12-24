import {
  VStack,
  HStack,
  ZStack,
  Text,
  Spacer,
  Capsule,
  Rectangle,
  RoundedRectangle,
  GeometryReader,
  Gauge,
  Image,
  SVG,
  Widget,
} from "scripting"
import type { Color, DynamicShapeStyle, ShapeStyle } from "scripting"
import type { Bundle, Settings, WidgetAppearance, WidgetStyle } from "./shared"
import { daysLeftText, fmtGB, formatPhone, resolveWidgetStyle } from "./shared"

/* -------------------------------------------------------------------------- */
/*  Apple iOS semantic palette (pure black dark mode, crisp white light mode) */
/* -------------------------------------------------------------------------- */

const dynamic = (light: Color, dark: Color): DynamicShapeStyle => ({ light, dark })

function isTransparentWidget(): boolean {
  try {
    return Boolean(
      (Widget as any).isTransparentMode ||
        (Widget as any).isTransparentBackground ||
        (Widget as any).isBlurMode
    )
  } catch {
    return false
  }
}

type PaletteColor = ShapeStyle | DynamicShapeStyle

// Balanced mid-tone iOS hues for static SVG arcs/rings (high contrast on both #F2F2F7 and #1C1C1E).
const SVG_BLUE = "#007AFF"
const SVG_CYAN = "#0099DB"
const SVG_GREEN = "#28CD41"
const SVG_ORANGE = "#FF9500"
const SVG_RED = "#FF3B30"

type ThemePalette = {
  transparent: boolean
  appearance: WidgetAppearance
  bg: any
  card: PaletteColor
  pill: PaletteColor
  track: PaletteColor
  hairline: PaletteColor
  text: PaletteColor
  sub: PaletteColor
  faint: PaletteColor
  blue: PaletteColor
  cyan: PaletteColor
  green: PaletteColor
  orange: PaletteColor
  orangeSoft: PaletteColor
  red: PaletteColor
  redSoft: PaletteColor
}

function buildPalette(appearanceInput: WidgetAppearance = "auto"): ThemePalette {
  const appearance: WidgetAppearance =
    appearanceInput === "light" || appearanceInput === "dark" ? appearanceInput : "auto"
  const transparent = isTransparentWidget()

  const pick = (autoVal: PaletteColor, lightVal: Color, darkVal: Color): PaletteColor =>
    appearance === "light" ? lightVal : appearance === "dark" ? darkVal : autoVal

  const bg = transparent
    ? ("clear" as Color)
    : appearance === "light"
      ? ("#FFFFFF" as Color)
      : appearance === "dark"
        ? ("#000000" as Color)
        : ("systemBackground" as Color)

  const card = transparent
    ? pick(
        dynamic("rgba(255,255,255,0.58)", "rgba(28,28,30,0.62)"),
        "rgba(255,255,255,0.58)",
        "rgba(28,28,30,0.62)"
      )
    : pick("secondarySystemBackground", "#F2F2F7", "#1C1C1E")

  const pill = transparent
    ? pick(
        dynamic("rgba(255,255,255,0.72)", "rgba(44,44,46,0.68)"),
        "rgba(255,255,255,0.72)",
        "rgba(44,44,46,0.68)"
      )
    : pick(
        dynamic("rgba(120,120,128,0.12)", "rgba(120,120,128,0.24)"),
        "rgba(120,120,128,0.12)",
        "#2C2C2E"
      )

  const track = transparent
    ? pick(
        dynamic("rgba(120,120,128,0.22)", "rgba(120,120,128,0.34)"),
        "rgba(120,120,128,0.22)",
        "rgba(120,120,128,0.34)"
      )
    : pick(
        dynamic("rgba(120,120,128,0.16)", "rgba(120,120,128,0.30)"),
        "rgba(120,120,128,0.16)",
        "#2C2C2E"
      )

  const hairline = transparent
    ? pick(
        dynamic("rgba(60,60,67,0.20)", "rgba(255,255,255,0.18)"),
        "rgba(60,60,67,0.20)",
        "rgba(255,255,255,0.18)"
      )
    : pick("separator", "rgba(60,60,67,0.22)", "rgba(84,84,88,0.65)")

  return {
    transparent,
    appearance,
    bg,
    card,
    pill,
    track,
    hairline,
    text: transparent
      ? pick(dynamic("#000000", "#FFFFFF"), "#000000", "#FFFFFF")
      : pick("label", "#000000", "#FFFFFF"),
    sub: transparent
      ? pick(
          dynamic("rgba(28,28,30,0.76)", "rgba(235,235,245,0.76)"),
          "rgba(28,28,30,0.76)",
          "rgba(235,235,245,0.76)"
        )
      : pick("secondaryLabel", "rgba(60,60,67,0.68)", "rgba(235,235,245,0.64)"),
    faint: transparent
      ? pick(
          dynamic("rgba(28,28,30,0.56)", "rgba(235,235,245,0.54)"),
          "rgba(28,28,30,0.56)",
          "rgba(235,235,245,0.54)"
        )
      : pick(
          dynamic("rgba(60,60,67,0.46)", "rgba(235,235,245,0.42)"),
          "rgba(60,60,67,0.46)",
          "rgba(235,235,245,0.42)"
        ),
    blue: pick("systemBlue", "#007AFF", "#0A84FF"),
    cyan: pick("systemCyan", "#0088CC", "#64D2FF"),
    green: pick("systemGreen", "#248A3D", "#30D158"),
    orange: pick("systemOrange", "#C96A00", "#FF9F0A"),
    orangeSoft: pick(
      dynamic("rgba(255,149,0,0.14)", "rgba(255,159,10,0.20)"),
      "rgba(255,149,0,0.14)",
      "rgba(255,159,10,0.20)"
    ),
    red: pick("systemRed", "#D70015", "#FF453A"),
    redSoft: pick(
      dynamic("rgba(255,59,48,0.14)", "rgba(255,69,58,0.20)"),
      "rgba(255,59,48,0.14)",
      "rgba(255,69,58,0.20)"
    ),
  }
}

/* -------------------------------------------------------------------------- */
/*  Derived metrics                                                           */
/* -------------------------------------------------------------------------- */

function clamp01(value: number): number {
  if (!isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

function money(v: string): string {
  const n = parseFloat(v)
  if (isNaN(n)) return `£${v}`
  return `£${n.toFixed(2)}`
}

function updatedClock(data: Bundle): string {
  const at = new Date(data.updatedAt)
  const hh = String(at.getHours()).padStart(2, "0")
  const mm = String(at.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

/** "更新 12:22" for fresh data, "缓存 12:22" when showing the last good fetch. */
function updatedText(data: Bundle, stale?: boolean): string {
  return `${stale ? "缓存" : "更新"} ${updatedClock(data)}`
}

type PlanMetrics = {
  carrier: string
  plan: string
  phone: string
  dataRemain: string
  dataTotal: string
  dataPct: number
  hasEu: boolean
  euRemain: string
  euTotal: string
  euPct: number
  voiceValue: string
  voiceUnitShort: string
  voiceUnitLong: string
  voiceCompact: string
  voicePct: number
  sms: string
  balance: string
  renewText: string
  priceText: string
  expireDate: string
  expireShort: string
  daysText: string
  dailyAvg: string
  updated: string
  clock: string
  isLow: boolean
}

function deriveMetrics(data: Bundle, settings: Settings, stale?: boolean): PlanMetrics {
  const dataPct = data.dataTotalMB > 0 ? clamp01(data.dataRemainMB / data.dataTotalMB) : 0
  const hasEu = data.euTotalMB > 0
  const euPct = hasEu ? clamp01(data.euRemainMB / data.euTotalMB) : 0

  let voiceValue = "—"
  let voiceUnitShort = ""
  let voiceUnitLong = ""
  let voiceCompact = "—"
  let voicePct = 0

  if (data.voiceRemain !== null) {
    if (data.voiceRemain >= 100000) {
      voiceValue = "无限"
      voiceCompact = "无限"
      voicePct = 1
    } else {
      const mins = Math.max(0, Math.round(data.voiceRemain))
      voiceValue = String(mins)
      voiceUnitShort = "分"
      voiceUnitLong = "分钟"
      voiceCompact = `${mins}分`
      // CTExcel bundle API does not expose total UK voice allowance; use 500 min as visual baseline.
      voicePct = mins <= 0 ? 0 : clamp01(mins / 500)
    }
  }

  let dailyAvg = "—"
  if (data.dataRemainMB <= 0) {
    dailyAvg = "0 MB"
  } else if (data.daysLeft !== null && data.daysLeft > 0) {
    const perDayMB = data.dataRemainMB / Math.max(1, data.daysLeft)
    dailyAvg = perDayMB >= 1024 ? `${fmtGB(perDayMB)} GB` : `${Math.round(perDayMB)} MB`
  }

  const priceText = data.price
    ? data.validity
      ? `£${data.price}/${data.validity}天`
      : `£${data.price}`
    : ""

  const isLow =
    (data.dataTotalMB > 0 && dataPct < 0.15) ||
    (data.daysLeft !== null && data.daysLeft <= 3)

  return {
    carrier: "CTExcel",
    plan: data.bundleName || "套餐",
    phone: formatPhone(data.phone, settings.maskPhone),
    dataRemain: fmtGB(data.dataRemainMB),
    dataTotal: fmtGB(data.dataTotalMB),
    dataPct,
    hasEu,
    euRemain: hasEu ? fmtGB(data.euRemainMB) : "—",
    euTotal: hasEu ? fmtGB(data.euTotalMB) : "—",
    euPct,
    voiceValue,
    voiceUnitShort,
    voiceUnitLong,
    voiceCompact,
    voicePct,
    sms: data.smsText || "—",
    balance: money(data.balance),
    renewText: data.autoRenew ? "自动续费" : "预付费",
    priceText,
    expireDate: data.expireDate || "—",
    expireShort: data.expireDate && data.expireDate.length >= 10 ? data.expireDate.slice(5) : data.expireDate || "—",
    daysText: daysLeftText(data.daysLeft),
    dailyAvg,
    updated: updatedText(data, stale),
    clock: updatedClock(data),
    isLow,
  }
}

/* -------------------------------------------------------------------------- */
/*  Vector graphics & fluid building blocks                                   */
/* -------------------------------------------------------------------------- */

function semiGaugeSvg(pct: number, color: string): string {
  const w = 64
  const stroke = 10
  const r = (w - stroke) / 2
  const cx = w / 2 + 1
  const cy = w / 2 + 1
  const vbW = w + 2
  const vbH = w / 2 + stroke / 2 + 2
  const p = clamp01(pct)
  const pt = (a: number): [string, string] => [
    (cx - r * Math.cos(a)).toFixed(2),
    (cy - r * Math.sin(a)).toFixed(2),
  ]
  const [x0, y0] = pt(0)
  const [x1, y1] = pt(Math.PI)
  const [xp, yp] = pt(Math.PI * p)
  const active =
    p > 0.005
      ? `<path d="M ${x0} ${y0} A ${r} ${r} 0 0 1 ${xp} ${yp}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"/>`
      : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbW} ${vbH}"><path d="M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="${color}" stroke-opacity="0.22" stroke-width="${stroke}" stroke-linecap="round"/>${active}</svg>`
}

function ringsSvg(values: { pct: number; color: string }[], size: number, stroke: number, gap: number): string {
  const c = size / 2
  const parts: string[] = []
  values.forEach((v, idx) => {
    const r = c - stroke / 2 - 0.5 - idx * (stroke + gap)
    if (r <= stroke / 2) return
    const p = clamp01(v.pct)
    parts.push(
      `<circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${v.color}" stroke-opacity="0.22" stroke-width="${stroke}"/>`
    )
    if (p >= 0.999) {
      parts.push(
        `<circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${v.color}" stroke-width="${stroke}"/>`
      )
    } else if (p > 0.005) {
      const a = p * 2 * Math.PI
      const x = (c + r * Math.sin(a)).toFixed(2)
      const y = (c - r * Math.cos(a)).toFixed(2)
      const large = p > 0.5 ? 1 : 0
      parts.push(
        `<path d="M ${c} ${(c - r).toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} 1 ${x} ${y}" fill="none" stroke="${v.color}" stroke-width="${stroke}" stroke-linecap="round"/>`
      )
    }
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">${parts.join("")}</svg>`
}

function SemiGauge({
  pct,
  color,
  hexColor,
  width,
  fontSize = 9,
}: {
  pct: number
  color: PaletteColor
  hexColor: string
  width: number
  fontSize?: number
}) {
  const gaugeH = Math.round((width * 39) / 66)
  const labelTop = width >= 54 ? 22 : 16
  const boxH = gaugeH + Math.round(fontSize * 0.65)
  return (
    <ZStack alignment="top" frame={{ width, height: boxH }}>
      <SVG code={semiGaugeSvg(pct, hexColor)} resizable={true} frame={{ width, height: gaugeH }} />
      <VStack alignment="center" spacing={0} padding={{ top: labelTop }}>
        <Text font={fontSize} fontWeight="bold" monospacedDigit foregroundStyle={color} lineLimit={1}>
          {`${Math.round(clamp01(pct) * 100)}%`}
        </Text>
      </VStack>
    </ZStack>
  )
}

function Rings({
  values,
  size,
  stroke,
  gap,
}: {
  values: { pct: number; color: string }[]
  size: number
  stroke: number
  gap: number
}) {
  return <SVG code={ringsSvg(values, size, stroke, gap)} resizable={true} frame={{ width: size, height: size }} />
}

function Dot({ color, size = 6 }: { color: PaletteColor; size?: number }) {
  return <Capsule fill={color} frame={{ width: size, height: size }} />
}

function FluidBar({
  value,
  height = 5,
  tint,
  track,
}: {
  value: number
  height?: number
  tint: PaletteColor
  track: PaletteColor
}) {
  const clamped = clamp01(value)
  const r = height / 2
  return (
    <ZStack alignment="leading" frame={{ maxWidth: "infinity", height }}>
      <RoundedRectangle fill={track} cornerRadius={r} frame={{ maxWidth: "infinity", height }} />
      <GeometryReader>
        {(geo: any) => {
          const w = Number(geo?.size?.width)
          const totalW = Number.isFinite(w) && w > 0 ? w : 120
          return clamped > 0.005 ? (
            <RoundedRectangle
              fill={tint as ShapeStyle}
              cornerRadius={r}
              frame={{
                width: Math.max(height, Math.round(totalW * clamped)),
                height,
              }}
            />
          ) : (
            <VStack />
          )
        }}
      </GeometryReader>
    </ZStack>
  )
}

function Hairline({ color }: { color: PaletteColor }) {
  return <Rectangle fill={color} frame={{ maxWidth: "infinity", height: 0.6 }} />
}

function DaysPill({
  text,
  color,
  bg,
  fontSize = 9.5,
}: {
  text: string
  color: PaletteColor
  bg: PaletteColor
  fontSize?: number
}) {
  return (
    <Text
      font={fontSize}
      fontWeight="semibold"
      monospacedDigit
      foregroundStyle={color}
      lineLimit={1}
      padding={{ top: 2, leading: 7, bottom: 2, trailing: 7 }}
      background={bg}
      clipShape="capsule"
    >
      {text}
    </Text>
  )
}

/* -------------------------------------------------------------------------- */
/*  Style 1: 仪表盘 (dashboard)                                                */
/* -------------------------------------------------------------------------- */

function DashboardSmall({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const dataHex = m.isLow ? SVG_RED : SVG_BLUE
  const statusColor = m.isLow ? p.red : p.orange
  const statusBg = m.isLow ? p.redSoft : p.orangeSoft

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 10, leading: 11, bottom: 10, trailing: 11 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10} foregroundStyle={p.blue} />
        <Text font={11} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={2} />
        <DaysPill text={m.daysText} color={statusColor} bg={statusBg} fontSize={9} />
      </HStack>

      <Spacer minLength={2} />

      <Text
        font={11}
        fontWeight="semibold"
        fontDesign="monospaced"
        monospacedDigit
        foregroundStyle={p.sub}
        lineLimit={1}
        minScaleFactor={0.65}
      >
        {m.phone}
      </Text>

      <Spacer minLength={3} />

      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <VStack alignment="leading" spacing={1}>
          <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
            中英流量
          </Text>
          <HStack alignment="bottom" spacing={2}>
            <Text
              font={23}
              fontWeight="bold"
              monospacedDigit
              foregroundStyle={p.text}
              lineLimit={1}
              minScaleFactor={0.6}
            >
              {m.dataRemain}
            </Text>
            <Text font={10} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 2 }}>
              GB
            </Text>
          </HStack>
        </VStack>
        <Spacer minLength={2} />
        <SemiGauge pct={m.dataPct} color={dataColor} hexColor={dataHex} width={42} fontSize={8.5} />
      </HStack>

      <Spacer minLength={3} />

      <HStack
        alignment="center"
        spacing={4}
        padding={{ top: 5, leading: 8, bottom: 5, trailing: 8 }}
        frame={{ maxWidth: "infinity" }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 9, style: "continuous" }}
      >
        <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
          {m.balance}
        </Text>
        <Spacer minLength={2} />
        <Text font={9} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {m.hasEu ? `欧${m.euRemain}G · ${m.voiceCompact}` : m.voiceCompact}
        </Text>
      </HStack>
    </VStack>
  )
}

function DashboardMedium({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const dataHex = m.isLow ? SVG_RED : SVG_BLUE
  const euColor = m.isLow ? p.red : p.cyan
  const euHex = m.isLow ? SVG_RED : SVG_CYAN
  const voiceColor = m.isLow ? p.red : p.green
  const voiceHex = m.isLow ? SVG_RED : SVG_GREEN
  const statusColor = m.isLow ? p.red : p.orange

  const gaugeTile = (
    icon: string,
    col: PaletteColor,
    hex: string,
    title: string,
    pct: number,
    val: string,
    unit: string
  ) => (
    <VStack
      alignment="center"
      spacing={2}
      padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={p.card}
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
    >
      <HStack alignment="center" spacing={3}>
        <Image systemName={icon} font={8.5} foregroundStyle={col} />
        <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
          {title}
        </Text>
      </HStack>
      <Spacer minLength={1} />
      <SemiGauge pct={pct} color={col} hexColor={hex} width={42} fontSize={8.5} />
      <Spacer minLength={1} />
      <HStack alignment="bottom" spacing={1}>
        <Text
          font={14}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.6}
        >
          {val}
        </Text>
        {unit ? (
          <Text font={8.5} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 1 }} lineLimit={1}>
            {unit}
          </Text>
        ) : null}
      </HStack>
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 11, leading: 12, bottom: 10, trailing: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.blue} />
        <Text font={11.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text
          font={9}
          fontWeight="medium"
          foregroundStyle={p.sub}
          lineLimit={1}
          minScaleFactor={0.7}
          padding={{ top: 1.5, leading: 6, bottom: 1.5, trailing: 6 }}
          background={p.pill}
          clipShape="capsule"
        >
          {m.plan}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={11}
          fontWeight="semibold"
          fontDesign="monospaced"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.65}
        >
          {m.phone}
        </Text>
      </HStack>

      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack
          alignment="center"
          spacing={2}
          padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
        >
          <HStack alignment="center" spacing={3}>
            <Image systemName="sterlingsign.circle.fill" font={9} foregroundStyle={statusColor} />
            <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
              余额
            </Text>
          </HStack>
          <Spacer minLength={2} />
          <Text font={17} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Spacer minLength={2} />
          <Text font={9} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1} minScaleFactor={0.7}>
            {m.daysText}
          </Text>
        </VStack>
        {gaugeTile("wifi", dataColor, dataHex, "中英流量", m.dataPct, m.dataRemain, "GB")}
        {gaugeTile("globe", euColor, euHex, "欧盟漫游", m.euPct, m.euRemain, m.hasEu ? "GB" : "")}
        {gaugeTile("phone.fill", voiceColor, voiceHex, "英国语音", m.voicePct, m.voiceValue, m.voiceUnitShort)}
      </HStack>

      <HStack
        alignment="center"
        spacing={5}
        padding={{ top: 4, leading: 9, bottom: 4, trailing: 9 }}
        frame={{ maxWidth: "infinity" }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
      >
        <Image systemName="sparkles" font={8.5} foregroundStyle={statusColor} />
        <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.75}>
          {`日均 ${m.dailyAvg}`}
        </Text>
        <Text font={9.5} foregroundStyle={p.faint}>
          ·
        </Text>
        <Text font={9.5} foregroundStyle={p.sub} lineLimit={1}>
          {`短信 ${m.sms}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
          {`到期 ${m.expireShort}`}
        </Text>
        <Text font={9} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.clock}
        </Text>
      </HStack>
    </VStack>
  )
}

function DashboardLarge({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const dataHex = m.isLow ? SVG_RED : SVG_BLUE
  const euColor = m.isLow ? p.red : p.cyan
  const euHex = m.isLow ? SVG_RED : SVG_CYAN
  const voiceColor = m.isLow ? p.red : p.green
  const voiceHex = m.isLow ? SVG_RED : SVG_GREEN
  const statusColor = m.isLow ? p.red : p.orange

  const bigCard = (
    icon: string,
    col: PaletteColor,
    hex: string,
    title: string,
    pct: number,
    val: string,
    unit: string,
    sub: string
  ) => (
    <VStack
      alignment="center"
      spacing={3}
      padding={{ top: 10, leading: 6, bottom: 10, trailing: 6 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={p.card}
      clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
    >
      <HStack alignment="center" spacing={4}>
        <Image systemName={icon} font={10} foregroundStyle={col} />
        <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
          {title}
        </Text>
      </HStack>
      <Spacer minLength={2} />
      <SemiGauge pct={pct} color={col} hexColor={hex} width={58} fontSize={10} />
      <Spacer minLength={2} />
      <HStack alignment="bottom" spacing={2}>
        <Text
          font={18}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.6}
        >
          {val}
        </Text>
        {unit ? (
          <Text font={10} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 1.5 }} lineLimit={1}>
            {unit}
          </Text>
        ) : null}
      </HStack>
      <Text font={9} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
        {sub}
      </Text>
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={9}
      padding={14}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={11.5} foregroundStyle={p.blue} />
        <Text font={12.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text
          font={10}
          fontWeight="medium"
          foregroundStyle={p.sub}
          lineLimit={1}
          padding={{ top: 2, leading: 7, bottom: 2, trailing: 7 }}
          background={p.pill}
          clipShape="capsule"
        >
          {m.plan}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
        <VStack
          alignment="leading"
          spacing={3}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          frame={{ maxWidth: "infinity" }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        >
          <HStack alignment="center" spacing={4}>
            <Image systemName="sterlingsign.circle.fill" font={10} foregroundStyle={statusColor} />
            <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
              {`账户余额 · ${m.renewText}`}
            </Text>
          </HStack>
          <Text font={23} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
            {m.priceText || `短信 ${m.sms}`}
          </Text>
        </VStack>

        <VStack
          alignment="leading"
          spacing={3}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          frame={{ maxWidth: "infinity" }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        >
          <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
            当前号码
          </Text>
          <Text
            font={13}
            fontWeight="bold"
            fontDesign="monospaced"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.6}
          >
            {m.phone}
          </Text>
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1} minScaleFactor={0.7}>
            {`${m.daysText} · ${m.expireDate}`}
          </Text>
        </VStack>
      </HStack>

      <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {bigCard("wifi", dataColor, dataHex, "中英流量", m.dataPct, m.dataRemain, "GB", `共 ${m.dataTotal} GB`)}
        {bigCard(
          "globe",
          euColor,
          euHex,
          "欧盟漫游",
          m.euPct,
          m.euRemain,
          m.hasEu ? "GB" : "",
          m.hasEu ? `共 ${m.euTotal} GB` : "不含欧盟"
        )}
        {bigCard("phone.fill", voiceColor, voiceHex, "英国语音", m.voicePct, m.voiceValue, m.voiceUnitShort, "英国本地")}
      </HStack>

      <VStack
        alignment="leading"
        spacing={6}
        padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
        frame={{ maxWidth: "infinity" }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
      >
        <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
          <Text font={10} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
            中英流量使用进度
          </Text>
          <Spacer minLength={4} />
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={dataColor} lineLimit={1}>
            {`${m.dataRemain} / ${m.dataTotal} GB (${Math.round(m.dataPct * 100)}%)`}
          </Text>
        </HStack>
        <FluidBar value={m.dataPct} height={6} tint={dataColor} track={p.track} />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
          <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`日均可用 ${m.dailyAvg} · 短信 ${m.sms}`}
          </Text>
          <Spacer minLength={4} />
          <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
            {`到期 ${m.expireDate}`}
          </Text>
        </HStack>
      </VStack>
    </VStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Style 2: iOS 健身圆环·清单 (rings)                                         */
/* -------------------------------------------------------------------------- */

function ringSeries(m: PlanMetrics): { pct: number; color: string }[] {
  return [
    { pct: m.dataPct, color: m.isLow ? SVG_RED : SVG_BLUE },
    { pct: m.euPct, color: m.isLow ? SVG_RED : SVG_CYAN },
    { pct: m.voicePct, color: m.isLow ? SVG_RED : SVG_GREEN },
  ]
}

function RingsSmall({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const euColor = m.isLow ? p.red : p.cyan
  const voiceColor = m.isLow ? p.red : p.green
  const statusColor = m.isLow ? p.red : p.orange

  const miniRow = (icon: string, col: PaletteColor, label: string, val: string, pct: number) => (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="center" spacing={3} frame={{ maxWidth: "infinity" }}>
        <Image systemName={icon} font={8.5} foregroundStyle={col} />
        <Text font={9} foregroundStyle={p.sub} lineLimit={1}>
          {label}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1}>
          {val}
        </Text>
        <Text font={8.5} fontWeight="semibold" monospacedDigit foregroundStyle={col} lineLimit={1}>
          {`${Math.round(clamp01(pct) * 100)}%`}
        </Text>
      </HStack>
      <FluidBar value={pct} height={3} tint={col} track={p.track} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 10, leading: 11, bottom: 10, trailing: 11 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={9.5} foregroundStyle={p.blue} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
          {m.daysText}
        </Text>
      </HStack>

      <Spacer minLength={2} />

      <Text
        font={10.5}
        fontWeight="semibold"
        fontDesign="monospaced"
        monospacedDigit
        foregroundStyle={p.sub}
        lineLimit={1}
        minScaleFactor={0.65}
      >
        {m.phone}
      </Text>

      <Spacer minLength={3} />

      <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
        <Rings values={ringSeries(m)} size={36} stroke={4.4} gap={1.4} />
        <VStack alignment="leading" spacing={1}>
          <Text font={8.5} foregroundStyle={p.sub} lineLimit={1}>
            余额
          </Text>
          <Text font={16} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={3} />

      <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity" }}>
        {miniRow("wifi", dataColor, "流量", `${m.dataRemain}G`, m.dataPct)}
        {miniRow("globe", euColor, "欧盟", m.hasEu ? `${m.euRemain}G` : "—", m.euPct)}
        {miniRow("phone.fill", voiceColor, "语音", m.voiceCompact, m.voicePct)}
      </VStack>
    </VStack>
  )
}

function RingsMedium({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const euColor = m.isLow ? p.red : p.cyan
  const voiceColor = m.isLow ? p.red : p.green
  const statusColor = m.isLow ? p.red : p.orange

  const row = (icon: string, col: PaletteColor, label: string, val: string, unit: string, pct: number) => (
    <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
      <Image systemName={icon} font={10} foregroundStyle={col} frame={{ width: 13 }} />
      <Text font={10.5} foregroundStyle={p.sub} lineLimit={1}>
        {label}
      </Text>
      <Spacer minLength={4} />
      <Text
        font={12.5}
        fontWeight="bold"
        monospacedDigit
        foregroundStyle={p.text}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {val}
      </Text>
      <Text font={9.5} foregroundStyle={p.sub} frame={{ width: 18, alignment: "leading" }} lineLimit={1}>
        {unit}
      </Text>
      <Text
        font={10}
        fontWeight="semibold"
        monospacedDigit
        foregroundStyle={col}
        frame={{ width: 30, alignment: "trailing" }}
        lineLimit={1}
      >
        {`${Math.round(clamp01(pct) * 100)}%`}
      </Text>
    </HStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={7}
      padding={{ top: 11, leading: 13, bottom: 11, trailing: 13 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.blue} />
        <Text font={11.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text font={10} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={11}
          fontWeight="semibold"
          fontDesign="monospaced"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.65}
        >
          {m.phone}
        </Text>
      </HStack>

      <HStack alignment="center" spacing={11} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack alignment="center" spacing={5} frame={{ width: 84 }}>
          <Rings values={ringSeries(m)} size={62} stroke={6.8} gap={2.2} />
          <VStack alignment="center" spacing={1}>
            <Text font={16} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
              {m.balance}
            </Text>
            <Text font={8.5} foregroundStyle={p.sub} lineLimit={1}>
              {m.renewText}
            </Text>
          </VStack>
        </VStack>

        <VStack
          alignment="leading"
          spacing={0}
          padding={{ top: 8, leading: 11, bottom: 8, trailing: 11 }}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        >
          {row("wifi", dataColor, "中英流量", m.dataRemain, "GB", m.dataPct)}
          <Spacer minLength={3} />
          {row("globe", euColor, "欧盟漫游", m.euRemain, m.hasEu ? "GB" : "", m.euPct)}
          <Spacer minLength={3} />
          {row("phone.fill", voiceColor, "英国语音", m.voiceValue, m.voiceUnitShort, m.voicePct)}
          <Spacer minLength={4} />
          <Hairline color={p.hairline} />
          <Spacer minLength={4} />
          <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
            <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
              {`日均 ${m.dailyAvg} · ${m.clock}`}
            </Text>
            <Spacer minLength={4} />
            <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
              {m.daysText}
            </Text>
          </HStack>
        </VStack>
      </HStack>
    </VStack>
  )
}

function RingsLarge({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const euColor = m.isLow ? p.red : p.cyan
  const voiceColor = m.isLow ? p.red : p.green
  const statusColor = m.isLow ? p.red : p.orange

  const meterCard = (
    icon: string,
    col: PaletteColor,
    title: string,
    val: string,
    unit: string,
    pct: number,
    sub: string
  ) => (
    <VStack
      alignment="leading"
      spacing={5}
      padding={{ top: 9, leading: 12, bottom: 9, trailing: 12 }}
      frame={{ maxWidth: "infinity" }}
      background={p.card}
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Image systemName={icon} font={11} foregroundStyle={col} frame={{ width: 15 }} />
        <Text font={11} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
          {title}
        </Text>
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {sub}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={16}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.65}
        >
          {val}
        </Text>
        {unit ? (
          <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
            {unit}
          </Text>
        ) : null}
        <Text
          font={11}
          fontWeight="semibold"
          monospacedDigit
          foregroundStyle={col}
          frame={{ width: 34, alignment: "trailing" }}
          lineLimit={1}
        >
          {`${Math.round(clamp01(pct) * 100)}%`}
        </Text>
      </HStack>
      <FluidBar value={pct} height={5} tint={col} track={p.track} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 14, leading: 14, bottom: 13, trailing: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={11.5} foregroundStyle={p.blue} />
        <Text font={12.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text font={10.5} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={14} frame={{ maxWidth: "infinity" }}>
        <Rings values={ringSeries(m)} size={78} stroke={8} gap={2.8} />
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity" }}>
          <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
            {`账户余额 · ${m.renewText}`}
          </Text>
          <Text font={26} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Text
            font={11.5}
            fontWeight="semibold"
            fontDesign="monospaced"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.7}
          >
            {m.phone}
          </Text>
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={statusColor} lineLimit={1} minScaleFactor={0.7}>
            {`${m.daysText} · 日均可用 ${m.dailyAvg}`}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={6} />

      <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
        {meterCard("wifi", dataColor, "中英流量", m.dataRemain, "GB", m.dataPct, `共 ${m.dataTotal} GB`)}
        {meterCard(
          "globe",
          euColor,
          "欧盟漫游",
          m.euRemain,
          m.hasEu ? "GB" : "",
          m.euPct,
          m.hasEu ? `共 ${m.euTotal} GB` : "不含欧盟"
        )}
        {meterCard("phone.fill", voiceColor, "英国语音", m.voiceValue, m.voiceUnitLong, m.voicePct, `短信 ${m.sms}`)}
      </VStack>

      <Spacer minLength={6} />

      <HStack
        alignment="center"
        spacing={6}
        padding={{ top: 7, leading: 12, bottom: 7, trailing: 12 }}
        frame={{ maxWidth: "infinity" }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
      >
        <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`到期 ${m.expireDate}`}
        </Text>
        <Spacer minLength={4} />
        {m.priceText ? (
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={p.text} lineLimit={1}>
            {m.priceText}
          </Text>
        ) : null}
      </HStack>
    </VStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Style 4: 极简通透·无框排版 (minimal)                                       */
/* -------------------------------------------------------------------------- */

function MinimalSmall({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const statusColor = m.isLow ? p.red : p.orange
  const rightMeta = m.hasEu ? `${m.voiceCompact} · 欧${m.euRemain}G` : `${m.voiceCompact} · 短信${m.sms}`

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={13}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <Dot color={statusColor} size={6} />
        <Text font={10} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="bold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
          {m.daysText}
        </Text>
      </HStack>

      <Spacer minLength={2} />

      <Text
        font={11}
        fontWeight="semibold"
        fontDesign="monospaced"
        monospacedDigit
        foregroundStyle={p.sub}
        lineLimit={1}
        minScaleFactor={0.65}
      >
        {m.phone}
      </Text>

      <Spacer minLength={4} />

      <VStack alignment="leading" spacing={2}>
        <HStack alignment="bottom" spacing={2}>
          <Text
            font={28}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.6}
          >
            {m.dataRemain}
          </Text>
          <Text font={11.5} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 3 }}>
            GB
          </Text>
        </HStack>
        <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`剩余流量 · 共 ${m.dataTotal} GB`}
        </Text>
      </VStack>

      <Spacer minLength={5} />

      <FluidBar value={m.dataPct} height={4.5} tint={dataColor} track={p.track} />

      <Spacer minLength={5} />

      <Hairline color={p.hairline} />

      <Spacer minLength={5} />

      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={statusColor} lineLimit={1}>
          {m.balance}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {rightMeta}
        </Text>
      </HStack>
    </VStack>
  )
}

function MinimalMedium({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const statusColor = m.isLow ? p.red : p.orange
  const pillBg = m.isLow ? p.redSoft : p.orangeSoft

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 13, leading: 16, bottom: 13, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
        <Dot color={statusColor} size={6} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Text font={10.5} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.7}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <DaysPill text={m.daysText} color={statusColor} bg={pillBg} fontSize={9.5} />
      </HStack>

      <Spacer minLength={2} />

      <Text
        font={12}
        fontWeight="semibold"
        fontDesign="monospaced"
        monospacedDigit
        foregroundStyle={p.sub}
        lineLimit={1}
        minScaleFactor={0.65}
      >
        {m.phone}
      </Text>

      <Spacer minLength={4} />

      <HStack alignment="bottom" spacing={8} frame={{ maxWidth: "infinity" }}>
        <HStack alignment="bottom" spacing={3}>
          <Text
            font={32}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.6}
          >
            {m.dataRemain}
          </Text>
          <Text font={12} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 4 }}>
            GB
          </Text>
          <Text font={10.5} monospacedDigit foregroundStyle={p.faint} padding={{ bottom: 4 }} lineLimit={1}>
            {`/ ${m.dataTotal} GB`}
          </Text>
        </HStack>
        <Spacer minLength={4} />
        <VStack alignment="trailing" spacing={1}>
          <Text font={19} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
            {m.balance}
          </Text>
          <Text font={9} foregroundStyle={p.sub} lineLimit={1}>
            {`账户余额 · ${m.renewText}`}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={5} />

      <FluidBar value={m.dataPct} height={4.5} tint={dataColor} track={p.track} />

      <Spacer minLength={5} />

      <Hairline color={p.hairline} />

      <Spacer minLength={5} />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
        <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`欧盟 ${m.hasEu ? `${m.euRemain} GB` : "—"}`}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`语音 ${m.voiceCompact}`}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} foregroundStyle={p.sub} lineLimit={1}>
          {`短信 ${m.sms}`}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {`日均 ${m.dailyAvg} · ${m.clock}`}
        </Text>
      </HStack>
    </VStack>
  )
}

function MinimalLarge({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const dataColor = m.isLow ? p.red : p.blue
  const euColor = m.isLow ? p.red : p.cyan
  const voiceColor = m.isLow ? p.red : p.green
  const statusColor = m.isLow ? p.red : p.orange
  const pillBg = m.isLow ? p.redSoft : p.orangeSoft

  const metric = (label: string, val: string, sub: string, labelColor: PaletteColor) => (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font={10} fontWeight="medium" foregroundStyle={labelColor} lineLimit={1}>
        {label}
      </Text>
      <Text font={21} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
        {val}
      </Text>
      <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
        {sub}
      </Text>
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 16, leading: 18, bottom: 15, trailing: 18 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <VStack alignment="leading" spacing={7} frame={{ maxWidth: "infinity" }}>
        <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
          <Dot color={statusColor} size={7} />
          <Text font={11} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
            CTEXCEL
          </Text>
          <Text font={11} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.75}>
            {`· ${m.plan}`}
          </Text>
          <Spacer minLength={4} />
          <DaysPill text={m.daysText} color={statusColor} bg={pillBg} fontSize={10} />
        </HStack>
        <Text
          font={16}
          fontWeight="bold"
          fontDesign="monospaced"
          monospacedDigit
          foregroundStyle={p.text}
          lineLimit={1}
          minScaleFactor={0.65}
        >
          {m.phone}
        </Text>
      </VStack>

      <Spacer />

      <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
        <HStack alignment="bottom" spacing={4}>
          <Text
            font={46}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.55}
          >
            {m.dataRemain}
          </Text>
          <Text font={16} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 6 }}>
            GB
          </Text>
          <Text font={12} monospacedDigit foregroundStyle={p.faint} padding={{ bottom: 6 }} lineLimit={1}>
            {`/ ${m.dataTotal} GB`}
          </Text>
        </HStack>
        <FluidBar value={m.dataPct} height={5} tint={dataColor} track={p.track} />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
          <Text font={10.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`中英共享流量 · 剩余 ${Math.round(m.dataPct * 100)}%`}
          </Text>
          <Spacer minLength={4} />
          <Text font={10.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`日均可用 ${m.dailyAvg}`}
          </Text>
        </HStack>
      </VStack>

      <Spacer />

      <Hairline color={p.hairline} />

      <Spacer />

      <VStack alignment="leading" spacing={14} frame={{ maxWidth: "infinity" }}>
        <HStack alignment="top" spacing={18} frame={{ maxWidth: "infinity" }}>
          {metric("账户余额", m.balance, m.renewText, statusColor)}
          {metric("欧盟漫游", m.hasEu ? `${m.euRemain} GB` : "—", m.hasEu ? `共 ${m.euTotal} GB` : "不含欧盟", euColor)}
        </HStack>
        <HStack alignment="top" spacing={18} frame={{ maxWidth: "infinity" }}>
          {metric("英国语音", m.voiceUnitLong ? `${m.voiceValue} ${m.voiceUnitLong}` : m.voiceValue, "英国本地", voiceColor)}
          {metric("本地短信", m.sms, "英国本地", dataColor)}
        </HStack>
      </VStack>

      <Spacer />

      <Hairline color={p.hairline} />

      <Spacer minLength={8} />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
        <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`到期 ${m.expireDate} · ${m.updated}`}
        </Text>
        <Spacer minLength={4} />
        {m.priceText ? (
          <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {m.priceText}
          </Text>
        ) : null}
      </HStack>
    </VStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Lock screen                                                               */
/* -------------------------------------------------------------------------- */

function AccessoryRectangularView({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const statusColor = m.isLow ? p.red : p.orange
  return (
    <VStack alignment="leading" spacing={2}>
      <HStack alignment="center" spacing={4}>
        <Dot color={statusColor} size={5} />
        <Text font={10} fontWeight="bold" foregroundStyle={statusColor}>
          {m.carrier}
        </Text>
        <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
          {m.plan}
        </Text>
      </HStack>
      <Text font={12.5} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.7}>
        {`${m.dataRemain} GB · ${m.voiceCompact} · ${m.sms}`}
      </Text>
      <Text font={10.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
        {`${m.balance} · ${m.daysText}`}
      </Text>
    </VStack>
  )
}

function AccessoryCircularView({ data, m }: { data: Bundle; m: PlanMetrics }) {
  const tint: Color = m.isLow ? "#FF453A" : "#0A84FF"
  const daysShort =
    data.daysLeft === null
      ? "—"
      : data.daysLeft >= 0
        ? `${data.daysLeft}天`
        : "过期"
  return (
    <Gauge
      value={m.dataPct}
      min={0}
      max={1}
      label={<Text font={1}> </Text>}
      currentValueLabel={
        <VStack spacing={0}>
          <Text font={11} fontWeight="bold" monospacedDigit>
            {`${Math.round(m.dataPct * 100)}%`}
          </Text>
          <Text font={8} monospacedDigit>
            {daysShort}
          </Text>
        </VStack>
      }
      gaugeStyle="accessoryCircularCapacity"
      tint={tint}
    />
  )
}

/* -------------------------------------------------------------------------- */
/*  Shared prop bag & entry                                                   */
/* -------------------------------------------------------------------------- */

export type ViewProps = {
  data: Bundle
  settings: Settings
  size?: { width: number; height: number }
  family?: string
  /** Showing cached data because the latest background fetch/login failed. */
  stale?: boolean
  /** Optional style override (e.g. from Widget.parameter or previews). */
  styleOverride?: WidgetStyle
}

export function BundleView({ data, settings, family, stale, styleOverride }: ViewProps) {
  const p = buildPalette(settings.widgetAppearance)
  const m = deriveMetrics(data, settings, stale)

  if (family === "accessoryRectangular") return <AccessoryRectangularView m={m} p={p} />
  if (family === "accessoryCircular") return <AccessoryCircularView data={data} m={m} />

  const style: WidgetStyle = resolveWidgetStyle(styleOverride, settings.widgetStyle)

  if (style === "rings") {
    if (family === "systemLarge") return <RingsLarge m={m} p={p} />
    if (family === "systemMedium") return <RingsMedium m={m} p={p} />
    return <RingsSmall m={m} p={p} />
  }

  if (style === "minimal") {
    if (family === "systemLarge") return <MinimalLarge m={m} p={p} />
    if (family === "systemMedium") return <MinimalMedium m={m} p={p} />
    return <MinimalSmall m={m} p={p} />
  }

  if (family === "systemLarge") return <DashboardLarge m={m} p={p} />
  if (family === "systemMedium") return <DashboardMedium m={m} p={p} />
  return <DashboardSmall m={m} p={p} />
}

export function MessageView({
  title,
  hint,
  appearance = "auto",
}: {
  title: string
  hint?: string
  size?: { width: number; height: number }
  appearance?: WidgetAppearance
}) {
  const p = buildPalette(appearance)
  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 14, leading: 16, bottom: 14, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.blue} />
        <Text font={11} fontWeight="bold" foregroundStyle={p.text}>
          CTExcel
        </Text>
      </HStack>
      <Spacer minLength={6} />
      <Text font={13} fontWeight="semibold" foregroundStyle={p.text} lineLimit={2}>
        {title}
      </Text>
      {hint ? (
        <Text font={10} foregroundStyle={p.sub} lineLimit={4} minScaleFactor={0.8}>
          {hint}
        </Text>
      ) : null}
      <Spacer />
    </VStack>
  )
}
