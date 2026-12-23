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
/*  Palette & dynamic light/dark system (no Device.colorScheme dependency)    */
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

type AccentSpec = {
  light: Color
  dark: Color
  /** Balanced mid-tone hex readable on both light and dark cards inside static SVG. */
  svg: string
}

const ACCENT_MAP: Record<string, AccentSpec> = {
  "#FF9F0A": { light: "#D97706", dark: "#FF9F0A", svg: "#F59E0B" },
  "#0A84FF": { light: "#0066CC", dark: "#0A84FF", svg: "#0A84FF" },
  "#30D158": { light: "#15803D", dark: "#30D158", svg: "#22C55E" },
  "#FF375F": { light: "#E11D48", dark: "#FF375F", svg: "#F43F5E" },
  "#BF5AF2": { light: "#7E22CE", dark: "#BF5AF2", svg: "#A855F7" },
  "#64D2FF": { light: "#0284C7", dark: "#38BDF8", svg: "#0EA5E9" },
}

const WARN_SPEC: AccentSpec = { light: "#DC2626", dark: "#FF453A", svg: "#EF4444" }
const EU_SPEC: AccentSpec = { light: "#0284C7", dark: "#38BDF8", svg: "#0EA5E9" }
const VOICE_SPEC: AccentSpec = { light: "#16A34A", dark: "#34D399", svg: "#10B981" }

function hexToRgba(hex: string, alpha: number): Color {
  const m = /^#?([\da-f]{6})$/i.exec(String(hex).trim())
  if (!m) return hex as Color
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})` as Color
}

function mixHex(fgHex: string, bgHex: string, fgWeight: number): Color {
  const parse = (h: string) => {
    const m = /^#?([\da-f]{6})$/i.exec(String(h).trim())
    if (!m) return null
    const n = parseInt(m[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const fg = parse(fgHex)
  const bg = parse(bgHex)
  if (!fg || !bg) return fgHex as Color
  const w = Math.max(0, Math.min(1, fgWeight))
  const c = (i: number) => Math.round(fg[i] * w + bg[i] * (1 - w)).toString(16).padStart(2, "0")
  return `#${c(0)}${c(1)}${c(2)}` as Color
}

function resolveSpecColor(spec: AccentSpec, appearance: WidgetAppearance): PaletteColor {
  if (appearance === "light") return spec.light
  if (appearance === "dark") return spec.dark
  return dynamic(spec.light, spec.dark)
}

function softTint(spec: AccentSpec, appearance: WidgetAppearance, lightAlpha = 0.13, darkAlpha = 0.22): PaletteColor {
  const l = hexToRgba(String(spec.light), lightAlpha)
  const d = hexToRgba(String(spec.dark), darkAlpha)
  if (appearance === "light") return l
  if (appearance === "dark") return d
  return dynamic(l, d)
}

type ThemePalette = {
  transparent: boolean
  appearance: WidgetAppearance
  text: PaletteColor
  sub: PaletteColor
  faint: PaletteColor
  card: PaletteColor
  heroCard: PaletteColor
  pill: PaletteColor
  track: PaletteColor
  hairline: PaletteColor
  accent: PaletteColor
  accentSoft: PaletteColor
  accentSvg: string
  eu: PaletteColor
  euSvg: string
  voice: PaletteColor
  voiceSvg: string
  warn: PaletteColor
  warnSoft: PaletteColor
  warnSvg: string
  bg: any
}

function buildPalette(settings: Pick<Settings, "accentColor" | "widgetAppearance">): ThemePalette {
  const appearance: WidgetAppearance =
    settings.widgetAppearance === "light" || settings.widgetAppearance === "dark"
      ? settings.widgetAppearance
      : "auto"
  const transparent = isTransparentWidget()

  const pick = (light: Color, dark: Color): PaletteColor =>
    appearance === "light" ? light : appearance === "dark" ? dark : dynamic(light, dark)

  const key = String(settings.accentColor || "#FF9F0A").toUpperCase()
  const accentSpec: AccentSpec = ACCENT_MAP[key] ?? {
    light: settings.accentColor,
    dark: settings.accentColor,
    svg: String(settings.accentColor),
  }

  const bg = transparent
    ? ("clear" as Color)
    : pick("#F2F4F8", "#11131A")

  return {
    transparent,
    appearance,
    text: pick(transparent ? "#111114" : "#0F172A", "#FFFFFF"),
    sub: pick(transparent ? "#2E2E36" : "#475569", transparent ? "rgba(235,235,245,0.78)" : "#CBD5E1"),
    faint: pick(transparent ? "#484852" : "#64748B", transparent ? "rgba(235,235,245,0.54)" : "#94A3B8"),
    card: pick(
      transparent ? "rgba(255,255,255,0.54)" : "#FFFFFF",
      transparent ? "rgba(28,28,34,0.50)" : "#1C1F2B"
    ),
    heroCard: transparent
      ? softTint(accentSpec, appearance, 0.18, 0.26)
      : pick(mixHex(String(accentSpec.light), "#FFFFFF", 0.11), mixHex(String(accentSpec.dark), "#1C1F2B", 0.22)),
    pill: pick(
      transparent ? "rgba(255,255,255,0.68)" : "#E8ECF4",
      transparent ? "rgba(255,255,255,0.16)" : "#262B3B"
    ),
    track: pick(
      transparent ? "rgba(60,60,67,0.20)" : "#E2E8F0",
      transparent ? "rgba(255,255,255,0.18)" : "#2B3144"
    ),
    hairline: pick(
      transparent ? "rgba(60,60,67,0.18)" : "#E2E8F0",
      transparent ? "rgba(255,255,255,0.16)" : "#2B3144"
    ),
    accent: resolveSpecColor(accentSpec, appearance),
    accentSoft: softTint(accentSpec, appearance, 0.14, 0.22),
    accentSvg: accentSpec.svg,
    eu: resolveSpecColor(EU_SPEC, appearance),
    euSvg: EU_SPEC.svg,
    voice: resolveSpecColor(VOICE_SPEC, appearance),
    voiceSvg: VOICE_SPEC.svg,
    warn: resolveSpecColor(WARN_SPEC, appearance),
    warnSoft: softTint(WARN_SPEC, appearance, 0.14, 0.22),
    warnSvg: WARN_SPEC.svg,
    bg,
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
      `<circle cx="${c}" cy="${c}" r="${r.toFixed(2)}" fill="none" stroke="${v.color}" opacity="0.22" stroke-width="${stroke}"/>`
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

/**
 * Fluid progress bar using GeometryReader (same proven pattern as MutePanel),
 * automatically fitting any iPhone width without hardcoding Widget.displaySize.
 */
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
    <ZStack alignment="leading" frame={{ maxWidth: Infinity, height }}>
      <RoundedRectangle fill={track} cornerRadius={r} frame={{ maxWidth: Infinity, height }} />
      <GeometryReader>
        {(geo: any) =>
          clamped > 0.005 ? (
            <RoundedRectangle
              fill={tint as ShapeStyle}
              cornerRadius={r}
              frame={{
                width: Math.max(height, Math.round((geo?.size?.width || 120) * clamped)),
                height,
              }}
            />
          ) : (
            <VStack />
          )
        }
      </GeometryReader>
    </ZStack>
  )
}

function Hairline({ color }: { color: PaletteColor }) {
  return <Rectangle fill={color} frame={{ maxWidth: Infinity, height: 0.6 }} />
}

function DaysPill({ text, color, bg, fontSize = 9.5 }: { text: string; color: PaletteColor; bg: PaletteColor; fontSize?: number }) {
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
/*  Style 1: 液态玻璃·仪表盘 (dashboard)                                       */
/* -------------------------------------------------------------------------- */

function DashboardSmall({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const heroHex = m.isLow ? p.warnSvg : p.accentSvg
  const daysBg = m.isLow ? p.warnSoft : p.accentSoft

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 10, leading: 11, bottom: 10, trailing: 11 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={6} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={2} />
        <DaysPill text={m.daysText} color={heroColor} bg={daysBg} fontSize={8.5} />
      </HStack>

      <Spacer minLength={2} />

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

      <Spacer minLength={2} />

      <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
        <VStack alignment="leading" spacing={1}>
          <Text font={8.5} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
            中英流量
          </Text>
          <HStack alignment="bottom" spacing={2}>
            <Text
              font={22}
              fontWeight="bold"
              monospacedDigit
              foregroundStyle={heroColor}
              lineLimit={1}
              minScaleFactor={0.6}
            >
              {m.dataRemain}
            </Text>
            <Text font={9.5} fontWeight="semibold" foregroundStyle={p.sub} padding={{ bottom: 2 }}>
              GB
            </Text>
          </HStack>
        </VStack>
        <Spacer minLength={2} />
        <SemiGauge pct={m.dataPct} color={heroColor} hexColor={heroHex} width={40} fontSize={8.5} />
      </HStack>

      <Spacer minLength={2} />

      <HStack
        alignment="center"
        spacing={4}
        padding={{ top: 4, leading: 7, bottom: 4, trailing: 7 }}
        frame={{ maxWidth: Infinity }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 9, style: "continuous" }}
      >
        <Text font={9.5} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1}>
          {m.balance}
        </Text>
        <Spacer minLength={2} />
        <Text font={8.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.7}>
          {m.hasEu ? `欧${m.euRemain}G · ${m.voiceCompact}` : m.voiceCompact}
        </Text>
      </HStack>
    </VStack>
  )
}

function DashboardMedium({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const heroHex = m.isLow ? p.warnSvg : p.accentSvg
  const euColor = m.isLow ? p.warn : p.eu
  const euHex = m.isLow ? p.warnSvg : p.euSvg
  const voiceColor = m.isLow ? p.warn : p.voice
  const voiceHex = m.isLow ? p.warnSvg : p.voiceSvg

  const gaugeTile = (
    icon: string,
    col: PaletteColor,
    hex: string,
    title: string,
    pct: number,
    val: string,
    unit: string,
    isHero = false
  ) => (
    <VStack
      alignment="center"
      spacing={2}
      padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      background={isHero ? p.heroCard : p.card}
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
          foregroundStyle={isHero ? col : p.text}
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
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={6} />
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

      <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity, maxHeight: Infinity }}>
        {gaugeTile("wifi", heroColor, heroHex, "中英流量", m.dataPct, m.dataRemain, "GB", true)}
        {gaugeTile("globe", euColor, euHex, "欧盟漫游", m.euPct, m.euRemain, m.hasEu ? "GB" : "")}
        {gaugeTile("phone.fill", voiceColor, voiceHex, "英国语音", m.voicePct, m.voiceValue, m.voiceUnitShort)}
        <VStack
          alignment="center"
          spacing={2}
          padding={{ top: 7, leading: 4, bottom: 7, trailing: 4 }}
          frame={{ maxWidth: Infinity, maxHeight: Infinity }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
        >
          <HStack alignment="center" spacing={3}>
            <Image systemName="sterlingsign.circle.fill" font={9} foregroundStyle={heroColor} />
            <Text font={9} fontWeight="medium" foregroundStyle={p.sub} lineLimit={1}>
              余额
            </Text>
          </HStack>
          <Spacer minLength={2} />
          <Text font={17} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1} minScaleFactor={0.6}>
            {m.balance}
          </Text>
          <Spacer minLength={2} />
          <Text font={9} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1} minScaleFactor={0.7}>
            {m.daysText}
          </Text>
        </VStack>
      </HStack>

      <HStack
        alignment="center"
        spacing={5}
        padding={{ top: 4, leading: 9, bottom: 4, trailing: 9 }}
        frame={{ maxWidth: Infinity }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
      >
        <Image systemName="sparkles" font={8.5} foregroundStyle={heroColor} />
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
        <Text font={9.5} monospacedDigit foregroundStyle={p.faint} lineLimit={1}>
          {`到期 ${m.expireShort} · ${m.clock}`}
        </Text>
      </HStack>
    </VStack>
  )
}

function DashboardLarge({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const heroHex = m.isLow ? p.warnSvg : p.accentSvg
  const euColor = m.isLow ? p.warn : p.eu
  const euHex = m.isLow ? p.warnSvg : p.euSvg
  const voiceColor = m.isLow ? p.warn : p.voice
  const voiceHex = m.isLow ? p.warnSvg : p.voiceSvg

  const bigCard = (
    icon: string,
    col: PaletteColor,
    hex: string,
    title: string,
    pct: number,
    val: string,
    unit: string,
    sub: string,
    isHero = false
  ) => (
    <VStack
      alignment="center"
      spacing={3}
      padding={{ top: 10, leading: 6, bottom: 10, trailing: 6 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      background={isHero ? p.heroCard : p.card}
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
          foregroundStyle={isHero ? col : p.text}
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
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={7} />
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

      <HStack alignment="center" spacing={8} frame={{ maxWidth: Infinity }}>
        <VStack
          alignment="leading"
          spacing={3}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          frame={{ maxWidth: Infinity }}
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
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1} minScaleFactor={0.7}>
            {`${m.daysText} · ${m.expireDate}`}
          </Text>
        </VStack>

        <VStack
          alignment="leading"
          spacing={3}
          padding={{ top: 10, leading: 12, bottom: 10, trailing: 12 }}
          frame={{ maxWidth: Infinity }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        >
          <HStack alignment="center" spacing={4}>
            <Image systemName="sterlingsign.circle.fill" font={10} foregroundStyle={heroColor} />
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
      </HStack>

      <HStack alignment="center" spacing={8} frame={{ maxWidth: Infinity, maxHeight: Infinity }}>
        {bigCard("wifi", heroColor, heroHex, "中英流量", m.dataPct, m.dataRemain, "GB", `共 ${m.dataTotal} GB`, true)}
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
        frame={{ maxWidth: Infinity }}
        background={p.card}
        clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
      >
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
          <Text font={10} fontWeight="semibold" foregroundStyle={p.text} lineLimit={1}>
            中英流量使用进度
          </Text>
          <Spacer minLength={4} />
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1}>
            {`${m.dataRemain} / ${m.dataTotal} GB (${Math.round(m.dataPct * 100)}%)`}
          </Text>
        </HStack>
        <FluidBar value={m.dataPct} height={6} tint={heroColor} track={p.track} />
        <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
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

function ringSeries(m: PlanMetrics, p: ThemePalette): { pct: number; color: string }[] {
  return [
    { pct: m.dataPct, color: m.isLow ? p.warnSvg : p.accentSvg },
    { pct: m.euPct, color: m.isLow ? p.warnSvg : p.euSvg },
    { pct: m.voicePct, color: m.isLow ? p.warnSvg : p.voiceSvg },
  ]
}

function RingsSmall({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const euColor = m.isLow ? p.warn : p.eu
  const voiceColor = m.isLow ? p.warn : p.voice

  const miniRow = (icon: string, col: PaletteColor, label: string, val: string, pct: number) => (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: Infinity }}>
      <HStack alignment="center" spacing={3} frame={{ maxWidth: Infinity }}>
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
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={5.5} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.text} lineLimit={1}>
          {m.carrier}
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1}>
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

      <Spacer minLength={3} />

      <HStack alignment="center" spacing={8} frame={{ maxWidth: Infinity }}>
        <Rings values={ringSeries(m, p)} size={36} stroke={4.4} gap={1.4} />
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

      <VStack alignment="leading" spacing={3} frame={{ maxWidth: Infinity }}>
        {miniRow("wifi", heroColor, "流量", `${m.dataRemain}G`, m.dataPct)}
        {miniRow("globe", euColor, "欧盟", m.hasEu ? `${m.euRemain}G` : "—", m.euPct)}
        {miniRow("phone.fill", voiceColor, "语音", m.voiceCompact, m.voicePct)}
      </VStack>
    </VStack>
  )
}

function RingsMedium({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const euColor = m.isLow ? p.warn : p.eu
  const voiceColor = m.isLow ? p.warn : p.voice

  const row = (icon: string, col: PaletteColor, label: string, val: string, unit: string, pct: number, isHero = false) => (
    <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
      <Image systemName={icon} font={10} foregroundStyle={col} frame={{ width: 13 }} />
      <Text font={10.5} foregroundStyle={p.sub} lineLimit={1}>
        {label}
      </Text>
      <Spacer minLength={4} />
      <Text
        font={12.5}
        fontWeight="bold"
        monospacedDigit
        foregroundStyle={isHero ? col : p.text}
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
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={6} />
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

      <HStack alignment="center" spacing={11} frame={{ maxWidth: Infinity, maxHeight: Infinity }}>
        <VStack alignment="center" spacing={5} frame={{ width: 84 }}>
          <Rings values={ringSeries(m, p)} size={62} stroke={6.8} gap={2.2} />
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
          frame={{ maxWidth: Infinity, maxHeight: Infinity }}
          background={p.card}
          clipShape={{ type: "rect", cornerRadius: 15, style: "continuous" }}
        >
          {row("wifi", heroColor, "中英流量", m.dataRemain, "GB", m.dataPct, true)}
          <Spacer minLength={3} />
          {row("globe", euColor, "欧盟漫游", m.euRemain, m.hasEu ? "GB" : "", m.euPct)}
          <Spacer minLength={3} />
          {row("phone.fill", voiceColor, "英国语音", m.voiceValue, m.voiceUnitShort, m.voicePct)}
          <Spacer minLength={4} />
          <Hairline color={p.hairline} />
          <Spacer minLength={4} />
          <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
            <Text font={9.5} monospacedDigit foregroundStyle={p.sub} lineLimit={1} minScaleFactor={0.75}>
              {`日均 ${m.dailyAvg} · ${m.clock}`}
            </Text>
            <Spacer minLength={4} />
            <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1}>
              {m.daysText}
            </Text>
          </HStack>
        </VStack>
      </HStack>
    </VStack>
  )
}

function RingsLarge({ m, p }: { m: PlanMetrics; p: ThemePalette }) {
  const heroColor = m.isLow ? p.warn : p.accent
  const euColor = m.isLow ? p.warn : p.eu
  const voiceColor = m.isLow ? p.warn : p.voice

  const meterCard = (
    icon: string,
    col: PaletteColor,
    title: string,
    val: string,
    unit: string,
    pct: number,
    sub: string,
    isHero = false
  ) => (
    <VStack
      alignment="leading"
      spacing={5}
      padding={{ top: 9, leading: 12, bottom: 9, trailing: 12 }}
      frame={{ maxWidth: Infinity }}
      background={isHero ? p.heroCard : p.card}
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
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
          foregroundStyle={isHero ? col : p.text}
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
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={7} />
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

      <HStack alignment="center" spacing={14} frame={{ maxWidth: Infinity }}>
        <Rings values={ringSeries(m, p)} size={78} stroke={8} gap={2.8} />
        <VStack alignment="leading" spacing={3} frame={{ maxWidth: Infinity }}>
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
          <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={heroColor} lineLimit={1} minScaleFactor={0.7}>
            {`${m.daysText} · 日均可用 ${m.dailyAvg}`}
          </Text>
        </VStack>
      </HStack>

      <Spacer minLength={6} />

      <VStack alignment="leading" spacing={8} frame={{ maxWidth: Infinity }}>
        {meterCard("wifi", heroColor, "中英流量", m.dataRemain, "GB", m.dataPct, `共 ${m.dataTotal} GB`, true)}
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
        frame={{ maxWidth: Infinity }}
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
  const heroColor = m.isLow ? p.warn : p.accent
  const rightMeta = m.hasEu ? `${m.voiceCompact} · 欧${m.euRemain}G` : `${m.voiceCompact} · 短信${m.sms}`

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={13}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={6} />
        <Text font={10} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Spacer minLength={2} />
        <Text font={9.5} fontWeight="bold" monospacedDigit foregroundStyle={heroColor} lineLimit={1}>
          {m.daysText}
        </Text>
      </HStack>

      <Spacer minLength={3} />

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

      <Spacer minLength={4} />

      <VStack alignment="leading" spacing={2}>
        <HStack alignment="bottom" spacing={2}>
          <Text
            font={28}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={heroColor}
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

      <FluidBar value={m.dataPct} height={4.5} tint={heroColor} track={p.track} />

      <Spacer minLength={5} />

      <Hairline color={p.hairline} />

      <Spacer minLength={5} />

      <HStack alignment="center" spacing={4} frame={{ maxWidth: Infinity }}>
        <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={p.text} lineLimit={1}>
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
  const heroColor = m.isLow ? p.warn : p.accent
  const pillBg = m.isLow ? p.warnSoft : p.accentSoft

  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={{ top: 13, leading: 16, bottom: 13, trailing: 16 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
        <Dot color={heroColor} size={6} />
        <Text font={10.5} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
          CTEXCEL
        </Text>
        <Text font={10.5} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.7}>
          {`· ${m.plan}`}
        </Text>
        <Spacer minLength={4} />
        <DaysPill text={m.daysText} color={heroColor} bg={pillBg} fontSize={9.5} />
      </HStack>

      <Spacer minLength={3} />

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

      <Spacer minLength={4} />

      <HStack alignment="bottom" spacing={8} frame={{ maxWidth: Infinity }}>
        <HStack alignment="bottom" spacing={3}>
          <Text
            font={32}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={heroColor}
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

      <FluidBar value={m.dataPct} height={4.5} tint={heroColor} track={p.track} />

      <Spacer minLength={5} />

      <Hairline color={p.hairline} />

      <Spacer minLength={5} />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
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
  const heroColor = m.isLow ? p.warn : p.accent
  const pillBg = m.isLow ? p.warnSoft : p.accentSoft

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
      padding={{ top: 16, leading: 18, bottom: 15, trailing: 18 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <VStack alignment="leading" spacing={7} frame={{ maxWidth: Infinity }}>
        <HStack alignment="center" spacing={6} frame={{ maxWidth: Infinity }}>
          <Dot color={heroColor} size={7} />
          <Text font={11} fontWeight="bold" foregroundStyle={p.sub} lineLimit={1}>
            CTEXCEL
          </Text>
          <Text font={11} foregroundStyle={p.faint} lineLimit={1} minScaleFactor={0.75}>
            {`· ${m.plan}`}
          </Text>
          <Spacer minLength={4} />
          <DaysPill text={m.daysText} color={heroColor} bg={pillBg} fontSize={10} />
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

      <VStack alignment="leading" spacing={8} frame={{ maxWidth: Infinity }}>
        <HStack alignment="bottom" spacing={4}>
          <Text
            font={46}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={heroColor}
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
        <FluidBar value={m.dataPct} height={5} tint={heroColor} track={p.track} />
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

      <VStack alignment="leading" spacing={14} frame={{ maxWidth: Infinity }}>
        <HStack alignment="top" spacing={18} frame={{ maxWidth: Infinity }}>
          {metric("账户余额", m.balance, m.renewText)}
          {metric("欧盟漫游", m.hasEu ? `${m.euRemain} GB` : "—", m.hasEu ? `共 ${m.euTotal} GB` : "不含欧盟")}
        </HStack>
        <HStack alignment="top" spacing={18} frame={{ maxWidth: Infinity }}>
          {metric("英国语音", m.voiceUnitLong ? `${m.voiceValue} ${m.voiceUnitLong}` : m.voiceValue, "英国本地")}
          {metric("本地短信", m.sms, "英国本地")}
        </HStack>
      </VStack>

      <Spacer />

      <Hairline color={p.hairline} />

      <Spacer minLength={8} />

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
  const accent = m.isLow ? p.warn : p.accent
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
  const tint: Color = m.isLow ? "#FF453A" : settings.accentColor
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
  const p = buildPalette(settings)
  const m = deriveMetrics(data, settings, stale)

  if (family === "accessoryRectangular") return <AccessoryRectangularView m={m} p={p} />
  if (family === "accessoryCircular") return <AccessoryCircularView data={data} m={m} settings={settings} />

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
  accent = "#FF9F0A" as Color,
  appearance = "auto",
}: {
  title: string
  hint?: string
  size?: { width: number; height: number }
  accent?: Color
  appearance?: WidgetAppearance
}) {
  const p = buildPalette({ accentColor: accent, widgetAppearance: appearance })
  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 14, leading: 16, bottom: 14, trailing: 16 }}
      frame={{ maxWidth: Infinity, maxHeight: Infinity }}
      widgetBackground={p.bg}
    >
      <HStack alignment="center" spacing={5}>
        <Dot color={p.accent} size={6} />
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
