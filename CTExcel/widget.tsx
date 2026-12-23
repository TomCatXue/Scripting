import { Widget, WidgetReloadPolicy } from "scripting"
import { loadCache, loadSettings, resolveWidgetStyle, saveCache, fetchBundle } from "./shared"
import { BundleView, MessageView } from "./ui"

async function render() {
  const settings = loadSettings()
  const styleOverride = resolveWidgetStyle(Widget.parameter, settings.widgetStyle)
  const interval = Math.max(15, Number(settings.refreshInterval) || 30)
  const reloadPolicy: WidgetReloadPolicy = {
    policy: "after",
    date: new Date(Date.now() + interval * 60 * 1000),
  }
  // Fetch/login failed: come back at the minimum interval instead of waiting
  // a full cycle, so an expired session gets re-logged-in in the background
  // as soon as the system allows.
  const retryPolicy: WidgetReloadPolicy = {
    policy: "after",
    date: new Date(Date.now() + Math.min(interval, 15) * 60 * 1000),
  }

  const size = Widget.displaySize
  const family = Widget.family

  if (!settings.mobile?.trim() && !settings.cookie?.trim()) {
    Widget.present(
      <MessageView
        title="还没有配置账号"
        hint="打开 App 运行「CTExcel 套餐」，在设置里填写手机号和密码。"
        size={size}
        accent={settings.accentColor}
        appearance={settings.widgetAppearance}
      />,
      reloadPolicy
    )
    return
  }

  // fetchBundle reuses the saved session, and when the data/session has
  // expired it logs in again with the saved account + password (captcha
  // auto-recognized) before fetching fresh data — all in the background.
  const result = await fetchBundle(settings)

  if (result.ok) {
    saveCache(result.bundle)
    Widget.present(
      <BundleView
        data={result.bundle}
        settings={settings}
        size={size}
        family={family}
        styleOverride={styleOverride}
      />,
      reloadPolicy
    )
    return
  }

  const cached = loadCache()
  if (cached) {
    Widget.present(
      <BundleView
        data={cached}
        settings={settings}
        size={size}
        family={family}
        stale
        styleOverride={styleOverride}
      />,
      retryPolicy
    )
    return
  }

  Widget.present(
    <MessageView
      title="获取数据失败"
      hint={result.error}
      size={size}
      accent={settings.accentColor}
      appearance={settings.widgetAppearance}
    />,
    retryPolicy
  )
}

render()
