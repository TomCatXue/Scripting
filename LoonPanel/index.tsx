// @ts-nocheck
/// <reference path="./global.d.ts" />
import {
  Button,
  HStack,
  List,
  Navigation,
  NavigationStack,
  Script,
  Section,
  SecureField,
  Text,
  TextField,
  VStack,
  Widget,
  useState,
} from "scripting"
import {
  clearLoonCache,
  loadMcpConfig,
  refreshLoonData,
  saveMcpConfig,
  testMcpConnection,
} from "./loon_data"
import { THEME } from "./theme"

function ConfigView() {
  const initial = loadMcpConfig()
  const [endpoint, setEndpoint] = useState(initial.endpoint)
  const [token, setToken] = useState(initial.token)
  const [status, setStatus] = useState("")

  const persist = (patch: { endpoint?: string; token?: string } = {}) => {
    return saveMcpConfig(patch.endpoint ?? endpoint, patch.token ?? token)
  }

  const test = async () => {
    persist()
    setStatus("测试中…")
    const result = await testMcpConnection(endpoint, token)
    setStatus(result.ok ? `✓ ${result.message}` : `✗ ${result.message}`)
  }

  return (
    <NavigationStack>
      <List navigationTitle="Loon 流量监控" navigationBarTitleDisplayMode="large">
        <Section
          header={<Text>Loon 本机 MCP</Text>}
          footer={
            <Text>
              在 Loon → AI / MCP 中开启本机服务，默认端口 9270；授权 Key 保存在钥匙串，不会写入普通配置。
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
            <Button title="测试连接" action={test} />
            {status ? (
              <Text
                font={12}
                lineLimit={4}
                foregroundStyle={status.startsWith("✓") ? THEME.green : THEME.red}
              >
                {status}
              </Text>
            ) : null}
          </HStack>
        </Section>

        <Section
          header={<Text>数据口径</Text>}
          footer={
            <Text>
              只读取 Loon MCP 的 loon_status：当前 VPN 会话 payload 流量、连接数、运行模式与配置信息。不依赖 LoonMonitor 插件，也不读取机场订阅链接。
            </Text>
          }
        >
          <VStack alignment="leading" spacing={6} padding={{ vertical: 4 }}>
            <Text font={12}>• 本次下行 / 上行是当前 VPN 会话累计值</Text>
            <Text font={12}>• VPN 重连后会话流量会归零，属于正常现象</Text>
            <Text font={12}>• 不要求开启请求记录；按策略组统计不在本脚本范围内</Text>
          </VStack>
        </Section>

        <Section
          header={<Text>刷新</Text>}
          footer={<Text>修改地址或 Key 后先测试连接，再刷新桌面组件。</Text>}
        >
          <Button
            title="保存并刷新组件"
            buttonStyle="borderedProminent"
            action={async () => {
              persist()
              await refreshLoonData()
              await Widget.reloadAll()
              await alert("已刷新全部 Loon 流量组件")
            }}
          />
          <Button
            title="清除缓存"
            action={async () => {
              clearLoonCache()
              await Widget.reloadAll()
              setStatus("已清除缓存")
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
