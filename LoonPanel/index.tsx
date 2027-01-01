// @ts-nocheck
/// <reference path="./global.d.ts" />
import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Script,
  Section,
  SecureField,
  Spacer,
  Text,
  TextField,
  VStack,
  Widget,
  useState,
} from "scripting"
import { loonIcon } from "./icon"
import {
  clearLoonCache,
  fetchLoonSnapshot,
  formatBytes,
  getLoonData,
  loadMcpConfig,
  saveMcpConfig,
  testMcpConnection,
  type LoonPanelData,
} from "./loon_data"
import { THEME, formatTime, HIG_FONT } from "./theme"

const PREVIEW_GUARD_KEY = "loon_panel_preview_guard_v1"

function LoonLogo({ size = 26 }: { size?: number }) {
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

function DetailRow({ label, value, color }: { label: string; value: string; color?: any }) {
  return (
    <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
      <Text font={12} foregroundStyle={THEME.dim} frame={{ width: 66 }}>
        {label}
      </Text>
      <Text
        font={12}
        fontWeight="medium"
        foregroundStyle={color || THEME.text}
        lineLimit={1}
        allowsTightening={true}
        minScaleFactor={0.68}
      >
        {value}
      </Text>
      <Spacer />
    </HStack>
  )
}

function Overview({ data }: { data?: LoonPanelData }) {
  const info = data?.ipInfo
  const connected = data?.configured && data.connected !== false && !data.errorText
  return (
    <VStack alignment="leading" spacing={7} padding={{ vertical: 4 }} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={8} alignment="center">
        <LoonLogo size={24} />
        <VStack alignment="leading" spacing={1}>
          <Text font={15} fontWeight="bold" foregroundStyle={THEME.text}>
            Loon 流量监控
          </Text>
          <Text font={10} foregroundStyle={connected ? THEME.green : THEME.orange}>
            {connected ? "本机 MCP 已连接" : data?.errorText || "等待连接"}
          </Text>
        </VStack>
        <Spacer />
        <Text font={10} foregroundStyle={THEME.dim}>
          {data?.version ? `v${data.version}` : "--"}
        </Text>
      </HStack>

      <HStack spacing={10} alignment="center" frame={{ maxWidth: "infinity" }}>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
          <Text font={10} foregroundStyle={THEME.dim}>本次下行</Text>
          <Text font={19} fontWeight="bold" foregroundStyle={THEME.text} monospacedDigit>
            {formatBytes(data?.downloadBytes)}
          </Text>
        </VStack>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
          <Text font={10} foregroundStyle={THEME.dim}>本次上行</Text>
          <Text font={19} fontWeight="bold" foregroundStyle={THEME.text} monospacedDigit>
            {formatBytes(data?.uploadBytes)}
          </Text>
        </VStack>
      </HStack>

      <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Image
          systemName="mappin.and.ellipse"
          font={{ name: "system", size: 10 }}
          foregroundStyle={purityPaint(info?.riskValue)}
        />
        <Text font={11} fontWeight="semibold" foregroundStyle={THEME.text} lineLimit={1}>
          {info?.ip || data?.vpnIp || "--"}
        </Text>
        <Text font={10} foregroundStyle={THEME.dim} lineLimit={1}>
          {nodeLocation(data)}
        </Text>
        <Spacer />
        <Text font={10} fontWeight="semibold" foregroundStyle={purityPaint(info?.riskValue)}>
          {info ? `纯净度 ${info.purityValue}%` : "纯净度 --"}
        </Text>
      </HStack>

      <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
        <Text font={10} foregroundStyle={THEME.dim}>
          {`更新 ${formatTime(data?.updatedAt)}`}
        </Text>
        <Spacer />
        <Text font={10} foregroundStyle={info?.stale ? THEME.orange : THEME.dim}>
          {info?.stale ? "IP 缓存" : info?.vpnStatus || "VPN 状态待检测"}
        </Text>
      </HStack>
    </VStack>
  )
}

function ConfigView() {
  const initial = loadMcpConfig()
  const [endpoint, setEndpoint] = useState(initial.endpoint)
  const [token, setToken] = useState(initial.token)
  const [snapshot, setSnapshot] = useState<LoonPanelData | null>(getLoonData())
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)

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

  const preview = async (family: "systemSmall" | "systemMedium" | "systemLarge") => {
    persist()
    setPreviewGuard(true)
    try {
      await Widget.preview({ family })
    } catch (error) {
      setStatus(`✗ 预览失败：${String(error)}`)
    } finally {
      setPreviewGuard(false)
    }
  }

  const info = snapshot?.ipInfo

  return (
    <NavigationStack>
      <List navigationTitle="Loon 流量监控" navigationBarTitleDisplayMode="large">
        <Section header={<Text>当前状态</Text>}>
          <Overview data={snapshot || undefined} />
        </Section>

        <Section
          header={<Text>Loon 本机 MCP</Text>}
          footer={
            <Text>
              在 Loon → AI / MCP 开启本机服务，默认端口 9270。授权 Key 只保存在钥匙串。
            </Text>
          }
        >
          <TextField
            title="MCP 地址"
            value={endpoint}
            onChanged={(value: string) => {
              setEndpoint(value)
              persist({ endpoint: value })
            }}
            prompt="http://127.0.0.1:9270/mcp"
          />
          <SecureField
            title="授权 Key"
            value={token}
            onChanged={(value: string) => {
              setToken(value)
              persist({ token: value })
            }}
            prompt="粘贴 Loon 页面里的授权 Key"
          />
          <HStack spacing={10}>
            <Button title="测试连接" action={test} disabled={busy} />
            <Button title="立即刷新" action={refresh} disabled={busy} />
          </HStack>
          {status ? (
            <Text
              font={11}
              lineLimit={4}
              foregroundStyle={status.startsWith("✓") ? THEME.green : THEME.red}
            >
              {status}
            </Text>
          ) : null}
        </Section>

        <Section
          header={<Text>节点与纯净度</Text>}
          footer={
            <Text>
              出口 IP 通过公共地理源单独检测；纯净度是风险评分换算值，不代表机场官方评级。
            </Text>
          }
        >
          <DetailRow label="出口 IP" value={info?.ip || snapshot?.vpnIp || "--"} />
          <DetailRow label="归属地" value={nodeLocation(snapshot || undefined)} />
          <DetailRow label="运营商" value={info?.isp || "--"} />
          <DetailRow label="AS 网络" value={info?.as || "--"} />
          <DetailRow
            label="纯净度"
            value={
              info
                ? `${info.purityValue}% · 风险 ${info.riskValue}%`
                : "--"
            }
            color={purityPaint(info?.riskValue)}
          />
          <DetailRow
            label="网络特征"
            value={info ? `${info.isNative} · ${info.isHomeBroadband}` : "--"}
          />
          <DetailRow label="检测方式" value={info?.vpnMethod || "--"} />
          <DetailRow label="节点/策略" value={snapshot?.nodeName || snapshot?.globalPolicy || "--"} />
          <DetailRow label="当前配置" value={snapshot?.activeProfile || "--"} />
        </Section>

        <Section header={<Text>预览</Text>} footer={<Text>预览会使用当前配置和缓存；实际桌面组件仍按 iOS 刷新策略更新。</Text>}>
          <HStack spacing={8}>
            <Button title="小号" controlSize="mini" action={() => preview("systemSmall")} />
            <Button title="中号" controlSize="mini" action={() => preview("systemMedium")} />
            <Button title="大号" controlSize="mini" action={() => preview("systemLarge")} />
          </HStack>
        </Section>

        <Section
          header={<Text>数据口径</Text>}
          footer={
            <Text>
              “本次下行/上行”是 loon_status 的当前 VPN 会话 payload 流量；VPN 重连会归零。旧 LoonMonitor 插件已不再需要。
            </Text>
          }
        >
          <VStack alignment="leading" spacing={5} padding={{ vertical: 3 }}>
            <Text font={11}>• 当前会话流量与会话运行时长来自 Loon 本机 MCP</Text>
            <Text font={11}>• 出口 IP、归属地与纯净度由公共检测源生成，并独立缓存</Text>
            <Text font={11}>• 机场套餐剩余流量不属于本监控口径</Text>
          </VStack>
        </Section>

        <Section>
          <Button
            title="清除缓存"
            action={async () => {
              clearLoonCache()
              setSnapshot(null)
              setStatus("已清除缓存")
              await Widget.reloadAll()
            }}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present({ element: <ConfigView /> })
  Script.exit()
}

run()
