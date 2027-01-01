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
  formatDuration,
  flowModeText,
  proxyModeText,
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
  return (
    <Image
      systemName="paperplane.fill"
      font={size}
      foregroundStyle={THEME.blue}
    />
  )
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
          Loon 流量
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
      <LoonMark size={compact ? 14 : 16} />
      <Text
        font={compact ? HIG_FONT.smallTitle : HIG_FONT.title}
        fontWeight="bold"
        foregroundStyle={THEME.text}
      >
        {compact ? "Loon" : "Loon 流量"}
      </Text>
      <HStack spacing={3} alignment="center">
        <Circle
          fill={(connected ? THEME.green : THEME.dim) as any}
          frame={{ width: 5.5, height: 5.5 }}
        />
        <Text
          font={HIG_FONT.caption}
          foregroundStyle={THEME.dim}
          lineLimit={1}
        >
          {flowModeText(data.flowMode)}
        </Text>
      </HStack>
      <Spacer />
      {data.errorText ? (
        <Text
          font={HIG_FONT.caption}
          foregroundStyle={THEME.orange}
          lineLimit={1}
        >
          {data.stale ? "缓存" : "失败"}
        </Text>
      ) : null}
      {compact ? null : (
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {`更新 ${formatTime(data.updatedAt)}`}
        </Text>
      )}
      <Button intent={RefreshLoonPanelIntent(undefined)} buttonStyle="plain">
        <Image
          systemName="arrow.clockwise"
          font={HIG_FONT.body}
          foregroundStyle={THEME.blue}
        />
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

function IpStrip({
  data,
  compact = false,
}: {
  data: LoonPanelData
  compact?: boolean
}) {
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
  accent,
  compact = false,
}: {
  label: string
  value: string
  accent: any
  compact?: boolean
}) {
  return (
    <VStack alignment="leading" spacing={compact ? 2 : 3} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={4} alignment="center">
        <Circle fill={accent} frame={{ width: 6, height: 6 }} />
        <Text font={compact ? HIG_FONT.caption : HIG_FONT.body} foregroundStyle={THEME.muted}>
          {label}
        </Text>
      </HStack>
      <Text
        font={compact ? 22 : 28}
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
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
      <Text
        font={HIG_FONT.caption}
        foregroundStyle={THEME.dim}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {label}
      </Text>
      <Text
        font={HIG_FONT.statMedium}
        fontWeight="bold"
        foregroundStyle={THEME.text}
        monospacedDigit
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.65}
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

function Footer({
  data,
}: {
  data: LoonPanelData
}) {
  const mode = flowModeText(data.flowMode)
  const proxy = proxyModeText(data.proxyMode)
  return (
    <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
      <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
        {`${mode} · ${proxy}`}
      </Text>
      <Spacer />
      <Text
        font={HIG_FONT.caption}
        foregroundStyle={THEME.dim}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {`运行 ${formatDuration(data.uptimeSeconds)}`}
      </Text>
    </HStack>
  )
}

export function LoonSmallCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />

  return (
    <VStack
      alignment="leading"
      spacing={4}
      padding={{ top: 11, bottom: 9, leading: 14, trailing: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} compact />
      <IpStrip data={data} compact />
      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <Metric
          label="下行"
          value={formatBytes(data.downloadBytes)}
          accent={THEME.green}
          compact
        />
        <VStack padding={{ leading: 10 }} frame={{ maxWidth: "infinity" }}>
          <Metric
            label="上行"
            value={formatBytes(data.uploadBytes)}
            accent={THEME.orange}
            compact
          />
        </VStack>
      </HStack>
      <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {`总量 ${formatBytes(data.totalBytes)}`}
        </Text>
        <Spacer />
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {data.connections.total !== undefined
            ? `${data.connections.total} 连接`
            : "本次会话"}
        </Text>
      </HStack>
      <Text
        font={HIG_FONT.caption}
        foregroundStyle={data.errorText ? THEME.orange : THEME.dim}
        lineLimit={1}
      >
        {data.errorText || `更新 ${formatTime(data.updatedAt)}`}
      </Text>
    </VStack>
  )
}

export function LoonMediumCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />

  return (
    <VStack
      alignment="leading"
      spacing={5}
      padding={{ top: 10, bottom: 8, leading: 16, trailing: 16 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} />
      <IpStrip data={data} />

      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <Metric
          label="本次下行"
          value={formatBytes(data.downloadBytes)}
          accent={THEME.green}
        />
        <RoundedRectangle
          cornerRadius={1}
          fill={THEME.borderSolid as any}
          frame={{ width: 1, height: 34 }}
        />
        <VStack padding={{ leading: 14 }} frame={{ maxWidth: "infinity" }}>
          <Metric
            label="本次上行"
            value={formatBytes(data.uploadBytes)}
            accent={THEME.orange}
          />
        </VStack>
      </HStack>

      <HStack alignment="top" spacing={6} frame={{ maxWidth: "infinity" }}>
        <Stat label="会话总量" value={formatBytes(data.totalBytes)} />
        <Stat label="代理流量" value={formatBytes(data.proxyBytes)} />
        <Stat label="直连流量" value={formatBytes(data.directBytes)} />
        <Stat
          label="连接数"
          value={data.connections.total !== undefined ? String(data.connections.total) : "--"}
        />
      </HStack>

      <Footer data={data} />
    </VStack>
  )
}

export function LoonLargeCard({ data }: { data: LoonPanelData }) {
  if (!data.configured) return <EmptyStateCard data={data} />

  return (
    <VStack
      alignment="leading"
      spacing={9}
      padding={{ top: 14, bottom: 12, leading: 18, trailing: 18 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} />
      <IpStrip data={data} />

      <HStack alignment="center" spacing={0} frame={{ maxWidth: "infinity" }}>
        <Metric
          label="本次下行"
          value={formatBytes(data.downloadBytes)}
          accent={THEME.green}
        />
        <RoundedRectangle
          cornerRadius={1}
          fill={THEME.borderSolid as any}
          frame={{ width: 1, height: 42 }}
        />
        <VStack padding={{ leading: 16 }} frame={{ maxWidth: "infinity" }}>
          <Metric
            label="本次上行"
            value={formatBytes(data.uploadBytes)}
            accent={THEME.orange}
          />
        </VStack>
      </HStack>

      <HStack alignment="top" spacing={8} frame={{ maxWidth: "infinity" }}>
        <Stat label="会话总量" value={formatBytes(data.totalBytes)} />
        <Stat label="代理流量" value={formatBytes(data.proxyBytes)} />
        <Stat label="直连流量" value={formatBytes(data.directBytes)} />
        <Stat
          label="连接数"
          value={data.connections.total !== undefined ? String(data.connections.total) : "--"}
        />
      </HStack>

      <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity" }}>
        <InfoRow label="出口 IP" value={nodeIp(data)} />
        <InfoRow label="归属地" value={nodeLocation(data)} />
        <InfoRow
          label="运营商"
          value={
            data.ipInfo
              ? [data.ipInfo.isp, data.ipInfo.as].filter(Boolean).join(" · ") || "--"
              : "--"
          }
        />
        <InfoRow
          label="纯净度"
          value={
            data.ipInfo
              ? `${data.ipInfo.purityValue}% · ${data.ipInfo.isNative} · ${data.ipInfo.isHomeBroadband}`
              : "--"
          }
        />
        <InfoRow label="检测方式" value={data.ipInfo?.vpnMethod || "--"} />
        <InfoRow label="Loon 配置" value={data.activeProfile || "--"} />
        <InfoRow label="代理模式" value={proxyModeText(data.proxyMode)} />
        <InfoRow label="运行时长" value={formatDuration(data.uptimeSeconds)} />
      </VStack>

      <Footer data={data} />
    </VStack>
  )
}
