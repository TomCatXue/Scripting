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
import {
  formatBytes,
  formatDuration,
  flowModeText,
  proxyModeText,
  type LoonPanelData,
} from "./loon_data"
import { formatTime, HIG_FONT, THEME } from "./theme"

function LoonMark({ size = 15 }: { size?: number }) {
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
        font={compact ? 24 : HIG_FONT.mediumHero}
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
      spacing={5}
      padding={{ top: 12, bottom: 10, leading: 14, trailing: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Header data={data} compact />
      <Metric
        label="本次下行"
        value={formatBytes(data.downloadBytes)}
        accent={THEME.green}
        compact
      />
      <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Text font={HIG_FONT.caption} foregroundStyle={THEME.dim} lineLimit={1}>
          {`上行 ${formatBytes(data.uploadBytes)}`}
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
        {data.errorText
          ? data.errorText
          : `总量 ${formatBytes(data.totalBytes)}`}
      </Text>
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
        <InfoRow label="代理模式" value={proxyModeText(data.proxyMode)} />
        <InfoRow label="当前配置" value={data.activeProfile || "--"} />
        <InfoRow label="全局策略" value={data.globalPolicy || "--"} />
        <InfoRow label="会话开始" value={data.startedAt ? formatTime(data.startedAt) : "--"} />
        <InfoRow label="运行时长" value={formatDuration(data.uptimeSeconds)} />
        <InfoRow label="Loon 版本" value={data.version || "--"} />
      </VStack>

      <Footer data={data} />
    </VStack>
  )
}
