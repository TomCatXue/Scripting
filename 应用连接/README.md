# 应用连接

把 Scripting 的原生能力整理成类似消费级 AI 助手的“应用连接”页面：已连接项可折叠管理，未连接项按生活、效率、健康、设备分类展示。同一套能力同时注册为交互式 Assistant Tool，内置智能体可以在需要用户选择或授权能力时调用。

## 功能

- **已连接区**：支持展开 / 收起、数量摘要、单项取消连接。
- **分类连接区**：全部 / 生活 / 效率 / 健康 / 设备筛选，卡片分组展示。
- **真实授权**：点击“连接”时调用 `Script.requestAccess()`，只有获得权限后才写入本机连接记录。
- **智能体工具**：`assistant_tool.tsx` 使用 `AssistantTool.registerUIView()`，可接收 `suggestedIds`、`requiredIds`、`description` 等参数，完成后向智能体返回稳定 JSON。
- **紧凑工具视图**：推荐 / 必需能力优先展示，已连接项默认摘要，可连接列表限制高度，避免在对话工具容器内铺满长页面。

## 连接器

| 分类 | 能力 | Scripting 权限 | 说明 |
| :--- | :--- | :--- | :--- |
| 生活 | 日历 | `calendar` | 安排日程，准时提醒 |
| 生活 | 提醒事项 | `reminders` | 管理待办事项 |
| 生活 | 闹钟 | `alarms` | 创建和管理闹钟 |
| 效率 | 通讯录 | `contacts` | 查找联系人与号码 |
| 效率 | 文件 | `fileSystem` | 读取与整理文件、文档和附件 |
| 效率 | 剪贴板 | `clipboard` | 在脚本与 App 间传递文本 |
| 效率 | 照片 | `photos` | 挑选照片、读取图像 |
| 健康 | 健康 | `health` | 查看步数、睡眠和运动趋势 |
| 设备 | 位置 | `location` | 获取当前位置 |
| 设备 | 家庭 | `homeKit` | 控制 HomeKit 灯光、场景与设备 |

## 与内置智能体配合

安装后，在支持 Assistant Tool 的 Scripting 版本中启用本脚本提供的 `app_connectors` 工具。智能体可以按需传入：

```json
{
  "title": "应用连接",
  "description": "为了帮你安排行程，需要先连接日历。",
  "suggestedIds": ["calendar", "reminders"],
  "requiredIds": ["calendar"],
  "finishLabel": "完成"
}
```

用户完成连接后，工具返回：

```json
{
  "connectedIds": ["calendar"],
  "newlyConnectedIds": ["calendar"],
  "suggestedIds": ["calendar", "reminders"],
  "requiredIds": ["calendar"],
  "missingRequiredIds": [],
  "invalidRequiredIds": [],
  "completed": true,
  "connectors": [
    { "id": "calendar", "name": "日历", "permission": "calendar" }
  ]
}
```

`assistantParts` 中携带上述 JSON，`userParts` 中显示中文摘要。

## 权限与边界

- Scripting 当前没有公开 API 枚举、启用或禁用其他 Assistant Tool、MCP Server 或系统连接器；本脚本不能替换系统自带管理页，而是提供一套更直观的自有连接页和工具入口。
- “连接”授权的是**当前脚本**的 Scripting API 权限，不是 Scripting Agent 的全局连接器、MCP Server 或其他已安装工具。
- 工具本身只负责让用户选择/连接并返回 `connectedIds`；它不会代智能体读取或写入日历、照片、健康等数据。
- 本工具只有用户点击“连接”才会触发 `Script.requestAccess()`，因此配置为 `requireApproval: false`、`autoApprove: false`，避免在权限面板前重复弹确认；若当前 App 版本要求权限类工具走审批流程，需按真机行为调整。
- 部分系统权限（例如日历、照片、健康）仍可能在首次实际调用 API 时由系统再次确认。
- “取消连接”只关闭本机连接记录，**不能**通过脚本撤销已经授予的 Scripting 权限；彻底撤销请到 Scripting 的「设置 → 脚本权限」。
- 某些交互式工具环境可能不允许弹出权限面板；此时页面会提示打开独立的「应用连接」脚本完成授权。
- 截图中的京东、美团、微信小程序等外部 App 没有统一的公开接入层，本脚本不做本地假开关。后续若要接入，需要为每个服务实现独立的 OAuth / API / MCP 适配器。

## 文件

```text
应用连接/
├── script.json          # 独立页面与订阅元数据
├── index.tsx            # 独立页面入口：present 后 exit
├── assistant_tool.json  # Assistant Tool 配置与参数声明
├── assistant_tool.tsx   # 注册交互式工具 UI
├── ui.tsx               # 独立页面与共享原生组件
├── tool_ui.tsx          # 工具内紧凑交互视图
├── connectors.ts        # 连接器目录、过滤、摘要与工具输出协议
├── store.ts             # Storage 状态与 Script.requestAccess 授权
└── tests/               # Node 原生回归测试
```

## 验证

```powershell
node --import "./应用连接/tests/register.mjs" "./应用连接/tests/connectors.test.ts"
```

当前脚本使用 `Navigation.present()` 展示独立页面，关闭后调用 `Script.exit()`；`assistant_tool.tsx` 不调用 `Navigation.present()` 或 `Script.exit()`，只通过 `response()` 返回结果。
