import { Script, Text, VStack, Widget, WidgetReloadPolicy } from "scripting"
import {
  fetchBundle,
  hasPassword,
  hasSavedSession,
  loadCache,
  loadSettings,
  PREVIEW_GUARD_KEY,
  resolveWidgetStyle,
  saveCache,
} from "./shared"
import { BundleView, MessageView } from "./ui"

const CACHE_FETCH_WAIT_MS = 2800
const COLD_FETCH_WAIT_MS = 6000
const BG_LOGIN_BUDGET_MS = 8000

function isPreviewSession(): boolean {
  try {
    const ts = Number(Storage.get<number>(PREVIEW_GUARD_KEY) ?? 0)
    return Number.isFinite(ts) && ts > 0 && Date.now() - ts < 15_000
  } catch {
    return false
  }
}

function exitIfWidget(): void {
  if (isPreviewSession()) return
  try {
    Script.exit()
  } catch {
    // ignore outside widget host
  }
}

function withBudget<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: any = null
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>(resolve => {
      timer = setTimeout(() => resolve(null), ms)
    }),
  ]).finally(() => {
    if (timer !== null) clearTimeout(timer)
  })
}

async function render() {
  const settings = loadSettings()
  const styleOverride = resolveWidgetStyle(Widget.parameter, settings.widgetStyle)
  const interval = Math.max(15, Number(settings.refreshInterval) || 30)
  const reloadPolicy: WidgetReloadPolicy = {
    policy: "after",
    date: new Date(Date.now() + interval * 60 * 1000),
  }
  const retryPolicy: WidgetReloadPolicy = {
    policy: "after",
    date: new Date(Date.now() + Math.min(interval, 15) * 60 * 1000),
  }

  const family = Widget.family
  let presented = false
  const presentOnce = (element: any, policy: WidgetReloadPolicy) => {
    if (presented) return
    presented = true
    try {
      Widget.present(element, { reloadPolicy: policy })
    } catch (e) {
      console.log("CTExcel Widget.present error:", String(e))
      try {
        Widget.present(
          <VStack
            alignment="leading"
            spacing={4}
            padding={14}
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            widgetBackground="systemBackground"
          >
            <Text font={11} fontWeight="bold" foregroundStyle="label">
              CTExcel
            </Text>
            <Text font={12} foregroundStyle="secondaryLabel">
              视图渲染失败，请打开 App 检查设置
            </Text>
          </VStack>,
          { reloadPolicy: retryPolicy }
        )
      } catch {
        // ignore if host does not implement Widget.present
      }
    }
  }

  if (!settings.mobile?.trim() && !settings.cookie?.trim()) {
    presentOnce(
      <MessageView
        title="还没有配置账号"
        hint="打开 App 运行「CTExcel 套餐」，在设置里填写手机号和密码。"
        appearance={settings.widgetAppearance}
      />,
      reloadPolicy
    )
    exitIfWidget()
    return
  }

  const cached = loadCache()

  // Without any saved session or password there is nothing to log in with.
  if (!settings.cookie?.trim() && !hasSavedSession() && !hasPassword()) {
    if (cached) {
      presentOnce(
        <BundleView
          data={cached}
          settings={settings}
          family={family}
          stale
          styleOverride={styleOverride}
        />,
        retryPolicy
      )
    } else {
      presentOnce(
        <MessageView
          title="还没有配置账号"
          hint="打开 App 运行「CTExcel 套餐」，在设置里填写手机号和密码。"
          appearance={settings.widgetAppearance}
        />,
        retryPolicy
      )
    }
    exitIfWidget()
    return
  }

  const fetchPromise = fetchBundle(settings, {
    inWidget: true,
    deadlineMs: Date.now() + BG_LOGIN_BUDGET_MS,
  })

  if (cached) {
    // Wait briefly so normal cookie fetches show fresh data immediately, but
    // never risk hitting WidgetKit's "timed out waiting for a view" deadline.
    const fresh = await withBudget(fetchPromise, CACHE_FETCH_WAIT_MS)
    if (fresh?.ok) {
      saveCache(fresh.bundle)
      presentOnce(
        <BundleView
          data={fresh.bundle}
          settings={settings}
          family={family}
          styleOverride={styleOverride}
        />,
        reloadPolicy
      )
      exitIfWidget()
      return
    }

    presentOnce(
      <BundleView
        data={cached}
        settings={settings}
        family={family}
        stale
        styleOverride={styleOverride}
      />,
      retryPolicy
    )

    // View is already submitted; if re-login/fetch was still running, allow
    // the remaining budget so refreshed session + cache persist for next run.
    if (fresh === null) {
      const bg = await withBudget(fetchPromise, Math.max(500, BG_LOGIN_BUDGET_MS - CACHE_FETCH_WAIT_MS))
      if (bg?.ok) saveCache(bg.bundle)
    }
    exitIfWidget()
    return
  }

  const cold = await withBudget(fetchPromise, COLD_FETCH_WAIT_MS)
  if (cold?.ok) {
    saveCache(cold.bundle)
    presentOnce(
      <BundleView
        data={cold.bundle}
        settings={settings}
        family={family}
        styleOverride={styleOverride}
      />,
      reloadPolicy
    )
    exitIfWidget()
    return
  }

  presentOnce(
    <MessageView
      title="获取数据失败"
      hint={cold ? cold.error : "请求超时，请打开 App 登录后重试。"}
      appearance={settings.widgetAppearance}
    />,
    retryPolicy
  )
  exitIfWidget()
}

render().catch(error => {
  console.log("CTExcel widget error:", String(error))
  try {
    Widget.present(
      <MessageView title="获取数据失败" hint={String(error)} />,
      {
        reloadPolicy: {
          policy: "after",
          date: new Date(Date.now() + 15 * 60 * 1000),
        },
      }
    )
  } catch {
    // ignore
  }
  exitIfWidget()
})
