import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string) =>
  fs.readFileSync(path.resolve(__dirname, "..", name), "utf-8");

function testSettingsAndPreview(): void {
  const index = read("index.tsx");
  assert.ok(index.includes("系统预览"), "设置页提供系统预览入口");
  assert.ok(index.includes("Widget.preview"), "设置页调用系统组件预览");
  assert.ok(index.includes('preview("small")') && index.includes('preview("medium")') && index.includes('preview("large")'), "系统预览支持三尺寸");
  assert.ok(!index.includes("PreviewCard") && !index.includes("LoonSmallCard"), "设置页不再内嵌小组件预览");
  assert.ok(index.includes("节点与纯净度"), "设置页展示节点与纯净度");
  assert.ok(index.includes("PREVIEW_GUARD_KEY"), "设置页写入预览保护标记");
  assert.ok(index.includes("Tailscale"), "设置页说明 Tailscale 地址");
  const widget = read("widget.tsx");
  assert.ok(widget.includes("isPreviewSession"), "组件识别预览态");
  assert.ok(widget.includes("if (!previewing) Script.exit()"), "预览态不提前退出脚本");
}

function testTrafficNodeAndIcon(): void {
  const cards = read("cards.tsx");
  assert.ok(cards.includes("loonIcon"), "组件使用内嵌 Loon 图标");
  assert.ok(cards.includes("IpStrip"), "组件展示出口 IP 与纯净度");
  assert.ok(cards.includes("本次下行") && cards.includes("本次上行"), "展示上下行");
  assert.ok(cards.includes('label="下行"') && cards.includes('label="上行"'), "小号也同时突出上下行");
  assert.ok(cards.includes('alignment="center"'), "统计单元格居中");
  assert.ok(!cards.includes("function Footer"), "底部不再展示模式与运行时");
  const data = read("loon_data.ts");
  assert.ok(data.includes("loon_request_stats"), "loon_status 无流量时兼容请求统计");
  assert.ok(data.includes("fetchLoonSnapshot"), "组件组合状态与节点检测数据");
  const icon = read("icon.ts");
  assert.ok(icon.length > 5000, "Loon Base64 图标已内嵌");
  assert.ok(!icon.includes("__LOON_ICON_B64__"), "图标占位符已替换");
  assert.ok(fs.existsSync(path.resolve(__dirname, "../assets/loon.png")), "透明 Loon PNG 资源存在");
}

function testIpReference(): void {
  const ip = read("ip_data.ts");
  const cards = read("cards.tsx");
  const index = read("index.tsx");
  assert.ok(ip.includes("ipwho.is"), "使用 HTTPS IP 地理源");
  assert.ok(ip.includes("calculateIpData"), "计算风险与纯净度");
  assert.ok(ip.includes("purityValue"), "输出纯净度字段");
  assert.ok(ip.includes("formatIpLocation"), "统一归属地格式化");
  assert.ok(cards.includes("formatIpLocation"), "小组件使用归属地规范化");
  assert.ok(index.includes("formatIpLocation"), "设置页使用归属地规范化");
}

const tests: [string, () => void][] = [
  ["设置页与预览入口", testSettingsAndPreview],
  ["流量、节点、纯净度与图标", testTrafficNodeAndIcon],
  ["IP 检测参考逻辑", testIpReference],
];

let passed = 0;
for (const [name, fn] of tests) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}
console.log(`PASS ${passed} panel checks`);
