// @ts-nocheck
/// <reference path="./global.d.ts" />
import {
  Button,
  Divider,
  HStack,
  Image,
  Navigation,
  NavigationStack,
  Picker,
  RoundedRectangle,
  ScrollView,
  Script,
  SecureField,
  Spacer,
  Text,
  TextField,
  VStack,
  Widget,
  ZStack,
  useState,
} from "scripting"
import { LoonLargeCard, LoonMediumCard, LoonSmallCard } from "./cards"
import { loonIcon } from "./icon"
import {
  clearLoonCache,
  DEFAULT_LOON_DATA,
  fetchLoonSnapshot,
  formatBytes,
  getLoonData,
  loadMcpConfig,
  saveMcpConfig,
  testMcpConnection,
  type LoonPanelData,
} from "./loon_data"
import { THEME, formatTime } from "./theme"

const RR = (radius: number) => ({
  type: "rect" as const,
  cornerRadius: radius,
  style: "continuous" as const,
})

const BLUE = "#2F7BF6" as any
const GREEN = "#34A853" as any
const ORANGE = "#F08A2E" as any
const PURPLE = "#6B5BD2" as any
const GRAY = "#8E8E93" as any
const PREVIEW_GUARD_KEY = "loon_panel_preview_guard_v1"

function LoonLogo({ size = 34 }: { size?: number }) {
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

function purityPaint(riskValue?: number): any {
  if (riskValue === undefined) return THEME.dim
  if (riskValue > 60) return THEME.red
  if (riskValue > 20) return THEME.orange
  return THEME.green
}

function nodeLocation(data?: LoonPanelData): string {
  const info = data?.ipInfo
  const location = [info?.country, info?.regionName, info?.city]
    .filter(Boolean)
    .join(" ")
  return location || data?.vpnLocation || "--"
}

function Card({
  children,
  spacing = 0,
  padding = { horizontal: 16, vertical: 14 },
}: {
  children: any
  spacing?: number
  padding?: any
}) {
  return (
    <VStack
      alignment="leading"
      spacing={spacing}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      padding={padding}
      background={{ style: THEME.surface, shape: RR(22) }}
      clipShape={RR(22)}
    >
      {children}
    </VStack>
  )
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text font={13} fontWeight="semibold" foregroundStyle={THEME.dim}>
      {children}
    </Text>
  )
}

function IconTile({
  icon,
  color,
  size = 30,
}: {
  icon: string
  color: any
  size?: number
}) {
  return (
    <VStack
      alignment="center"
      frame={{ width: size, height: size }}
      background={{ style: color, shape: RR(size * 0.3) }}
    >
      <Image systemName={icon} font={size * 0.5} foregroundStyle="#FFFFFF" />
    </VStack>
  )
}

function FieldRow({
  icon,
  label,
  value,
  onChanged,
  prompt,
  secure = false,
}: {
  icon: string
  label: string
  value: string
  onChanged: (value: string) => void
  prompt: string
  secure?: boolean
}) {
  return (
    <HStack spacing={10} frame={{ maxWidth: "infinity" }} padding={{ vertical: 6 }}>
      <IconTile icon={icon} color={BLUE} />
      <Text font={15} foregroundStyle={THEME.text}>
        {label}
      </Text>
      <Spacer />
      {secure ? (
        <SecureField
          title=""
          prompt={prompt}
          value={value}
          onChanged={onChanged}
          multilineTextAlignment="trailing"
          frame={{ maxWidth: 190 }}
        />
      ) : (
        <TextField
          title=""
          prompt={prompt}
          value={value}
          onChanged={onChanged}
          multilineTextAlignment="trailing"
          frame={{ maxWidth: 190 }}
        />
      )}
    </HStack>
  )
}

function InfoRow({
  icon,
  label,
  value,
  color,
}: {
  icon?: string
  label: string
  value: string
  color?: any
}) {
  return (
    <HStack spacing={10} padding={{ vertical: 7 }} frame={{ maxWidth: "infinity" }}>
      {icon ? (
        <Image systemName={icon} font={13} foregroundStyle={color || THEME.dim} />
      ) : null}
      <Text font={13} foregroundStyle={THEME.dim} frame={{ width: 62 }}>
        {label}
      </Text>
      <Text
        font={14}
        fontWeight="medium"
        foregroundStyle={color || THEME.text}
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.68}
        frame={{ maxWidth: "infinity", alignment: "trailing" }}
      >
        {value}
      </Text>
    </HStack>
  )
}

function ActionRow({
  icon,
  color,
  title,
  value,
  onTap,
}: {
  icon: string
  color: any
  title: string
  value?: string
  onTap: () => void
}) {
  return (
    <Button action={onTap} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
      <HStack spacing={12} padding={{ vertical: 8 }} frame={{ maxWidth: "infinity" }}>
        <IconTile icon={icon} color={color} />
        <Text font={15} foregroundStyle={THEME.text}>
          {title}
        </Text>
        <Spacer />
        {value ? (
          <Text font={13} foregroundStyle={THEME.dim}>
            {value}
          </Text>
        ) : null}
        <Image systemName="chevron.right" font={12} foregroundStyle={THEME.dim} />
      </HStack>
    </Button>
  )
}

function OverviewCard({ data }: { data?: LoonPanelData }) {
  const info = data?.ipInfo
  const connected = data?.configured && !data.errorText
  return (
    <Card spacing={12}>
      <HStack spacing={12} alignment="center">
        <VStack
          alignment="center"
          frame={{ width: 54, height: 54 }}
          background={{ style: THEME.fill, shape: RR(16) }}
        >
          <LoonLogo size={38} />
        </VStack>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={19} fontWeight="bold" foregroundStyle={THEME.text}>
            Loon 流量
          </Text>
          <HStack spacing={5} alignment="center">
            <Image
              systemName={connected ? "checkmark.circle.fill" : "exclamationmark.circle.fill"}
              font={12}
              foregroundStyle={connected ? THEME.green : THEME.orange}
            />
            <Text font={12} foregroundStyle={connected ? THEME.green : THEME.orange} lineLimit={1}>
              {connected ? "本机 MCP 已连接" : data?.errorText || "等待连接"}
            </Text>
          </HStack>
        </VStack>
        <Text font={11} foregroundStyle={THEME.dim}>
          {data?.version ? `v${data.version}` : "--"}
        </Text>
      </HStack>

      <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
          <Text font={11} foregroundStyle={THEME.dim}>本次下行</Text>
          <Text font={25} fontWeight="bold" foregroundStyle={THEME.text} monospacedDigit lineLimit={1}>
            {formatBytes(data?.downloadBytes)}
          </Text>
        </VStack>
        <VStack
          alignment="leading"
          spacing={2}
          padding={{ leading: 18 }}
          frame={{ maxWidth: "infinity" }}
        >
          <Text font={11} foregroundStyle={THEME.dim}>本次上行</Text>
          <Text font={25} fontWeight="bold" foregroundStyle={THEME.text} monospacedDigit lineLimit={1}>
            {formatBytes(data?.uploadBytes)}
          </Text>
        </VStack>
      </HStack>

      <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
        <Image
          systemName="mappin.and.ellipse"
          font={12}
          foregroundStyle={purityPaint(info?.riskValue)}
        />
        <Text
          font={12}
          fontWeight="semibold"
          foregroundStyle={THEME.text}
          lineLimit={1}
          allowsTightening={true}
          minScaleFactor={0.65}
        >
          {info?.ip || data?.vpnIp || "--"}
        </Text>
        <Text
          font={11}
          foregroundStyle={THEME.dim}
          lineLimit={1}
          allowsTightening={true}
          minScaleFactor={0.65}
        >
          {nodeLocation(data)}
        </Text>
        <Spacer />
        <Text
          font={11}
          fontWeight="semibold"
          foregroundStyle={purityPaint(info?.riskValue)}
          lineLimit={1}
          minScaleFactor={0.75}
        >
          {info ? `纯净度 ${info.purityValue}%` : "纯净度 --"}
        </Text>
      </HStack>
    </Card>
  )
}

function PreviewCard({
  data,
  family,
  onFamily,
  onNativePreview,
}: {
  data: LoonPanelData
  family: "small" | "medium" | "large"
  onFamily: (family: "small" | "medium" | "large") => void
  onNativePreview: () => void
}) {
  const box =
    family === "small"
      ? { w: 158, h: 158 }
      : family === "medium"
        ? { w: 338, h: 158 }
        : { w: 338, h: 354 }
  return (
    <Card spacing={12}>
      <HStack alignment="center">
        <Text font={15} fontWeight="semibold" foregroundStyle={THEME.text}>
          小组件预览
        </Text>
        <Spacer />
        <Text font={11} foregroundStyle={THEME.dim}>
          与桌面样式同源
        </Text>
      </HStack>
      <Picker
        label={<Text font={13}>尺寸</Text>}
        value={family}
        onChanged={(value: string) => onFamily(value as any)}
        pickerStyle="segmented"
      >
        <Text tag="small">小号</Text>
        <Text tag="medium">中号</Text>
        <Text tag="large">大号</Text>
      </Picker>
      <VStack frame={{ maxWidth: "infinity", alignment: "center" }} padding={{ top: 6 }}>
        <VStack
          frame={{ width: box.w, height: box.h }}
          background={{ style: THEME.cardBg, shape: RR(24) }}
          clipShape={RR(24)}
          overlay={
            <RoundedRectangle
              cornerRadius={24}
              style="continuous"
              stroke={{
                shapeStyle: THEME.separator,
                strokeStyle: { lineWidth: 1 },
              }}
            />
          }
        >
          {family === "small" ? (
            <LoonSmallCard data={data} />
          ) : family === "medium" ? (
            <LoonMediumCard data={data} />
          ) : (
            <LoonLargeCard data={data} />
          )}
        </VStack>
      </VStack>
      <Button title="打开系统预览" buttonStyle="bordered" action={onNativePreview} />
    </Card>
  )
}

function ConfigView() {
  const initial = loadMcpConfig()
  const [endpoint, setEndpoint] = useState(initial.endpoint)
  const [token, setToken] = useState(initial.token)
  const [snapshot, setSnapshot] = useState<LoonPanelData | null>(getLoonData())
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  const [previewFamily, setPreviewFamily] = useState<"small" | "medium" | "large">("medium")

  const persist = (patch: { endpoint?: string; token?: string } = {}) =>
    saveMcpConfig(patch.endpoint ?? endpoint, patch.token ?? token)

  const setPreviewGuard = (on: boolean) => {
    try {
      if (on) {
        const guard = { at: Date.now() }
        Storage.set(PREVIEW_GUARD_KEY, guard, { shared: true })
        Storage.set(PREVIEW_GUARD_KEY, guard)
      } else {
        Storage.remove(PREVIEW_GUARD_KEY, { shared: true })
        Storage.remove(PREVIEW_GUARD_KEY)
      }
    } catch {}
  }

  const test = async () => {
    persist()
    setBusy(true)
    setStatus("测试中…")
    try {
      const result = await testMcpConnection(endpoint, token)
      if (result.ok) {
        const fresh = await fetchLoonSnapshot(true)
        setSnapshot(fresh)
        setStatus(`✓ ${result.message}`)
      } else {
        setStatus(`✗ ${result.message}`)
      }
    } finally {
      setBusy(false)
    }
  }

  const refresh = async () => {
    persist()
    setBusy(true)
    setStatus("正在刷新…")
    try {
      const fresh = await fetchLoonSnapshot(true)
      setSnapshot(fresh)
      await Widget.reloadAll()
      setStatus(fresh.errorText ? `✗ ${fresh.errorText}` : "✓ 已刷新全部组件")
    } finally {
      setBusy(false)
    }
  }

  const preview = async (family: "small" | "medium" | "large") => {
    persist()
    setPreviewGuard(true)
    try {
      await Widget.preview({
        family:
          family === "small"
            ? "systemSmall"
            : family === "medium"
              ? "systemMedium"
              : "systemLarge",
      })
    } catch (error) {
      setStatus(`✗ 预览失败：${String(error)}`)
    } finally {
      setPreviewGuard(false)
    }
  }

  const info = snapshot?.ipInfo
  const previewData = snapshot || DEFAULT_LOON_DATA

  return (
    <NavigationStack>
      <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background={THEME.pageBg}
          ignoresSafeArea
        />
        <ScrollView
          navigationTitle="Loon 流量监控"
          navigationBarTitleDisplayMode="large"
          scrollIndicator="never"
        >
          <VStack
            alignment="leading"
            spacing={18}
            padding={{ top: 6, bottom: 40, leading: 16, trailing: 16 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
          >
            <OverviewCard data={snapshot || undefined} />

            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <SectionLabel>连接</SectionLabel>
              <Card>
                <FieldRow
                  icon="link"
                  label="MCP 地址"
                  value={endpoint}
                  onChanged={(value) => {
                    setEndpoint(value)
                    persist({ endpoint: value })
                  }}
                  prompt="http://127.0.0.1:9270/mcp"
                />
                <VStack padding={{ leading: 40 }}>
                  <Divider />
                </VStack>
                <FieldRow
                  icon="key.fill"
                  label="授权 Key"
                  value={token}
                  secure={true}
                  onChanged={(value) => {
                    setToken(value)
                    persist({ token: value })
                  }}
                  prompt="粘贴 Loon 授权 Key"
                />
                <HStack spacing={10} padding={{ top: 8 }}>
                  <Button title="测试连接" action={test} disabled={busy} />
                  <Button title="立即刷新" action={refresh} disabled={busy} />
                </HStack>
                {status ? (
                  <Text
                    font={11}
                    lineLimit={4}
                    padding={{ top: 8 }}
                    foregroundStyle={status.startsWith("✓") ? THEME.green : THEME.red}
                  >
                    {status}
                  </Text>
                ) : null}
              </Card>
              <Text font={11} foregroundStyle={THEME.dim}>
                在 Loon → AI / MCP 开启本机服务，默认端口 9270；授权 Key 只保存在钥匙串。
              </Text>
            </VStack>

            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <SectionLabel>小组件预览</SectionLabel>
              <PreviewCard
                data={previewData}
                family={previewFamily}
                onFamily={setPreviewFamily}
                onNativePreview={() => preview(previewFamily)}
              />
            </VStack>

            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <SectionLabel>节点与纯净度</SectionLabel>
              <Card>
                <InfoRow
                  icon="mappin.and.ellipse"
                  label="出口 IP"
                  value={info?.ip || snapshot?.vpnIp || "--"}
                  color={purityPaint(info?.riskValue)}
                />
                <InfoRow icon="location" label="归属地" value={nodeLocation(snapshot || undefined)} />
                <InfoRow icon="wifi" label="运营商" value={info?.isp || "--"} />
                <InfoRow icon="network" label="AS 网络" value={info?.as || "--"} />
                <InfoRow
                  icon="sparkles"
                  label="纯净度"
                  value={info ? `${info.purityValue}% · 风险 ${info.riskValue}%` : "--"}
                  color={purityPaint(info?.riskValue)}
                />
                <InfoRow
                  icon="house"
                  label="网络特征"
                  value={info ? `${info.isNative} · ${info.isHomeBroadband}` : "--"}
                />
                <InfoRow icon="waveform.path.ecg" label="检测方式" value={info?.vpnMethod || "--"} />
                <InfoRow icon="arrow.triangle.branch" label="节点/策略" value={snapshot?.nodeName || snapshot?.globalPolicy || "--"} />
                <InfoRow icon="doc.text" label="当前配置" value={snapshot?.activeProfile || "--"} />
              </Card>
              <Text font={11} foregroundStyle={THEME.dim}>
                出口 IP 与纯净度来自独立公共检测源并单独缓存；纯净度是本地风险模型换算值，不代表机场官方评级。
              </Text>
            </VStack>

            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <SectionLabel>维护</SectionLabel>
              <Card spacing={0} padding={{ horizontal: 16, vertical: 6 }}>
                <ActionRow
                  icon="arrow.clockwise"
                  color={GREEN}
                  title="立即刷新"
                  value={`更新 ${formatTime(snapshot?.updatedAt)}`}
                  onTap={() => void refresh()}
                />
                <VStack padding={{ leading: 42 }}>
                  <Divider />
                </VStack>
                <ActionRow
                  icon="trash.fill"
                  color={GRAY}
                  title="清除缓存"
                  onTap={() => {
                    clearLoonCache()
                    setSnapshot(null)
                    setStatus("已清除缓存")
                    void Widget.reloadAll()
                  }}
                />
              </Card>
            </VStack>

            <VStack spacing={5} frame={{ maxWidth: "infinity", alignment: "center" }} padding={{ top: 6 }}>
              <Text font={11} foregroundStyle={THEME.dim}>
                LoonPanel 1.1.0 · 本机 MCP 与独立 IP 检测
              </Text>
              <Text font={11} foregroundStyle={THEME.dim}>
                当前下行/上行是 VPN 会话流量，重连后归零；不读取机场套餐额度。
              </Text>
            </VStack>
          </VStack>
        </ScrollView>
      </ZStack>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present({ element: <ConfigView /> })
  Script.exit()
}

run()
