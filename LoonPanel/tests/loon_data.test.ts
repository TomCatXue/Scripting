import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installGlobals, resetGlobals } from "./globals.ts";
import { Response, setMockFetch } from "./scripting.mock.ts";

installGlobals();

const data = await import("../loon_data.ts");
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function jsonRpcResponse(payload: any, id = 1): any {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload) }],
        isError: false,
      },
    })
  );
}

function testFormatters(): void {
  assert.equal(data.formatBytes(undefined), "--");
  assert.equal(data.formatBytes(0), "0 B");
  assert.equal(data.formatBytes(1024), "1 KB");
  assert.equal(data.formatBytes(1536), "1.5 KB");
  assert.equal(data.formatBytes(5.8 * 1024 ** 3), "5.8 GB");
  assert.equal(data.formatDuration(0), "0 秒");
  assert.equal(data.formatDuration(125), "2 分");
  assert.equal(data.formatDuration(3720), "1 时 2 分");
  assert.equal(data.flowModeText("rule"), "规则分流");
  assert.equal(data.flowModeText("direct"), "全局直连");
  assert.equal(data.proxyModeText("http_proxy_tun"), "HTTP 代理 + TUN");
  assert.equal(data.normalizeMcpEndpoint("127.0.0.1:9270/"), "http://127.0.0.1:9270/mcp");
  assert.equal(
    data.normalizeMcpEndpoint("loon.tailnet-example.ts.net"),
    "https://loon.tailnet-example.ts.net/mcp"
  );
  assert.equal(
    data.normalizeMcpEndpoint("loon.tailnet-example.ts.net/mcp/"),
    "https://loon.tailnet-example.ts.net/mcp"
  );
  assert.equal(
    data.normalizeMcpEndpoint("https://loon.tailnet-example.ts.net/"),
    "https://loon.tailnet-example.ts.net/mcp"
  );
  assert.equal(
    data.normalizeMcpEndpoint("100.103.73.79:9270"),
    "http://100.103.73.79:9270/mcp"
  );
  assert.equal(
    data.normalizeMcpEndpoint("http://100.103.73.79:9270/mcp"),
    "http://100.103.73.79:9270/mcp"
  );
}

function testParseNestedStatus(): void {
  const parsed = data.parseLoonStatus({
    vpnStatus: "connected",
    flowMode: "rule",
    proxyMode: "http_proxy_tun",
    activeProfile: { name: "Loon_Codex" },
    globalPolicy: "节点选择",
    appVersion: "3.5.5",
    startedAt: 1767225600000,
    uptimeSeconds: 3720,
    connections: { total: 12, direct: 8, proxy: 4, reject: 0 },
    traffic: {
      uploadBytes: 1024,
      downloadBytes: 2048,
      totalBytes: 3072,
      directBytes: 1000,
      proxyBytes: 2072,
    },
  });
  assert.equal(parsed.connected, true);
  assert.equal(parsed.flowMode, "rule");
  assert.equal(parsed.proxyMode, "http_proxy_tun");
  assert.equal(parsed.activeProfile, "Loon_Codex");
  assert.equal(parsed.globalPolicy, "节点选择");
  assert.equal(parsed.uploadBytes, 1024);
  assert.equal(parsed.downloadBytes, 2048);
  assert.equal(parsed.totalBytes, 3072);
  assert.equal(parsed.connections.total, 12);
  assert.equal(parsed.connections.proxy, 4);
  assert.equal(parsed.uptimeSeconds, 3720);
  assert.equal(parsed.hasTrafficData, true);
}

function testParseFlatZeroStatus(): void {
  const parsed = data.parseLoonStatus({
    flowMode: "direct",
    totalBytes: 0,
    uploadBytes: 0,
    downloadBytes: 0,
    totalConnections: 0,
  });
  assert.equal(parsed.uploadBytes, 0);
  assert.equal(parsed.downloadBytes, 0);
  assert.equal(parsed.totalBytes, 0);
  assert.equal(parsed.connections.total, 0);
  assert.equal(parsed.hasTrafficData, true);
}

function testParseAlternateTrafficNames(): void {
  const parsed = data.parseLoonStatus({
    flowMode: "rule",
    payloadTraffic: {
      uploadedBytes: 12,
      downloadedBytes: 34,
      bytesTotal: 46,
      bytesDirect: 20,
      bytesProxy: 26,
    },
  });
  assert.equal(parsed.uploadBytes, 12);
  assert.equal(parsed.downloadBytes, 34);
  assert.equal(parsed.totalBytes, 46);
  assert.equal(parsed.directBytes, 20);
  assert.equal(parsed.proxyBytes, 26);
}

async function testMcpRequestAndSse(): Promise<void> {
  resetGlobals();
  data.saveMcpConfig("http://127.0.0.1:9270/mcp", "secret-key");
  let seen: any
  setMockFetch(async (url: string, init: any) => {
    seen = { url, init }
    const payload = {
      flowMode: "rule",
      uploadBytes: 100,
      downloadBytes: 200,
      connections: { total: 3 },
    }
    return new Response(
      `event: message\ndata: ${JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload) }],
        },
      })}\n\n`
    )
  })
  const result = await data.fetchLoonData(true)
  assert.equal(seen.url, "http://127.0.0.1:9270/mcp")
  assert.equal(seen.init.method, "POST")
  assert.equal(seen.init.allowInsecureRequest, true)
  assert.equal(seen.init.headers.Authorization, "Bearer secret-key")
  assert.equal(seen.init.headers["MCP-Protocol-Version"], "2025-06-18")
  assert.equal(JSON.parse(seen.init.body).params.name, "loon_status")
  assert.equal(result.configured, true)
  assert.equal(result.downloadBytes, 200)
  assert.equal(result.connections.total, 3)
  assert.equal(data.getLoonData().downloadBytes, 200)
}

async function testStaleCacheFallback(): Promise<void> {
  resetGlobals();
  data.saveMcpConfig("http://127.0.0.1:9270/mcp", "secret-key");
  setMockFetch(async () =>
    jsonRpcResponse({
      flowMode: "rule",
      uploadBytes: 10,
      downloadBytes: 20,
      connections: { total: 1 },
    })
  )
  const first = await data.fetchLoonData(true)
  assert.equal(first.downloadBytes, 20)

  setMockFetch(async () => {
    throw new Error("offline")
  })
  const second = await data.fetchLoonData(true)
  assert.equal(second.stale, true)
  assert.equal(second.downloadBytes, 20)
  assert.ok(second.errorText?.includes("刷新失败"))
}

async function testMissingConfig(): Promise<void> {
  resetGlobals();
  const result = await data.fetchLoonData(true)
  assert.equal(result.configured, false)
  assert.ok(result.errorText?.includes("授权 Key"))
}

async function testRequestStatsFallback(): Promise<void> {
  resetGlobals();
  data.saveMcpConfig("http://127.0.0.1:9270/mcp", "secret-key");
  setMockFetch(async (_url: string, init: any) => {
    const body = JSON.parse(init.body);
    if (body.params.name === "loon_status") {
      return jsonRpcResponse({
        flowMode: "rule",
        totalBytes: 0,
        connections: { total: 2 },
      });
    }
    if (body.params.name === "loon_request_stats") {
      return jsonRpcResponse({
        uploadBytes: 123,
        downloadBytes: 456,
        totalBytes: 579,
      });
    }
    throw new Error(`Unexpected tool: ${body.params.name}`);
  });
  const result = await data.fetchLoonData(true);
  assert.equal(result.uploadBytes, 123);
  assert.equal(result.downloadBytes, 456);
  assert.equal(result.trafficSource, "requestStats");
}

async function testConnectionOverride(): Promise<void> {
  resetGlobals();
  setMockFetch(async (url: string, init: any) => {
    assert.equal(url, "http://192.168.0.100:9270/mcp")
    assert.equal(init.headers.Authorization, "Bearer test-key")
    return jsonRpcResponse({
      flowMode: "proxy",
      downloadBytes: 1,
      uploadBytes: 2,
    })
  })
  const result = await data.testMcpConnection(
    "192.168.0.100:9270",
    "test-key"
  )
  assert.equal(result.ok, true)
  assert.equal(result.data?.flowMode, "proxy")
}

async function testTailscaleConnection(): Promise<void> {
  resetGlobals()
  let seen: any
  setMockFetch(async (url: string, init: any) => {
    seen = { url, init }
    return jsonRpcResponse({
      flowMode: "rule",
      downloadBytes: 10,
      uploadBytes: 20,
    })
  })
  const result = await data.testMcpConnection(
    "loon.tailnet-example.ts.net",
    "tailscale-key"
  )
  assert.equal(result.ok, true)
  assert.equal(seen.url, "https://loon.tailnet-example.ts.net/mcp")
  assert.equal(seen.init.allowInsecureRequest, false)
  assert.equal(seen.init.headers.Authorization, "Bearer tailscale-key")
}

function testNoPluginDependency(): void {
  const files = [
    "../loon_data.ts",
    "../widget.tsx",
    "../cards.tsx",
    "../index.tsx",
    "../app_intents.tsx",
    "../ip_data.ts",
  ];
  for (const file of files) {
    const source = fs.readFileSync(path.resolve(__dirname, file), "utf-8");
    assert.ok(!source.includes("loon.box"), `${file} 不依赖 loon.box`);
    assert.ok(!source.includes("loon.local"), `${file} 不依赖 loon.local`);
    assert.ok(!source.includes("LoonMonitor.plugin"), `${file} 不依赖旧插件`);
  }
  const dataSource = fs.readFileSync(path.resolve(__dirname, "../loon_data.ts"), "utf-8");
  assert.ok(dataSource.includes('callMcpTool("loon_status"'), "流量来源为 MCP loon_status");
  const script = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../script.json"), "utf-8")
  );
  assert.equal(script.remoteResource.url.includes("/LoonPanel"), true);
}

function testInvalidStatusThrows(): void {
  assert.throws(() => data.parseLoonStatus({}), /未识别到 Loon 状态/);
}

const tests: [string, () => Promise<void> | void][] = [
  ["格式化与文案", testFormatters],
  ["嵌套 loon_status 解析", testParseNestedStatus],
  ["平铺零流量解析", testParseFlatZeroStatus],
  ["备用流量字段名解析", testParseAlternateTrafficNames],
  ["MCP 请求与 SSE 响应", testMcpRequestAndSse],
  ["失败回退缓存", testStaleCacheFallback],
  ["未配置提示", testMissingConfig],
  ["loon_request_stats 兜底流量", testRequestStatsFallback],
  ["测试连接使用临时配置", testConnectionOverride],
  ["Tailscale MagicDNS HTTPS 连接", testTailscaleConnection],
  ["不依赖 loon.box 与旧插件", testNoPluginDependency],
  ["空状态响应拒绝解析", testInvalidStatusThrows],
]

let passed = 0
for (const [name, fn] of tests) {
  await fn()
  passed++
  console.log(`  ok  ${name}`)
}
console.log(`PASS ${passed} LoonPanel checks`)
