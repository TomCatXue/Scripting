// @ts-nocheck
/// <reference path="./global.d.ts" />
import { Script, Text, VStack, Widget } from "scripting"
import { LoonLargeCard, LoonMediumCard, LoonSmallCard } from "./cards"
import {
  fetchLoonSnapshot,
  getLoonData,
  hasLoonConfig,
  withTimeout,
  type LoonPanelData,
} from "./loon_data"
import { THEME, HIG_FONT } from "./theme"

const RELOAD_MS = 15 * 60 * 1000
const REFRESH_TIMEOUT_MS = 10000
const PREVIEW_GUARD_KEY = "loon_panel_preview_guard_v1"
const PREVIEW_GUARD_TTL_MS = 10 * 60 * 1000

function isPreviewSession(): boolean {
  try {
    const raw =
      Storage.get<any>(PREVIEW_GUARD_KEY, { shared: true }) ??
      Storage.get<any>(PREVIEW_GUARD_KEY)
    const at = Number(raw?.at)
    return Number.isFinite(at) && Date.now() - at <= PREVIEW_GUARD_TTL_MS
  } catch {
    return false
  }
}

function fallbackView(data: LoonPanelData) {
  return (
    <VStack
      alignment="leading"
      spacing={4}
      padding={{ top: 12, bottom: 12, leading: 14, trailing: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={THEME.cardBg}
    >
      <Text font={HIG_FONT.smallTitle} fontWeight="bold" foregroundStyle={THEME.text}>
        Loon 流量
      </Text>
      <Text font={HIG_FONT.body} foregroundStyle={THEME.dim}>
        {data.errorText || "请打开 Loon 的本机 MCP 服务"}
      </Text>
    </VStack>
  )
}

function view(data: LoonPanelData) {
  if (Widget.family === "systemLarge") return <LoonLargeCard data={data} />
  if (Widget.family === "systemMedium") return <LoonMediumCard data={data} />
  return <LoonSmallCard data={data} />
}

async function main() {
  const previewing = isPreviewSession()
  const configured = hasLoonConfig()
  const cached = getLoonData()
  let data: LoonPanelData

  if (!configured) {
    data = {
      ...cached,
      configured: false,
      errorText: "请先在设置页填写 Loon MCP 授权 Key",
    }
  } else {
    const fresh = await withTimeout(fetchLoonSnapshot(true), REFRESH_TIMEOUT_MS)
    if (fresh) {
      data = fresh
    } else if (cached.configured) {
      data = {
        ...cached,
        stale: true,
        errorText: "刷新超时，展示上次缓存",
      }
    } else {
      data = {
        ...cached,
        configured: true,
        errorText: "Loon MCP 刷新超时",
      }
    }
  }

  let body: any
  try {
    body = view(data)
  } catch (error) {
    console.log("[LoonPanel] view failed:", String(error))
    body = fallbackView(data)
  }

  Widget.present(body, {
    reloadPolicy: {
      policy: "after",
      date: new Date(Date.now() + RELOAD_MS),
    },
  })
  if (!previewing) Script.exit()
}

main().catch((error) => {
  console.log("[LoonPanel] widget failed:", String(error))
  if (!isPreviewSession()) Script.exit()
})
