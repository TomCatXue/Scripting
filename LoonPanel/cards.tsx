// @ts-nocheck
/// <reference path="./global.d.ts" />
import {
  Button,
  Circle,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Text,
  VStack,
} from "scripting"
import { RefreshLoonPanelIntent } from "./app_intents"
import { loonIcon } from "./icon"
import {
  formatBytes,
  flowModeText,
  type LoonPanelData,
} from "./loon_data"
import { formatTime, HIG_FONT, THEME } from "./theme"

function LoonMark({ size = 15 }: { size?: number }) {
  const image = loonIcon()
  if (image) {
    return (
      <Image
        image={image}
        resizable={true}
        scaleToFit={true}
        frame={{ width: size, height: size }}
      />
    )
  }
  return <Image systemName="paperplane.fill" font={size} foregroundStyle={THEME.blue} />
}

function EmptyStateCard({ data }: { data: LoonPanelData }) {
  return (
    <VStack
      alignment="leading"
      spacing={7}
      padding={{ top: 14, bottom: 12, leading: 16, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <HStack spacing={6} alignment="center">
        <LoonMark size={16} />
        <Text font={HIG_FONT.smallTitle} fontWeight="bold" foregroundStyle={THEME.text}>
          Loon
        </Text>
      </HStack>
      <Text font={HIG_FONT.body} foregroundStyle={THEME.text} lineLimit={3}>
        {data.errorText || "请先在设置页配置 Loon MCP"}
      </Text>
      <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={2}>
        在 Loon → AI / MCP 开启本机服务，再填写地址和授权 Key。
      </Text>
    </VStack>
  )
}

function Header({
  data,
  compact = false,
}: {
  data: LoonPanelData
  compact?: boolean
}) {
  const connected = data.connected !== false && data.configured
  return (
    <HStack alignment="center" spacing={compact ? 5 : 6}>
      <LoonMark size={compact ? 14 : 15} />
      <Text font={HIG_FONT.smallTitle} fontWeight="bold" foregroundStyle={THEME.text}>
        Loon
      </Text>
      <HStack spacing={3} alignment="center">
        <Circle
          fill={(connected ? THEME.green : THEME.dim) as any}
          frame={{ width: 5.5, height: 5.5 }}
        />
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {flowModeText(data.flowMode)}
        </Text>
      </HStack>
      <Spacer />
      {data.errorText ? (
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.orange} lineLimit={1}>
          {data.stale ? "缓存" : "失败"}
        </Text>
      ) : null}
      {compact ? null : (
        <Text font={HIG_FONT.subhead} foregroundStyle={THEME.dim} lineLimit={1}>
          {`更新 ${formatTime(data.updatedAt)}`}
        </Text>
      )}
      <Button intent={RefreshLoonPanelIntent(undefined)} buttonStyle="plain">
        <Image systemName="arrow.clockwise" font={HIG_FONT.body} foregroundStyle={THEME.blue} />
      </Button>
    </HStack>
  )
}

function purityPaint(riskValue?: number): any {
  if (riskValue === undefined) return THEME.dim
  if (riskValue > 60) return THEME.red
  if (riskValue > 20) return THEME.orange
  return THEME.green
}

function nodeIp(data: LoonPanelData): string {
  return data.ipInfo?.ip || data.vpnIp || "--"
}

function nodeLocation(data: LoonPanelData): string {
  const info = data.ipInfo
  const location = [info?.country, info?.regionName, info?.city]
    .filter(Boolean)
    .join(" ")
  return location || data.vpnLocation || "--"
}

function IpStrip({ data, compact = false }: { data: LoonPanelData; compact?: boolean }) {
  const info = data.ipInfo
  const purity = info?.purityValue
  const location = nodeLocation(data)
  return (
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Image
        systemName="mappin.and.ellipse"
        font={HIG_FONT.caption}
        foregroundStyle={purityPaint(info?.riskValue)}
      />
      <Text
        font={HIG_FONT.caption}
        fontWeight="semibold"
        foregroundStyle={THEME.text}
        lineLimit={1}
        monospacedDigit
        allowsTightening={true}
        minScaleFactor={0.65}
      >
        {nodeIp(data)}
      </Text>
      {!compact && location !== "--" ? (
        <Text
          font={HIG_FONT.caption}
          foregroundStyle={THEME.dim}
          lineLimit={1}
          allowsTightening={true}
          minScaleFactor={0.65}
        >
          {location}
        </Text>
      ) : null}
      <Spacer />
      <Text
        font={HIG_FONT.caption}
        fontWeight="semibold"
        foregroundStyle={purityPaint(info?.riskValue)}
        lineLimit={1}
      >
        {purity === undefined ? "纯净度 --" : `纯净度 ${purity}%`}
      </Text>
    </HStack>
  )
}

function Metric({
  label,
  value,
  icon,
  accent,
  compact = false,
}: {
  label: string
  value: string
  icon: string
  accent: any
  compact?: boolean
}) {
  return (
    <VStack alignment="leading" spacing={compact ? 2 : 3} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={4} alignment="center">
        <Image
          systemName={icon}
          font={compact ? HIG_FONT.smallTitle : HIG_FONT.smallTitle}
          foregroundStyle={accent}
        />
        <Text font={compact ? HIG_FONT.caption : HIG_FONT.body} foregroundStyle={THEME.muted}>
          {label}
        </Text>
      </HStack>
      <Text
        font={compact ? 22 : HIG_FONT.statLarge}
        fontWeight="bold"
        foregroundStyle={THEME.text}
        monospacedDigit
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.62}
      >
        {value}
      </Text>
    </VStack>
  )
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <VStack alignment="center" spacing={3} frame={{ maxWidth: "infinity", alignment: "center" }}>
      <HStack spacing={3} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Image systemName={icon} font={HIG_FONT.caption} foregroundStyle={THEME.blue} />
        <Text
          font={HIG_FONT.caption}
          foregroundStyle={THEME.dim}
          lineLimit={1}
          allowsTightening={true}
          minScaleFactor={0.7}
        >
          {label}
        </Text>
      </HStack>
      <Text
        font={HIG_FONT.statMedium}
        fontWeight="bold"
        foregroundStyle={THEME.text}
        monospacedDigit
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.65}
        frame={{ maxWidth: "infinity", alignment: "center" }}
      >
        {value}
      </Text>
    </VStack>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text font={HIG_FONT.body} foregroundStyle={THEME.dim} frame={{ width: 68 }}>
        {label}
      </Text>
      <Text
        font={HIG_FONT.body}
        foregroundStyle={THEME.text}
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.7}
      >
        {value}
      </Text>
      <Spacer />
    </HStack>
  )
}

function StatsRow({ data }: { data: LoonPanelData }) {
  return (
    <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
      <Stat icon="globe" label="会话总量" value={formatBytes(data.totalBytes)} />
      <Stat icon="arrow.triangle.branch" label="代理流量" value={formatBytes(data.proxyBytes)} />
      <Stat icon="arrow.left.arrow.right" label="直连流量" value={formatBytes(data.directBytes)} />
      <Stat
        icon="link"
        label="连接数"
        value={data.connections.total !== undefined ? String(data.connections.total) : "--"}
      />
    </HStack>
  )
}

function CenterMetric({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: string
  icon: string
  accent: any
}) {
  return (
    <VStack alignment="center" spacing={3} frame={{ maxWidth: "infinity", alignment: "center" }}>
      <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Image systemName={icon} font={HIG_FONT.smallTitle} foregroundStyle={accent} />
        <Text font={HIG_FONT.body} foregroundStyle={THEME.muted}>
          {label}
        </Text>
      </HStack>
      <Text
        font={HIG_FONT.statLarge}
        fontWeight="bold"
        foregroundStyle={THEME.text}
        monospacedDigit
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.62}
        frame={{ maxWidth: "infinity", alignment: "center" }}
      >
        {value}
      </Text>
    </VStack>
  )
}

function LargeStatTile({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <VStack
      alignment="center"
      spacing={5}
      padding={{ vertical: 10, horizontal: 8 }}
      frame={{ maxWidth: "infinity", alignment: "center" }}
      background={{
        style: THEME.fill,
        shape: { type: "rect", cornerRadius: 14, style: "continuous" },
      }}
    >
      <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Image systemName={icon} font={HIG_FONT.caption} foregroundStyle={THEME.blue} />
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {label}
        </Text>
      </HStack>
      <Text
        font={HIG_FONT.statLarge}
        fontWeight="bold"
        foregroundStyle={THEME.text}
        monospacedDigit
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.62}
        frame={{ maxWidth: "infinity", alignment: "center" }}
      >
        {value}
      </Text>
    </VStack>
  )
}

function CenteredNodeStrip({
  data,
  compact = false,
}: {
  data: LoonPanelData
  compact?: boolean
}) {
  const info = data.ipInfo
  const purity = info?.purityValue
  const location = nodeLocation(data)
  if (compact) {
    return (
      <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Image
          systemName="mappin.and.ellipse"
          font={HIG_FONT.caption}
          foregroundStyle={purityPaint(info?.riskValue)}
        />
        <Text
          font={HIG_FONT.caption}
          fontWeight="semibold"
          foregroundStyle={THEME.text}
          lineLimit={1}
          monospacedDigit
        >
          {nodeIp(data)}
        </Text>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim}>
          {"·"}
        </Text>
        <Text
          font={HIG_FONT.caption}
          fontWeight="semibold"
          foregroundStyle={purityPaint(info?.riskValue)}
          lineLimit={1}
        >
          {purity === undefined ? "纯净度 --" : `纯净度 ${purity}%`}
        </Text>
      </HStack>
    )
  }
  return (
    <VStack
      alignment="center"
      spacing={4}
      padding={{ horizontal: 12, vertical: 10 }}
      frame={{ maxWidth: "infinity", alignment: "center" }}
      background={{
        style: THEME.fill,
        shape: { type: "rect", cornerRadius: 14, style: "continuous" },
      }}
    >
      <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Image
          systemName="mappin.and.ellipse"
          font={HIG_FONT.body}
          foregroundStyle={purityPaint(info?.riskValue)}
        />
        <Text
          font={16}
          fontWeight="bold"
          foregroundStyle={THEME.text}
          monospacedDigit
          lineLimit={1}
          allowsTightening={true}
          minScaleFactor={0.65}
        >
          {nodeIp(data)}
        </Text>
      </HStack>
      <Text
        font={11}
        foregroundStyle={THEME.dim}
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.7}
      >
        {[location, info?.isp].filter((item) => item && item !== "--").join(" · ") || "--"}
      </Text>
      <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Text
          font={10}
          fontWeight="semibold"
          foregroundStyle={purityPaint(info?.riskValue)}
        >
          {purity === undefined ? "纯净度 --" : `纯净度 ${purity}%`}
        </Text>
        {info ? (
          <>
            <Text font={10} foregroundStyle={THEME.dim}>{"·"}</Text>
            <Text font={10} foregroundStyle={THEME.dim}>{info.isNative}</Text>
            <Text font={10} foregroundStyle={THEME.dim}>{"·"}</Text>
            <Text font={10} foregroundStyle={THEME.dim}>{info.isHomeBroadband}</Text>
          </>
        ) : null}
      </HStack>
    </VStack>
  )
}

export function LoonSmallCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />
  return (
    <VStack
      alignment="leading"
      spacing={6}
      padding={{ top: 12, bottom: 10, leading: 12, trailing: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} compact />
      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <CenterMetric
          label="下行"
          value={formatBytes(data.downloadBytes)}
          icon="arrow.down.circle.fill"
          accent={THEME.green}
        />
        <RoundedRectangle
          cornerRadius={1}
          fill={THEME.borderSolid as any}
          frame={{ width: 1, height: 34 }}
        />
        <VStack padding={{ leading: 8 }} frame={{ maxWidth: "infinity", alignment: "center" }}>
          <CenterMetric
            label="上行"
            value={formatBytes(data.uploadBytes)}
            icon="arrow.up.circle.fill"
            accent={THEME.orange}
          />
        </VStack>
      </HStack>
      <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity", alignment: "center" }}>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {`总量 ${formatBytes(data.totalBytes)}`}
        </Text>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim}>
          {"·"}
        </Text>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {data.connections.total !== undefined ? `${data.connections.total} 连接` : "本次会话"}
        </Text>
      </HStack>
      <CenteredNodeStrip data={data} compact />
    </VStack>
  )
}

export function LoonMediumCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />
  return (
    <VStack
      alignment="leading"
      spacing={7}
      padding={{ top: 12, bottom: 10, leading: 16, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} />

      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <Metric
          label="本次下行"
          value={formatBytes(data.downloadBytes)}
          icon="arrow.down.circle.fill"
          accent={THEME.green}
        />
        <RoundedRectangle
          cornerRadius={1}
          fill={THEME.borderSolid as any}
          frame={{ width: 1, height: 38 }}
        />
        <VStack padding={{ leading: 14 }} frame={{ maxWidth: "infinity" }}>
          <Metric
            label="本次上行"
            value={formatBytes(data.uploadBytes)}
            icon="arrow.up.circle.fill"
            accent={THEME.orange}
          />
        </VStack>
      </HStack>

      <StatsRow data={data} />
      <IpStrip data={data} />
    </VStack>
  )
}

export function LoonLargeCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />
  return (
    <VStack
      alignment="leading"
      spacing={8}
      padding={{ top: 14, bottom: 12, leading: 16, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} />

      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <CenterMetric
          label="本次下行"
          value={formatBytes(data.downloadBytes)}
          icon="arrow.down.circle.fill"
          accent={THEME.green}
        />
        <RoundedRectangle
          cornerRadius={1}
          fill={THEME.borderSolid as any}
          frame={{ width: 1, height: 42 }}
        />
        <VStack padding={{ leading: 14 }} frame={{ maxWidth: "infinity", alignment: "center" }}>
          <CenterMetric
            label="本次上行"
            value={formatBytes(data.uploadBytes)}
            icon="arrow.up.circle.fill"
            accent={THEME.orange}
          />
        </VStack>
      </HStack>

      <VStack alignment="center" spacing={8} frame={{ maxWidth: "infinity", alignment: "center" }}>
        <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
          <LargeStatTile
            icon="globe"
            label="会话总量"
            value={formatBytes(data.totalBytes)}
          />
          <LargeStatTile
            icon="arrow.triangle.branch"
            label="代理流量"
            value={formatBytes(data.proxyBytes)}
          />
        </HStack>
        <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
          <LargeStatTile
            icon="arrow.left.arrow.right"
            label="直连流量"
            value={formatBytes(data.directBytes)}
          />
          <LargeStatTile
            icon="link"
            label="连接数"
            value={data.connections.total !== undefined ? String(data.connections.total) : "--"}
          />
        </HStack>
      </VStack>

      <CenteredNodeStrip data={data} />
    </VStack>
  )
}
