# Loon 流量监控

独立的 Loon 流量与运行态小组件。通过 Loon 3.5.5+ 的 MCP（本机、局域网或 Tailscale）读取 `loon_status` 当前 VPN 会话数据，不再依赖 `LoonMonitor.plugin`，也不读取机场订阅链接。

## 功能

- 当前 VPN 会话下行 / 上行流量
- 会话总流量、直连流量、代理流量
- 连接数、运行时长、当前配置、全局策略
- 出口 IP、归属地、运营商与纯净度/风险评分
- 分流模式与代理模式
- Small / Medium / Large 三种桌面小组件
- 点击刷新、60 秒缓存与失败回退
- 设置页当前状态概览与三种尺寸预览

## 配置

1. 在 Loon 中进入 **AI / MCP**，开启 MCP 服务；远程使用 Tailscale 时确保对应设备在线。
2. 复制 Loon 页面上的授权 Key。
3. 运行本脚本，在设置页填写：
   - 同一设备：`http://127.0.0.1:9270/mcp`
   - 局域网：`http://<局域网 IP>:9270/mcp`
   - 跨 Wi-Fi 推荐 Tailscale HTTPS：`https://<设备名>.<tailnet>.ts.net/mcp`
   - 未写协议的 `.ts.net` 地址会自动补全 `https://` 与 `/mcp`；Tailscale `100.x` 直连使用 `http://100.x.x.x:9270/mcp`
   - 授权 Key：保存在 Keychain
4. 点击「测试连接」，确认返回当前会话流量与运行模式。
5. 回到桌面添加 Scripting 小组件并选择本脚本。

## 数据口径

- `本次下行 / 本次上行` 来自 `loon_status` 的当前 VPN 会话 payload 流量。
- 如果当前 Loon 版本的 `loon_status` 没有流量字段，会兼容改为调用 `loon_request_stats`；此时流量口径是 Loon 当前请求记录的统计。
- VPN 重连后会话流量会归零，这是 Loon 的会话口径，不是异常。
- 正常情况下不要求开启请求记录；只有 `loon_status` 没返回流量字段时才兼容调用 `loon_request_stats`，此时需要 Loon 开启请求记录，且流量口径变为当前请求记录统计。
- 机场套餐的剩余流量、总额、到期时间属于 `Subscription-Userinfo`，本脚本不展示，避免与会话流量混淆。
- 出口 IP、归属地、运营商和纯净度来自独立公共检测源，并单独缓存；纯净度是本地风险模型换算值，不代表机场官方评级。
- 归属地展示会统一常见写法并合并重复的省/市字段；上游只定位到都市圈时不会补造区县。

## 开发与测试

```powershell
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/loon_data.test.ts"
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/ip_data.test.ts"
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/panel.test.ts"
```

`loon_status` 的真实返回体可能随 Loon 版本增加字段；解析器优先读取 `traffic` / `payloadTraffic` / `stats` 等嵌套对象，再回退到根字段。
