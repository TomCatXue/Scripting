import assert from "node:assert/strict";
import { installGlobals, resetGlobals } from "./globals.ts";
import { Response, setMockFetch } from "./scripting.mock.ts";

installGlobals();

const ip = await import("../ip_data.ts");

async function testIpInfoAndPurity(): Promise<void> {
  resetGlobals();
  let calls = 0;
  setMockFetch(async (url: string) => {
    calls++;
    if (url.includes("ipwho.is")) {
      return new Response(
        JSON.stringify({
          ip: "203.0.113.10",
          country: "美国",
          country_code: "US",
          region: "加州",
          city: "洛杉矶",
          latitude: 34.05,
          longitude: -118.24,
          connection: {
            isp: "中国电信",
            org: "中国电信",
            asn: 4134,
          },
        })
      );
    }
    if (url.includes("myip.ipip.net")) {
      return new Response("当前 IP：1.2.3.4 中国", { status: 200 });
    }
    throw new Error(`Unexpected URL: ${url}`);
  });

  const info = await ip.fetchIPInfoData({
    force: true,
    vpnConnected: true,
    timeout: 1,
  });
  assert.ok(info);
  assert.equal(info?.ip, "203.0.113.10");
  assert.equal(info?.country, "美国");
  assert.equal(info?.isp, "中国电信");
  assert.equal(info?.vpnStatus, "已连接");
  assert.equal(info?.isHomeBroadband, "家宽");
  assert.equal(info?.isNative, "原生");
  assert.ok((info?.purityValue ?? 0) >= 0 && (info?.purityValue ?? 0) <= 100);
  assert.ok(info?.vpnMethod.includes("Loon VPN"));
  assert.ok(calls >= 2);

  const callsAfterFirst = calls;
  const cached = await ip.fetchIPInfoData({ timeout: 1 });
  assert.equal(cached?.ip, "203.0.113.10");
  assert.equal(cached?.updatedAt, info?.updatedAt);
  assert.equal(calls, callsAfterFirst, "命中 IP 缓存时不重复请求");
}

async function testIpFailureReturnsNull(): Promise<void> {
  resetGlobals();
  setMockFetch(async () => {
    throw new Error("offline");
  });
  const info = await ip.fetchIPInfoData({ force: true, timeout: 1 });
  assert.equal(info, null);
}

function testLocationFormatting(): void {
  assert.equal(
    ip.formatIpLocation({
      country: "日本",
      regionName: "東京都",
      city: "東京都",
    }),
    "日本 东京都"
  );
  assert.equal(
    ip.formatIpLocation({
      country: "日本",
      regionName: "Tokyo",
      city: "Tokyo",
    }),
    "日本 东京都"
  );
  assert.equal(
    ip.formatIpLocation({
      country: "日本",
      regionName: "大阪府",
      city: "大阪市",
    }),
    "日本 大阪府"
  );
  assert.equal(
    ip.formatIpLocation({
      country: "美国",
      regionName: "加利福尼亚州",
      city: "圣何塞",
    }),
    "美国 加利福尼亚州 圣何塞"
  );
  assert.equal(
    ip.formatIpLocation({
      country: "中国",
      regionName: "江苏省",
      city: "南京",
    }),
    "中国 江苏省 南京"
  );
  assert.equal(ip.formatIpLocation(null, "日本 东京都"), "日本 东京都");
}

const tests: [string, () => Promise<void> | void][] = [
  ["IP 归属与纯净度计算", testIpInfoAndPurity],
  ["IP 检测失败返回空", testIpFailureReturnsNull],
  ["归属地规范化与去重", testLocationFormatting],
];

let passed = 0;
for (const [name, fn] of tests) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}
console.log(`PASS ${passed} IP checks`);
