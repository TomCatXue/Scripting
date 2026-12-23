import {
  VStack,
  HStack,
  ZStack,
  Text,
  Spacer,
  Capsule,
  Rectangle,
  RoundedRectangle,
  Gauge,
  Image,
  SVG,
  Widget,
} from "scripting"
import type { Color, DynamicShapeStyle, LinearGradient, ShapeStyle } from "scripting"
import type { Bundle, Settings, WidgetAppearance, WidgetStyle } from "./shared"
import { daysLeftText, fmtGB, formatPhone, resolveWidgetStyle } from "./shared"

/* -------------------------------------------------------------------------- */
/*  Palette & material system (aligned with ctexcel.html design gallery)      */
/* -------------------------------------------------------------------------- */

const dynamic = (light: Color, dark: Color): DynamicShapeStyle => ({ light, dark })

/**
 * Transparent / blur background widget: the system draws the wallpaper behind
 * the widget and skips the root `widgetBackground` gradient, so glass cards
 * and adaptive text keep contrast over light or dark wallpapers.
 */
export const TRANSPARENT = Boolean(
  (Widget as any).isTransparentMode ||
    (Widget as any).isTransparentBackground ||
    (Widget as any).isBlurMode
)

type PaletteColor = ShapeStyle | DynamicShapeStyle

const C_FLOW: Color = "#0A84FF"
const C_EU_LIGHT: Color = "#0088CC"
const C_EU_DARK: Color = "#64D2FF"
const C_VOICE_LIGHT: Color = "#1F9D45"
const C_VOICE_DARK: Color = "#30D158"
const C_WARN: Color = "#FF453A"
const C_WARN_END: Color = "#FF9F0A"

/** Darker variants of the selectable accents, readable on light glass/cards. */
const ACCENT_ON_LIGHT: Record<string, Color> = {
  "#FF9F0A": "#C86D00",
  "#0A84FF": "#0060CC",
  "#30D158": "#1E8A3B",
  "#FF375F": "#D70040",
  "#BF5AF2": "#8944AB",
  "#64D2FF": "#0077A8",
}

function systemIsDark(): boolean {
  try {
    return (globalThis as any).Device?.colorScheme === "dark"
  } catch {
    return false
  }
}

function isDarkMode(appearance: WidgetAppearance = "auto"): boolean {
  if (appearance === "dark") return true
  if (appearance === "light") return false
  return systemIsDark()
}

function hexToRgba(hex: string, alpha: number): Color {
  const m = /^#?([\da-f]{6})$/i.exec(String(hex).trim())
  if (!m) return hex as Color
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})` as Color
}

type ThemePalette = {
  isDark: boolean
  text: PaletteColor
  sub: PaletteColor
  faint: PaletteColor
  card: PaletteColor
  cardBorder: PaletteColor
  track: PaletteColor
  hairline: PaletteColor
  pillBg: PaletteColor
  eu: PaletteColor
  euHex: Color
  voice: PaletteColor
  voiceHex: Color
  flow: PaletteColor
  warn: PaletteColor
  accent: PaletteColor
  accentHex: Color
  bg: LinearGradient
}

function buildPalette(settings: Pick<Settings, "accentColor" | "widgetAppearance">): ThemePalette {
  const appearance = settings.widgetAppearance ?? "auto"
  const auto = appearance === "auto"
  const isDark = isDarkMode(appearance)

  const pick = (light: Color, dark: Color): PaletteColor =>
    auto ? dynamic(light, dark) : isDark ? dark : light

  const accentDark = settings.accentColor
  const accentLight = ACCENT_ON_LIGHT[String(accentDark).toUpperCase()] ?? accentDark

  const cardLight: Color = TRANSPARENT ? "rgba(255,255,255,0.56)" : "rgba(255,255,255,0.72)"
  const cardDark: Color = TRANSPARENT ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.09)"
  const borderLight: Color = TRANSPARENT ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.88)"
  const borderDark: Color = TRANSPARENT ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.11)"
  const subLight: Color = TRANSPARENT ? "rgba(28,28,34,0.62)" : "rgba(60,60,67,0.65)"
  const subDark: Color = TRANSPARENT ? "rgba(235,235,245,0.66)" : "rgba(235,235,245,0.65)"
  const faintLight: Color = TRANSPARENT ? "rgba(28,28,34,0.44)" : "rgba(60,60,67,0.45)"
  const faintDark: Color = "rgba(235,235,245,0.44)"
  const trackLight: Color = TRANSPARENT ? "rgba(60,60,67,0.14)" : "rgba(60,60,67,0.12)"
  const trackDark: Color = "rgba(255,255,255,0.16)"
  const hairLight: Color = TRANSPARENT ? "rgba(60,60,67,0.14)" : "rgba(60,60,67,0.12)"
  const hairDark: Color = TRANSPARENT ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.13)"
  const pillLight: Color = TRANSPARENT ? "rgba(255,255,255,0.62)" : "rgba(255,255,255,0.76)"
  const pillDark: Color = TRANSPARENT ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.11)"

  const bg: LinearGradient = isDark
    ? {
        colors: ["#0B1A33", "#120B24", "#03140F"],
        startPoint: { x: 0, y: 0 },
        endPoint: { x: 1, y: 1 },
      }
    : {
        colors: ["#EAF3FF", "#F4F0FF", "#E9FBF3"],
        startPoint: { x: 0, y: 0 },
        endPoint: { x: 1, y: 1 },
      }

  return {
    isDark,
    text: pick("#0B0B0F", "#FFFFFF"),
    sub: pick(subLight, subDark),
    faint: pick(faintLight, faintDark),
    card: pick(cardLight, cardDark),
    cardBorder: pick(borderLight, borderDark),
    track: pick(trackLight, trackDark),
    hairline: pick(hairLight, hairDark),
    pillBg: pick(pillLight, pillDark),
    eu: pick(C_EU_LIGHT, C_EU_DARK),
    euHex: isDark ? C_EU_DARK : C_EU_LIGHT,
    voice: pick(C_VOICE_LIGHT, C_VOICE_DARK),
    voiceHex: isDark ? C_VOICE_DARK : C_VOICE_LIGHT,
    flow: C_FLOW,
    warn: C_WARN,
    accent: pick(accentLight, accentDark),
    accentHex: isDark ? accentDark : accentLight,
    bg,
  }
}

function softAccentBg(
  baseHex: Color,
  appearance: WidgetAppearance = "auto",
  lightAlpha = 0.14,
  darkAlpha = 0.20
): PaletteColor {
  const lightHex = ACCENT_ON_LIGHT[String(baseHex).toUpperCase()] ?? baseHex
  if (appearance === "light") return hexToRgba(String(lightHex), lightAlpha)
  if (appearance === "dark") return hexToRgba(String(baseHex), darkAlpha)
  return dynamic(hexToRgba(String(lightHex), lightAlpha), hexToRgba(String(baseHex), darkAlpha))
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
/*  Vector graphics & building blocks                                         */
/* -------------------------------------------------------------------------- */

function semiGaugeSvg(pct: number, color: string): string {
  const w = 64
  const stroke = 10
  const r = (w - stroke) / 2
  const cx = w / 2
  const cy = w / 2
  const h = w / 2 + stroke / 2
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.5 -0.5 ${w + 1} ${h + 1}"><path d="M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}" fill="none" stroke="${color}" opacity="0.22" stroke-width="${stroke}" stroke-linecap="round"/>${active}</svg>`
}

function ringsSvg(values: { pct: number; color: string }[], size: number, stroke: number, gap: number): string {
  const c = size / 2
  const parts: string[] = []
  values.forEach((v, idx) => {
    const r = c - stroke / 2 - idx * (stroke + gap)
    if (r <= stroke / 2) return
    const p = clamp01(v.pct)
    parts.push(
      `<circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${v.color}" opacity="0.20" stroke-width="${stroke}"/>`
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-0.5 -0.5 ${size + 1} ${size + 1}">${parts.join("")}</svg>`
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
  const gaugeH = Math.round((width * 38) / 65)
  const labelTop = width >= 58 ? 25 : 18
  const boxH = gaugeH + Math.round(fontSize * 0.7)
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

function Bar({
  value,
  width,
  height = 5,
  tint,
  track,
  gradientTo,
}: {
  value: number
  width: number
  height?: number
  tint: PaletteColor
  track: PaletteColor
  gradientTo?: Color
}) {
  const clamped = clamp01(value)
  const filled = clamped <= 0 ? 0 : Math.min(width, Math.max(height, width * clamped))
  const fillStyle: ShapeStyle | DynamicShapeStyle = gradientTo
    ? ({
        colors: [tint as Color, gradientTo],
        startPoint: { x: 0, y: 0.5 },
        endPoint: { x: 1, y: 0.5 },
      } as LinearGradient)
    : tint
  return (
    <ZStack alignment="leading" frame={{ width, height }}>
      <Capsule fill={track} frame={{ width, height }} />
      {filled > 0 ? <Capsule fill={fillStyle as ShapeStyle} frame={{ width: filled, height }} /> : null}
    </ZStack>
  )
}

function GlassCard({
  children,
  palette,
  width,
  height,
  radius = 16,
  padding = 8,
  alignment = "center",
}: {
  children?: any
  palette: ThemePalette
  width: number
  height: number
  radius?: number
  padding?: number | { top: number; leading: number; bottom: number; trailing: number }
  alignment?: "leading" | "center" | "trailing"
}) {
  return (
    <ZStack
      frame={{ width, height }}
      background={palette.card}
      clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
    >
      <RoundedRectangle
        cornerRadius={radius}
        stroke={{ shapeStyle: palette.cardBorder, strokeStyle: { lineWidth: 0.8 } }}
        frame={{ width, height }}
      />
      <VStack alignment={alignment} spacing={0} padding={padding} frame={{ width, height }}>
        {children}
      </VStack>
    </ZStack>
  )
}

function Hairline({ color }: { color: PaletteColor }) {
  return <Rectangle fill={color} frame={{ maxWidth: Infinity, height: 0.7 }} />
}

/* -------------------------------------------------------------------------- */
/*  Style 1: 液态玻璃·仪表盘 (dashboard)                                       */
/* -------------------------------------------------------------------------- */

function DashboardSmall({ m, p, size }: { m: PlanMetrics; p: ThemePalette; size: { width: number; height: number } }) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const dataHex = String(m.isLow ? C_WARN : C_FLOW)
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent
  const euSnippet = m.hasEu ? `欧盟 ${m.euRemain}G · ` : ""

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={12}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4} frame={{ minWidth: 0 }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10} foregroundStyle={p.flow} />
        <Text font={11} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={11}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={daysColor}
          lineLimit={1}
          minScaleFactor={0.7}
        >
          {m.balance}
        </Text>
      </HStack>

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={4} frame={{ minWidth: 0 }}>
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
              minScaleFactor={0.65}
            >
              {m.dataRemain}
            </Text>
            <Text font={10} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 2 }}>
              GB
            </Text>
          </HStack>
        </VStack>
        <Spacer minLength={2} />
        <SemiGauge pct={m.dataPct} color={dataColor} hexColor={dataHex} width={size.width < 150 ? 40 : 46} fontSize={9} />
      </HStack>

      <Spacer minLength={6} />

      <VStack alignment="leading" spacing={3}>
        <Text font={9.5} fontWeight="medium" monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {`${euSnippet}语音 ${m.voiceCompact}`}
        </Text>
        <Text
          font={9.5}
          fontWeight="semibold"
          monospacedDigit
          foregroundStyle={daysColor}
          lineLimit={1}
          minScaleFactor={0.7}
        >
          {`日均 ${m.dailyAvg} · ${m.daysText}`}
        </Text>
      </VStack>
    </VStack>
  )
}

function DashboardMedium({
  m,
  p,
  size,
}: {
  m: PlanMetrics
  p: ThemePalette
  size: { width: number; height: number }
}) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const dataHex = String(m.isLow ? C_WARN : C_FLOW)
  const euColor: PaletteColor = m.isLow ? p.warn : p.eu
  const euHex = String(m.isLow ? C_WARN : p.euHex)
  const voiceColor: PaletteColor = m.isLow ? p.warn : p.voice
  const voiceHex = String(m.isLow ? C_WARN : p.voiceHex)
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent

  const padH = 11
  const gap = 6
  const innerW = size.width - padH * 2
  const balW = Math.round(innerW * 0.24)
  const cardW = (innerW - balW - gap * 3) / 3
  const cardH = Math.max(76, Math.min(86, size.height - 76))
  const gaugeW = cardW < 70 ? 40 : 46

  const metricCard = (
    icon: string,
    col: PaletteColor,
    hex: string,
    title: string,
    pct: number,
    val: string,
    unit: string
  ) => (
    <GlassCard
      palette={p}
      width={cardW}
      height={cardH}
      radius={15}
      padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
      alignment="center"
    >
      <HStack alignment="center" spacing={3}>
        <Image systemName={icon} font={8.5} foregroundStyle={col} />
        <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.8}>
          {title}
        </Text>
      </HStack>
      <Spacer minLength={1} />
      <SemiGauge pct={pct} color={col} hexColor={hex} width={gaugeW} fontSize={9} />
      <Spacer minLength={1} />
      <HStack alignment="bottom" spacing={1}>
        <Text font={14.5} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
          {val}
        </Text>
        {unit ? (
          <Text font={9} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 1 }} lineLimit={1}>
            {unit}
          </Text>
        ) : null}
      </HStack>
    </GlassCard>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 10, leading: padH, bottom: 10, trailing: padH }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ minWidth: 0 }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.flow} />
        <Text font={12} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text
          font={9.5}
          fontWeight="medium"
          foregroundStyle={p.sub}
          lineLimit={1}
          minScaleFactor={0.75}
          padding={{ top: 1.5, leading: 6, bottom: 1.5, trailing: 6 }}
          background={p.pillBg}
          clipShape="capsule"
        >
          {m.plan}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={gap}>
        <GlassCard
          palette={p}
          width={balW}
          height={cardH}
          radius={15}
          padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
          alignment="center"
        >
          <HStack alignment="center" spacing={3}>
            <Image systemName="sterlingsign.circle.fill" font={9.5} foregroundStyle={p.accent} />
            <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
              余额
            </Text>
          </HStack>
          <Spacer minLength={2} />
          <Text font={18} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Spacer minLength={2} />
          <Text font={9} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1} minScaleFactor={0.75}>
            {m.daysText}
          </Text>
        </GlassCard>
        {metricCard("wifi", dataColor, dataHex, "中英流量", m.dataPct, m.dataRemain, "GB")}
        {metricCard("globe", euColor, euHex, "欧盟漫游", m.euPct, m.euRemain, m.hasEu ? "GB" : "")}
        {metricCard("phone.fill", voiceColor, voiceHex, "英国语音", m.voicePct, m.voiceValue, m.voiceUnitShort)}
      </HStack>

      <Spacer minLength={6} />

      <GlassCard
        palette={p}
        width={innerW}
        height={24}
        radius={11}
        padding={{ top: 0, leading: 9, bottom: 0, trailing: 9 }}
        alignment="center"
      >
        <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
          <Image systemName="sparkles" font={9} foregroundStyle={p.accent} />
          <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.75}>
            {`日均可用 ${m.dailyAvg}`}
          </Text>
          <Text font={9.5} foregroundStyle={p.faint}>
            ·
          </Text>
          <Text font={9.5} foregroundStyle={p.sub} lineLimit={1}>
            {`短信 ${m.sms}`}
          </Text>
          <Spacer minLength={4} />
          <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1}>
            {`到期 ${m.expireShort}`}
          </Text>
        </HStack>
      </GlassCard>
    </VStack>
  )
}

function DashboardLarge({
  m,
  p,
  size,
}: {
  m: PlanMetrics
  p: ThemePalette
  size: { width: number; height: number }
}) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const dataHex = String(m.isLow ? C_WARN : C_FLOW)
  const euColor: PaletteColor = m.isLow ? p.warn : p.eu
  const euHex = String(m.isLow ? C_WARN : p.euHex)
  const voiceColor: PaletteColor = m.isLow ? p.warn : p.voice
  const voiceHex = String(m.isLow ? C_WARN : p.voiceHex)
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent

  const pad = 14
  const gap = 8
  const innerW = size.width - pad * 2
  const halfW = (innerW - gap) / 2
  const thirdW = (innerW - gap * 2) / 3
  const topH = 74
  const barH = 66
  const gaugeCardH = Math.max(122, Math.min(144, size.height - 224))
  const gaugeW = thirdW < 92 ? 54 : 62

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
    <GlassCard
      palette={p}
      width={thirdW}
      height={gaugeCardH}
      radius={16}
      padding={{ top: 10, leading: 6, bottom: 10, trailing: 6 }}
      alignment="center"
    >
      <HStack alignment="center" spacing={4}>
        <Image systemName={icon} font={10} foregroundStyle={col} />
        <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
          {title}
        </Text>
      </HStack>
      <Spacer minLength={3} />
      <SemiGauge pct={pct} color={col} hexColor={hex} width={gaugeW} fontSize={10} />
      <Spacer minLength={3} />
      <HStack alignment="bottom" spacing={2}>
        <Text font={18} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
          {val}
        </Text>
        {unit ? (
          <Text font={10} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 1.5 }} lineLimit={1}>
            {unit}
          </Text>
        ) : null}
      </HStack>
      <Spacer minLength={2} />
      <Text font={9} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
        {sub}
      </Text>
    </GlassCard>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={pad}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ minWidth: 0 }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={11.5} foregroundStyle={p.flow} />
        <Text font={13} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text
          font={10}
          fontWeight="medium"
          foregroundStyle={p.sub}
          lineLimit={1}
          padding={{ top: 2, leading: 7, bottom: 2, trailing: 7 }}
          background={p.pillBg}
          clipShape="capsule"
        >
          {m.plan}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <Spacer minLength={8} />

      <HStack alignment="center" spacing={gap}>
        <GlassCard
          palette={p}
          width={halfW}
          height={topH}
          radius={16}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          alignment="leading"
        >
          <HStack alignment="center" spacing={4}>
            <Image systemName="sterlingsign.circle.fill" font={10.5} foregroundStyle={p.accent} />
            <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.8}>
              {`账户余额 · ${m.renewText}`}
            </Text>
          </HStack>
          <Spacer minLength={4} />
          <Text font={26} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
        </GlassCard>

        <GlassCard
          palette={p}
          width={halfW}
          height={topH}
          radius={16}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          alignment="leading"
        >
          <Text font={10} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
            当前号码
          </Text>
          <Spacer minLength={2} />
          <Text
            font={12.5}
            fontWeight="semibold"
            fontDesign="monospaced"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.65}
          >
            {m.phone}
          </Text>
          <Spacer minLength={2} />
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1} minScaleFactor={0.7}>
            {`${m.daysText} · ${m.expireDate}`}
          </Text>
        </GlassCard>
      </HStack>

      <Spacer minLength={8} />

      <HStack alignment="center" spacing={gap}>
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

      <Spacer minLength={8} />

      <GlassCard
        palette={p}
        width={innerW}
        height={barH}
        radius={16}
        padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
        alignment="leading"
      >
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
          <Text font={10} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
            中英流量使用进度
          </Text>
          <Spacer minLength={4} />
          <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`${m.dataRemain} / ${m.dataTotal} GB (${Math.round(m.dataPct * 100)}%)`}
          </Text>
        </HStack>
        <Spacer minLength={5} />
        <Bar value={m.dataPct} width={innerW - 24} height={6} tint={dataColor} track={p.track} />
        <Spacer minLength={5} />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
          <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`日均可用 ${m.dailyAvg} · 短信 ${m.sms}`}
          </Text>
          <Spacer minLength={4} />
          {m.priceText ? (
            <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
              {m.priceText}
            </Text>
          ) : null}
        </HStack>
      </GlassCard>
    </VStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Style 2: iOS 健身圆环·清单 (rings)                                         */
/* -------------------------------------------------------------------------- */

function ringSeries(m: PlanMetrics, p: ThemePalette): { pct: number; color: string }[] {
  return [
    { pct: m.dataPct, color: String(m.isLow ? C_WARN : C_FLOW) },
    { pct: m.euPct, color: String(m.isLow ? C_WARN : p.euHex) },
    { pct: m.voicePct, color: String(m.isLow ? C_WARN : p.voiceHex) },
  ]
}

function RingsSmall({ m, p, size }: { m: PlanMetrics; p: ThemePalette; size: { width: number; height: number } }) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const euColor: PaletteColor = m.isLow ? p.warn : p.eu
  const voiceColor: PaletteColor = m.isLow ? p.warn : p.voice
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent
  const compact = size.height < 150
  const padH = compact ? 10 : 12
  const padV = compact ? 9 : 11
  const barW = size.width - padH * 2
  const ringSize = compact ? 44 : 50
  const ringStroke = compact ? 5.4 : 6.2
  const ringGap = compact ? 1.6 : 2

  const miniRow = (icon: string, col: PaletteColor, label: string, val: string, pct: number) => (
    <VStack alignment="leading" spacing={2}>
      <HStack alignment="center" spacing={3} frame={{ maxWidth: Infinity }}>
        <Image systemName={icon} font={8.5} foregroundStyle={col} />
        <Text font={9.5} foregroundStyle={p.sub} lineLimit={1}>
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
      <Bar value={pct} width={barW} height={3} tint={col} track={p.track} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: padV, leading: padH, bottom: padV, trailing: padH }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10} foregroundStyle={p.flow} />
        <Text font={11} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={4} />
        <Text font={9} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.clock}
        </Text>
      </HStack>

      <Spacer minLength={4} />

      <HStack alignment="center" spacing={9}>
        <Rings values={ringSeries(m, p)} size={ringSize} stroke={ringStroke} gap={ringGap} />
        <VStack alignment="leading" spacing={1}>
          <Text font={9} foregroundStyle={p.sub} lineLimit={1}>
            余额
          </Text>
          <Text font={19} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1}>
            {m.daysText}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={4} />

      <VStack alignment="leading" spacing={compact ? 2.5 : 3.5}>
        {miniRow("wifi", dataColor, "流量", `${m.dataRemain}G`, m.dataPct)}
        {miniRow("globe", euColor, "欧盟", m.hasEu ? `${m.euRemain}G` : "—", m.euPct)}
        {miniRow("phone.fill", voiceColor, "语音", m.voiceCompact, m.voicePct)}
      </VStack>
    </VStack>
  )
}

function RingsMedium({ m, p, size }: { m: PlanMetrics; p: ThemePalette; size: { width: number; height: number } }) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const euColor: PaletteColor = m.isLow ? p.warn : p.eu
  const voiceColor: PaletteColor = m.isLow ? p.warn : p.voice
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent

  const padH = 13
  const innerW = size.width - padH * 2
  const leftW = 86
  const gap = 11
  const panelW = innerW - leftW - gap
  const panelH = Math.max(102, Math.min(116, size.height - 48))

  const row = (icon: string, col: PaletteColor, label: string, val: string, unit: string, pct: number) => (
    <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
      <Image systemName={icon} font={10} foregroundStyle={col} frame={{ width: 13 }} />
      <Text font={10.5} foregroundStyle={p.sub} lineLimit={1}>
        {label}
      </Text>
      <Spacer minLength={4} />
      <Text font={12.5} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.75}>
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
      spacing={0}
      padding={{ top: 11, leading: padH, bottom: 11, trailing: padH }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ minWidth: 0 }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.flow} />
        <Text font={12} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text font={10.5} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={gap}>
        <VStack alignment="center" spacing={5} frame={{ width: leftW }}>
          <Rings values={ringSeries(m, p)} size={66} stroke={7.2} gap={2.4} />
          <VStack alignment="center" spacing={1}>
            <Text font={17} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
              {m.balance}
            </Text>
            <Text font={8.5} foregroundStyle={p.sub} lineLimit={1}>
              {m.renewText}
            </Text>
          </VStack>
        </VStack>

        <GlassCard
          palette={p}
          width={panelW}
          height={panelH}
          radius={16}
          padding={{ top: 9, leading: 11, bottom: 9, trailing: 11 }}
          alignment="leading"
        >
          {row("wifi", dataColor, "中英流量", m.dataRemain, "GB", m.dataPct)}
          <Spacer minLength={4} />
          {row("globe", euColor, "欧盟漫游", m.euRemain, m.hasEu ? "GB" : "", m.euPct)}
          <Spacer minLength={4} />
          {row("phone.fill", voiceColor, "英国语音", m.voiceValue, m.voiceUnitShort, m.voicePct)}
          <Spacer minLength={5} />
          <Hairline color={p.hairline} />
          <Spacer minLength={5} />
          <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
            <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
              {`日均可用 ${m.dailyAvg}`}
            </Text>
            <Spacer minLength={4} />
            <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1}>
              {m.daysText}
            </Text>
          </HStack>
        </GlassCard>
      </HStack>
    </VStack>
  )
}

function RingsLarge({ m, p, size }: { m: PlanMetrics; p: ThemePalette; size: { width: number; height: number } }) {
  const dataColor: PaletteColor = m.isLow ? p.warn : p.flow
  const euColor: PaletteColor = m.isLow ? p.warn : p.eu
  const voiceColor: PaletteColor = m.isLow ? p.warn : p.voice
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent

  const padH = 15
  const innerW = size.width - padH * 2
  const meterH = 50
  const pillH = 30

  const meterCard = (
    icon: string,
    col: PaletteColor,
    title: string,
    val: string,
    unit: string,
    pct: number,
    sub: string
  ) => (
    <GlassCard
      palette={p}
      width={innerW}
      height={meterH}
      radius={15}
      padding={{ top: 8, leading: 12, bottom: 8, trailing: 12 }}
      alignment="leading"
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Image systemName={icon} font={11.5} foregroundStyle={col} frame={{ width: 15 }} />
        <Text font={11} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
          {title}
        </Text>
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {sub}
        </Text>
        <Spacer minLength={4} />
        <Text font={16} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.7}>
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
      <Spacer minLength={5} />
      <Bar value={pct} width={innerW - 24} height={5.5} tint={col} track={p.track} />
    </GlassCard>
  )

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 14, leading: padH, bottom: 14, trailing: padH }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ minWidth: 0 }}>
        <Image systemName="antenna.radiowaves.left.and.right" font={11.5} foregroundStyle={p.flow} />
        <Text font={13} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Text font={11} foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>

      <Spacer minLength={10} />

      <HStack alignment="center" spacing={14}>
        <Rings values={ringSeries(m, p)} size={82} stroke={8.5} gap={3} />
        <VStack alignment="leading" spacing={3}>
          <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
            {`账户余额 · ${m.renewText}`}
          </Text>
          <Text font={28} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Text
            font={10.5}
            fontDesign="monospaced"
            monospacedDigit
            foregroundStyle={p.sub}
            lineLimit={1}
            minScaleFactor={0.75}
          >
            {m.phone}
          </Text>
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={daysColor} lineLimit={1} minScaleFactor={0.75}>
            {`${m.daysText} · 日均可用 ${m.dailyAvg}`}
          </Text>
        </VStack>
      </HStack>

      <Spacer />

      <VStack alignment="leading" spacing={8}>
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

      <Spacer />

      <GlassCard
        palette={p}
        width={innerW}
        height={pillH}
        radius={14}
        padding={{ top: 0, leading: 12, bottom: 0, trailing: 12 }}
        alignment="center"
      >
        <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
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
      </GlassCard>
    </VStack>
  )
}

/* -------------------------------------------------------------------------- */
/*  Style 4: 极简通透·无框排版 (minimal)                                       */
/* -------------------------------------------------------------------------- */

function MinimalSmall({
  m,
  p,
  settings,
  size,
}: {
  m: PlanMetrics
  p: ThemePalette
  settings: Settings
  size: { width: number; height: number }
}) {
  const barStart: PaletteColor = m.isLow ? p.warn : p.accent
  const barEnd: Color = m.isLow ? C_WARN_END : C_FLOW
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent
  const barW = size.width - 28
  const rightMeta = m.hasEu ? `${m.voiceCompact} · 欧${m.euRemain}G` : `${m.voiceCompact} · 短信${m.sms}`

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={14}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5}>
        <Dot color={barStart} size={6} />
        <Text font={10} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Spacer minLength={4} />
        <Text font={9.5} fontWeight="bold" monospacedDigit foregroundStyle={daysColor} lineLimit={1}>
          {m.daysText}
        </Text>
      </HStack>

      <Spacer minLength={8} />

      <VStack alignment="leading" spacing={3}>
        <HStack alignment="bottom" spacing={2}>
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
        </HStack>
        <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`剩余流量 · 共 ${m.dataTotal} GB`}
        </Text>
      </VStack>

      <Spacer minLength={8} />

      <Bar
        value={m.dataPct}
        width={barW}
        height={4}
        tint={m.isLow ? C_WARN : p.accentHex}
        track={p.track}
        gradientTo={barEnd}
      />

      <Spacer minLength={8} />

      <Hairline color={p.hairline} />

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
        <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1}>
          {m.balance}
        </Text>
        <Spacer minLength={2} />
        <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {rightMeta}
        </Text>
      </HStack>
    </VStack>
  )
}

function MinimalMedium({
  m,
  p,
  settings,
  size,
}: {
  m: PlanMetrics
  p: ThemePalette
  settings: Settings
  size: { width: number; height: number }
}) {
  const barStart: PaletteColor = m.isLow ? p.warn : p.accent
  const barEnd: Color = m.isLow ? C_WARN_END : C_FLOW
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent
  const pillBg = softAccentBg(m.isLow ? C_WARN : settings.accentColor, settings.widgetAppearance)
  const barW = size.width - 32

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 14, leading: 16, bottom: 14, trailing: 16 }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={6} frame={{ minWidth: 0 }}>
        <Dot color={barStart} size={6} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Text font={10.5} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.75}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={10}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={daysColor}
          lineLimit={1}
          padding={{ top: 2, leading: 8, bottom: 2, trailing: 8 }}
          background={pillBg}
          clipShape="capsule"
        >
          {m.daysText}
        </Text>
      </HStack>

      <Spacer minLength={6} />

      <HStack alignment="bottom" spacing={8} frame={{ maxWidth: Infinity }}>
        <HStack alignment="bottom" spacing={3}>
          <Text
            font={36}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={p.text}
            lineLimit={1}
            minScaleFactor={0.6}
          >
            {m.dataRemain}
          </Text>
          <Text font={13} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 4 }}>
            GB
          </Text>
          <Text font={11} monospacedDigit foregroundStyle={p.faint} padding={{ bottom: 4 }} lineLimit={1}>
            {`/ ${m.dataTotal} GB`}
          </Text>
        </HStack>
        <Spacer minLength={4} />
        <VStack alignment="trailing" spacing={2}>
          <Text font={21} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.65}>
            {m.balance}
          </Text>
          <Text font={9.5} foregroundStyle={p.sub} lineLimit={1}>
            {`账户余额 · ${m.renewText}`}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={6} />

      <VStack alignment="leading" spacing={4}>
        <Bar
          value={m.dataPct}
          width={barW}
          height={4}
          tint={m.isLow ? C_WARN : p.accentHex}
          track={p.track}
          gradientTo={barEnd}
        />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
          <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`剩余 ${Math.round(m.dataPct * 100)}%`}
          </Text>
          <Spacer minLength={4} />
          <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
            {`日均可用 ${m.dailyAvg}`}
          </Text>
        </HStack>
      </VStack>

      <Spacer minLength={6} />

      <Hairline color={p.hairline} />

      <Spacer minLength={6} />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
        <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`欧盟 ${m.hasEu ? `${m.euRemain} GB` : "—"}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.sub} lineLimit={1}>
          {`语音 ${m.voiceValue}${m.voiceUnitShort ? ` ${m.voiceUnitShort}` : ""}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
          {`短信 ${m.sms}`}
        </Text>
        <Spacer minLength={4} />
        <Text font={10} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {m.updated}
        </Text>
      </HStack>
    </VStack>
  )
}

function MinimalLarge({
  m,
  p,
  settings,
  size,
}: {
  m: PlanMetrics
  p: ThemePalette
  settings: Settings
  size: { width: number; height: number }
}) {
  const barStart: PaletteColor = m.isLow ? p.warn : p.accent
  const barEnd: Color = m.isLow ? C_WARN_END : C_FLOW
  const daysColor: PaletteColor = m.isLow ? p.warn : p.accent
  const pillBg = softAccentBg(m.isLow ? C_WARN : settings.accentColor, settings.widgetAppearance)
  const barW = size.width - 36

  const metric = (label: string, val: string, sub: string) => (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity, alignment: "leading" }}>
      <Text font={10} foregroundStyle={p.sub} lineLimit={1}>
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
      padding={{ top: 18, leading: 18, bottom: 16, trailing: 18 }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <VStack alignment="leading" spacing={8}>
        <HStack alignment="center" spacing={6} frame={{ minWidth: 0 }}>
          <Dot color={barStart} size={7} />
          <Text font={11} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
            CTEXCEL
          </Text>
          <Text font={11} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.75}>
            {`· ${m.plan}`}
          </Text>
          <Spacer minLength={4} />
          <Text
            font={10.5}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={daysColor}
            lineLimit={1}
            padding={{ top: 2, leading: 8, bottom: 2, trailing: 8 }}
            background={pillBg}
            clipShape="capsule"
          >
            {m.daysText}
          </Text>
        </HStack>
        <Text
          font={14}
          fontWeight="semibold"
          fontDesign="monospaced"
          monospacedDigit
          foregroundStyle={p.sub}
          lineLimit={1}
          minScaleFactor={0.7}
        >
          {m.phone}
        </Text>
      </VStack>

      <Spacer />

      <VStack alignment="leading" spacing={8}>
        <HStack alignment="bottom" spacing={4}>
          <Text
            font={48}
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
        <Bar
          value={m.dataPct}
          width={barW}
          height={5}
          tint={m.isLow ? C_WARN : p.accentHex}
          track={p.track}
          gradientTo={barEnd}
        />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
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

      <VStack alignment="leading" spacing={14}>
        <HStack alignment="top" spacing={18}>
          {metric("账户余额", m.balance, m.renewText)}
          {metric("欧盟漫游", m.hasEu ? `${m.euRemain} GB` : "—", m.hasEu ? `共 ${m.euTotal} GB` : "不含欧盟")}
        </HStack>
        <HStack alignment="top" spacing={18}>
          {metric("英国语音", m.voiceUnitLong ? `${m.voiceValue} ${m.voiceUnitLong}` : m.voiceValue, "英国本地")}
          {metric("本地短信", m.sms, "英国本地")}
        </HStack>
      </VStack>

      <Spacer />

      <Hairline color={p.hairline} />

      <Spacer minLength={10} />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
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
  const accent: PaletteColor = m.isLow ? p.warn : p.accent
  return (
    <VStack alignment="leading" spacing={2}>
      <HStack alignment="center" spacing={4}>
        <Dot color={accent} size={5} />
        <Text font={10} fontWeight="bold" foregroundStyle={accent}>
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

function AccessoryCircularView({ data, m, settings }: { data: Bundle; m: PlanMetrics; settings: Settings }) {
  const tint: Color = m.isLow ? C_WARN : settings.accentColor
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
  size: { width: number; height: number }
  family?: string
  /** Showing cached data because the latest background fetch/login failed. */
  stale?: boolean
  /** Optional style override (e.g. from Widget.parameter or previews). */
  styleOverride?: WidgetStyle
}

export function BundleView({ data, settings, size, family, stale, styleOverride }: ViewProps) {
  const p = buildPalette(settings)
  const m = deriveMetrics(data, settings, stale)

  if (family === "accessoryRectangular") return <AccessoryRectangularView m={m} p={p} />
  if (family === "accessoryCircular") return <AccessoryCircularView data={data} m={m} settings={settings} />

  const style: WidgetStyle = resolveWidgetStyle(styleOverride, settings.widgetStyle)

  if (style === "rings") {
    if (family === "systemLarge") return <RingsLarge m={m} p={p} size={size} />
    if (family === "systemMedium") return <RingsMedium m={m} p={p} size={size} />
    return <RingsSmall m={m} p={p} size={size} />
  }

  if (style === "minimal") {
    if (family === "systemLarge") return <MinimalLarge m={m} p={p} settings={settings} size={size} />
    if (family === "systemMedium") return <MinimalMedium m={m} p={p} settings={settings} size={size} />
    return <MinimalSmall m={m} p={p} settings={settings} size={size} />
  }

  if (family === "systemLarge") return <DashboardLarge m={m} p={p} size={size} />
  if (family === "systemMedium") return <DashboardMedium m={m} p={p} size={size} />
  return <DashboardSmall m={m} p={p} size={size} />
}

export function MessageView({
  title,
  hint,
  size,
  accent = "#FF9F0A" as Color,
  appearance = "auto",
}: {
  title: string
  hint?: string
  size: { width: number; height: number }
  accent?: Color
  appearance?: WidgetAppearance
}) {
  const p = buildPalette({ accentColor: accent, widgetAppearance: appearance })
  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 14, leading: 16, bottom: 14, trailing: 16 }}
      frame={{ width: size.width, height: size.height }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5}>
        <Image systemName="antenna.radiowaves.left.and.right" font={10.5} foregroundStyle={p.flow} />
        <Text font={11} fontWeight="semibold" foregroundStyle={p.text}>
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
