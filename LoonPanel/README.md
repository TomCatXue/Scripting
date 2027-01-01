# Loon 流量监控

独立的 Loon 流量与运行态小组件。通过 Loon 3.5.5+ 的本机 MCP `loon_status` 读取当前 VPN 会话数据，不再依赖 `LoonMonitor.plugin`，也不读取机场订阅链接。

## 功能

- 当前 VPN 会话下行 / 上行流量
- 会话总流量、直连流量、代理流量
- 连接数、运行时长、当前配置、全局策略
- 分流模式与代理模式
- Small / Medium / Large 三种桌面小组件
- 点击刷新、60 秒缓存与失败回退

## 配置

1. 在 Loon 中进入 **AI / MCP**，开启本机 MCP 服务。
2. 复制 Loon 页面上的授权 Key。
3. 运行本脚本，在设置页填写：
   - MCP 地址：默认 `http://127.0.0.1:9270/mcp`
   - 授权 Key：保存在 Keychain
4. 点击「测试连接」，确认返回当前会话流量与运行模式。
5. 回到桌面添加 Scripting 小组件并选择本脚本。

## 数据口径

- `本次下行 / 本次上行` 来自 `loon_status` 的当前 VPN 会话 payload 流量。
- VPN 重连后会话流量会归零，这是 Loon 的会话口径，不是异常。
- 不要求开启请求记录；如果后续需要按策略组统计流量，需要改用 `loon_request_stats`，本脚本当前不做。
- 机场套餐的剩余流量、总额、到期时间属于 `Subscription-Userinfo`，本脚本不展示，避免与会话流量混淆。

## 开发与测试

```powershell
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/loon_data.test.ts"
```

`loon_status` 的真实返回体可能随 Loon 版本增加字段；解析器优先读取 `traffic` / `payloadTraffic` / `stats` 等嵌套对象，再回退到根字段。
