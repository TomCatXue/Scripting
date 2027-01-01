<h1 align="center">Scripting Scripts</h1>

<p align="center">
  <b>iOS 桌面小组件 · 原生应用交互 · 自动化数据看板</b><br>
  为 iOS <a href="https://scripting.today">Scripting App</a> 精心打造的轻量脚本与小组件集合
</p>

<p align="center">
  <a href="https://github.com/TomCatXue/Scripting/stargazers"><img alt="stars" src="https://img.shields.io/github/stars/TomCatXue/Scripting?style=flat-square&color=4285dd" /></a>
  <a href="https://github.com/TomCatXue/Scripting/issues"><img alt="issues" src="https://img.shields.io/github/issues/TomCatXue/Scripting?style=flat-square&color=4285dd" /></a>
  <a href="./LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-4285dd?style=flat-square" /></a>
</p>

收拢随身 Wi-Fi 状态监控、模块化仪表盘看板与热搜资讯工具：
支持 iOS 17+ 原生 AppIntent 静默点击刷新、Keychain 安全凭据存储与 Small / Medium / Large 三尺寸无缝适配。

遇到问题、想加新脚本，欢迎提 [Issues](https://github.com/TomCatXue/Scripting/issues/new)；用着顺手的话，点个 ⭐ 就好。

## 脚本列表

|     | 名称 | 功能 | 尺寸 · 特性 | 安装 / 订阅 |
| :-: | :--- | :--- | :---: | :---: |
| <img src="F50%20Widget/icons/icon.png" height="20" /> | **[F50 Widget](./F50%20Widget)** | ZTE F50 / U60 网络状态监控与三标签原生应用（状态 / 短信 / 设置）：双端口轮询、实时速率、流量进度条、UCS-2 / Base64 多模态短信收发与验证码提取 | `Small / Medium / Large` · 点击刷新 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/F50%20Widget)** / **[说明](./F50%20Widget/README.md)** |
| <img src="https://raw.githubusercontent.com/luestr/IconResource/main/App_icon/120px/Loon.png" height="20" /> | **[MutePanel](./MutePanel)** | 哑巴面板（DashBoard-Kit 聚合看板套件）：模块化聚合看板，长按切换类型。涵盖 Media Nexus、AI 配额/用量求和（DeepSeek / WorkBuddy / Codex / Antigravity）、黄金行情、2x2 Bento 栅格 | `Small / Medium / Large` · 静默刷新 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/MutePanel)** / **[说明](./MutePanel/README.md)** |
| <img src="https://raw.githubusercontent.com/luestr/IconResource/main/App_icon/120px/Loon.png" height="20" /> | **[LoonPanel](./LoonPanel)** | Loon 流量监控：通过 Loon 本机 MCP `loon_status` 读取当前 VPN 会话下行/上行、直连/代理流量、连接数、出口 IP/纯净度与运行模式，不依赖 LoonMonitor 插件 | `Small / Medium / Large` · 静默刷新 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/LoonPanel)** / **[说明](./LoonPanel/README.md)** |
| <img src="https://weibo.com/favicon.ico" height="20" /> | **[Weibo](./Weibo)** | 微博热搜小组件 + 热搜原生浏览应用：实时热搜榜（热度角标、前 3 高亮）、深链直达微博国际版 / H5、应用内热搜列表下拉刷新与搜索 WebView 深色适配 | `Small / Medium / Large` · 原生跳转 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/Weibo)** / **[说明](./Weibo/README.md)** |
| <img src="https://usemagpie.ai/favicon.ico" height="20" /> | **[DailyAIBill](./DailyAIBill)** | 每日 AI 账单：把 magpie 记录的 AI 用量打印成小票。总费用、请求/错误、Token 与缓存命中、连续使用天数，AGENT → 模型两级费用明细与堆叠占比。可配预算进度与汇率 | `Small / Medium / Large` · 小票质感 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/DailyAIBill)** / **[说明](./DailyAIBill/README.md)** |
| 🔗 | **[应用连接](./应用连接)** | 应用连接：已连接/可连接分类页管理日历、提醒事项、闹钟、通讯录、文件、剪贴板、照片、健康、位置与家庭等 Scripting 原生能力；同一能力注册为交互式 Assistant Tool，可供内置智能体调用 | `App` · `Assistant Tool` · 原生权限 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/应用连接)** / **[说明](./应用连接/README.md)** |
|  | **[CTExcel](./CTExcel)** | CTExcel（中国电信欧洲）套餐余量小组件：仪表盘 / 健身圆环 / 极简无框三种风格、液态玻璃与深浅色自适应、手机号中间三位脱敏开关、验证码自动识别登录与后台续期 | `Small / Medium / Large` · 锁屏组件 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/CTExcel)** / **[说明](./CTExcel/README.md)** |
| 📦 | **[ParcelPal](./ParcelPal)** | 包裹助手：自动同步淘宝 / 菜鸟 / 京东 / 拼多多 / 丰巢 / 唯品会 / 得物快递与取件码，支持驿站匹配、位置提醒、实时活动、小组件刷新与快捷指令识别 | `Small / Medium / Large` · 锁屏与实时活动 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/ParcelPal)** / **[说明](./ParcelPal/README.md)** |
| ✈️ | **[高铁机票](./高铁机票)** | 12306 官方登录与电子客票二维码、携程/飞猪/去哪儿/同程官方网页登录、航旅纵横等平台日历桥接、Apple 钱包 `.pkpass` 登机牌；各平台官方图标、四种小组件样式与小/中/大/锁屏实时预览 | `Small / Medium / Large` · 锁屏 · 样式预览 | **[订阅](https://github.com/TomCatXue/Scripting/tree/main/高铁机票)** / **[说明](./高铁机票/README.md)** |

## 目录结构

```text
Scripting/
├── README.md          # 仓库总览与订阅索引
├── LICENSE            # MIT 开源许可证
├── WIDGET_GUIDE.md    # 小组件开发指南（创建/调试/审查规范）
├── F50 Widget/        # 脚本 1：F50 Widget（ZTE F50 / UFI 状态监控与短信管理）
│   ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
│   ├── index.tsx      # 入口（TabView 三标签：状态页/短信页/设置页）
│   ├── widget.tsx     # 小组件 UI（Small / Medium / Large，含速率/进度条/信号评级/QoS）
│   ├── widget_data.ts # 数据组装与缓存（双端口合并、速率/流量限额/信号评级/QoS）
│   ├── api.ts         # UFI-TOOLS / ZTE 网络层（双端口轮询、签名、登录、SMS 收发、QoS、验证码提取）
│   ├── app_intents.tsx# 点击刷新 AppIntent
│   ├── icons/         # 脚本图标（透明 PNG，多尺寸）
│   └── README.md      # 脚本配置与参数说明
├── MutePanel/         # 脚本 2：哑巴面板（DashBoard-Kit 聚合看板套件）
│   ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
│   ├── index.tsx      # App 可视化配置与数据源管理面板（多账号增删改、凭据导入、缓存清理）
│   ├── widget.tsx     # 小组件 UI 调度入口（根据 family 尺寸与 widgetParameter 分发渲染）
│   ├── cards.tsx      # 看板卡片实现（Media / 余额 / 配额 / 节点 / Bento 等）
│   ├── templates.tsx  # 看板通用版式模板（趋势折线图、双列指标、四联卡片等）
│   ├── data.ts        # 各服务数据抓取、缓存水合与 Keychain 凭据读写
│   ├── aggregate.ts   # 多账号用量与配额求和/平均聚合引擎
│   ├── accounts.ts    # 多账号元数据与状态管理
│   ├── wb_direct.ts   # WorkBuddy OAuth 凭据直连、多账号解析与静默续期
│   ├── oauth.ts       # Codex / ChatGPT OAuth 认证链路
│   ├── app_intents.tsx# iOS 17+ 原生静默刷新 AppIntent
│   ├── theme.ts       # 主题配色与 iOS 语义颜色系统
│   ├── icons.ts       # SF Symbols 与微图标集
│   ├── assets/        # 本地服务 Logo 与图标资源
│   ├── tests/         # Node.js 原生回归与单元测试套件
│   ├── TEMPLATES.md   # 设计版式与卡片模板规范
│   └── README.md      # 看板参数、配置与多账号口径说明
├── LoonPanel/         # 脚本 2.1：Loon 流量监控（本机 MCP）
│   ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
│   ├── index.tsx      # App 设置页（MCP 地址、授权 Key、连接测试）
│   ├── widget.tsx     # Small / Medium / Large 小组件入口
│   ├── cards.tsx      # 三种尺寸的 Loon 流量卡片
│   ├── loon_data.ts   # loon_status 请求、解析、缓存与格式化
│   ├── app_intents.tsx# 点击刷新 AppIntent
│   ├── theme.ts       # HIG 动态颜色与字号
│   └── README.md      # 配置与数据口径说明
└── Weibo/             # 脚本 3：微博热搜
    ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
    ├── index.tsx      # 入口（热搜列表 + 深链跳转）
    ├── widget.tsx     # 小组件 UI（热搜榜 + 时钟/版本 + Logo）
    ├── app_intents.tsx# 点击跳转 AppIntent（国际版深链 / H5 兜底）
    ├── intent.tsx     # 快捷指令 Intent 调试页
    ├── apis/          # 网络层（weibo.ts 热搜接口）
    ├── components/    # 列表行组件（HotSearch.tsx）
    ├── pages/         # 页面（Search WebView / Settings）
    ├── store/         # 设置状态管理（settings.ts）
    ├── styles/        # 搜索页深色样式（dark.css）
    └── README.md      # 脚本配置说明
└── DailyAIBill/       # 脚本 4：每日 AI 账单
    ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
    ├── index.tsx      # App 内设置页（网关/Key/汇率/预算/周期 + 三尺寸预览）
    ├── widget.tsx     # 小组件入口（读缓存 → 抓取 → 渲染 → Widget.present）
    ├── cards.tsx      # 三种尺寸的视图（2×2 / 4×2 / 4×4）
    ├── widget_data.ts # 数据层（AGENT→模型聚合、格式化、缓存、设置读写）
    ├── api.ts         # 网络层（magpie /v1/magpie/usage 系列接口）
    ├── app_intents.tsx# 点击刷新 AppIntent
    ├── theme.ts       # 小票配色与字号常量
    ├── global.d.ts    # Scripting 全局运行时类型补全
    └── README.md      # 配置与已知边界说明
└── 应用连接/          # 脚本 5：应用连接
    ├── script.json    # 独立页面与订阅配置
    ├── index.tsx      # 独立页面入口
    ├── assistant_tool.json # Assistant Tool 配置与参数声明
    ├── assistant_tool.tsx  # 交互式工具注册入口
    ├── ui.tsx         # 独立页面与共享组件
    ├── tool_ui.tsx    # 工具内紧凑交互视图
    ├── connectors.ts  # 连接器目录、筛选与工具输出协议
    ├── store.ts       # 本地连接状态与权限请求
    ├── tests/         # Node 原生回归测试
    └── README.md      # 使用方式、权限边界与验证说明
└── CTExcel/           # 脚本 6：CTExcel 套餐余量
    ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
    ├── index.tsx      # App 内入口（设置页）
    ├── settings.tsx   # 设置页（账号登录/脱敏开关/风格与配色/三尺寸预览）
    ├── widget.tsx     # 小组件入口（缓存/后台续期/风格参数解析）
    ├── ui.tsx         # 风格一仪表盘 / 风格二健身圆环 / 风格四极简无框及锁屏视图
    ├── shared.ts      # 数据层（请求/Cookie/OCR/设置/手机号格式化与脱敏）
    ├── crypto.ts      # CTExcel 登录请求加密（AES-CBC / RSA / HMAC-SHA256）
    └── README.md      # 功能与订阅说明
└── ParcelPal/         # 脚本 7：包裹助手
    ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
    ├── index.tsx      # App 内入口（Tab 与面板编排）
    ├── store.ts       # 本地存储、驿站匹配、小组件快照与签收自愈
    ├── kdniao.ts      # 快递鸟查询与后台刷新
    ├── platforms.ts   # 平台授权状态与开关
    ├── widget.tsx     # 桌面与锁屏小组件入口
    ├── widgetData.ts  # 小组件快照读取
    ├── ui/            # 页面与交互组件（取件/包裹/统计/设置/查单）
    ├── utils/         # 各平台同步、解析、提醒与小组件调度
    ├── tests/         # 签收状态判定与同步回归测试
    └── README.md      # 功能与开发说明
└── 高铁机票/          # 脚本 8：高铁机票
    ├── script.json    # 项目配置（含订阅 remoteResource、图标、版本）
    ├── index.tsx      # App 入口（行程 / 出行码 / 我的）
    ├── widget.tsx     # 小组件入口（系统行程卡 / 登机牌 / 铁路车票 / 日程）
    ├── app_intents.tsx# 小组件刷新与切换行程
    ├── railway12306.ts# 12306 Cookie、扫码/网页登录与只读订单
    ├── platforms.ts   # 平台清单、官方图标与会话状态
    ├── platformPage.ts# 官方行程页文本解析
    ├── calendar.ts    # 航旅纵横等平台系统日历桥接与字段解析
    ├── pkpass.ts      # Apple 钱包登机牌与条码解析
    ├── importText.ts  # 粘贴行程文本识别
    ├── store.ts       # 本地存储、同步状态与共享快照
    ├── sync.ts        # 12306 + 日历合并同步
    ├── widgetStyles.ts# 小组件样式、示例快照与每尺寸默认
    ├── ui/            # 页面、卡片与小组件视图
    ├── assets/platforms/ # 各平台官方 App 图标
    ├── tests/         # 原生回归测试
    └── README.md      # 功能、边界与验证说明
```

## 订阅方式

1. 在 iOS 设备上安装 [Scripting App](https://scripting.today)。
2. 进入 App 底部导航「订阅」Tab，点击右上角「+」或「添加订阅」。
3. 复制上方表格中对应脚本的 GitHub 目录链接（如 `https://github.com/TomCatXue/Scripting/tree/main/F50%20Widget`）并粘贴。
4. 点击下载，安装完成后即可在「脚本」列表中点击运行或在桌面添加小组件使用。

## 本地测试

本项目各脚本均配有 Node.js 原生测试套件（基于 `node:test` 与 `node:assert/strict`），通过自定义模块 loader 模拟 Scripting 环境全局变量与 API：

```bash
# 运行 F50 Widget 回归测试
node --import "./F50 Widget/tests/register.mjs" "./F50 Widget/tests/regression.test.ts"

# 运行 MutePanel 单元与功能回归测试
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/accounts.test.ts"
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/aggregate.test.ts"
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/wb_direct.test.ts"
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/data.test.ts"
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/render.test.ts"
node --import "./MutePanel/tests/register.mjs" "./MutePanel/tests/entry.test.ts"

# 运行 LoonPanel 数据层回归测试
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/loon_data.test.ts"
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/ip_data.test.ts"
node --import "./LoonPanel/tests/register.mjs" "./LoonPanel/tests/panel.test.ts"

# 运行 ParcelPal 签收状态与同步回归测试
node --import "./ParcelPal/tests/register.mjs" "./ParcelPal/tests/signed_status.test.ts"

# 运行高铁机票行程解析、12306 与同步回归测试
node --import "./高铁机票/tests/register.mjs" "./高铁机票/tests/core.test.ts"

# 运行应用连接目录、状态与 Assistant Tool 协议回归测试
node --import "./应用连接/tests/register.mjs" "./应用连接/tests/connectors.test.ts"
```

## License

[MIT](./LICENSE)

## 免责声明

本项目仅供**个人学习研究与自用自动化**，请勿用于商业用途、批量操作或违反平台服务条款的行为。

脚本会接触你的网络配置或账号凭据（如 UFI 访问密码、ZTE 路由器密码、API Token 等），但全部只保存在**你自己的设备 Keychain 与本地 Storage** 中，本仓库不上传、不收集任何敏感数据。

使用所产生的网络变动、服务受限等后果由使用者自行承担。部分脚本改编自社区开源项目，版权归原作者所有；如认为内容侵权，请提 Issue 联系删除。
