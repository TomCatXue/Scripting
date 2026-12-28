import { Script, Text, VStack, Widget } from "scripting"
import { WidgetView } from "./ui/widgetViews"
import { consumeWidgetForceRefresh, getWidgetIndex, loadSettings, loadSnapshot } from "./store"
import { hasRailCookies } from "./railway12306"
import { refreshWidget12306 } from "./sync"
import { defaultStyleFor } from "./widgetStyles"

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: any = null
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), ms) }),
  ]).finally(() => {
    if (timer !== null) clearTimeout(timer)
  })
}

async function run() {
  const settings = loadSettings()
  const family = String(Widget.family ?? "systemSmall")
  const parameter = Widget.parameter === undefined || Widget.parameter === null ? "" : String(Widget.parameter)
  const force = consumeWidgetForceRefresh()
  let snapshot = loadSnapshot()
  const interval = Math.max(5, settings.refreshIntervalMin) * 60_000
  const stale = !snapshot || Date.now() - snapshot.updatedAt >= interval
  if (settings.widgetAutoRefresh && hasRailCookies() && (force || stale)) {
    const budget = snapshot ? 2800 : 5000
    const refreshed = await withTimeout(refreshWidget12306(), budget)
    if (refreshed?.ok && refreshed.snapshot) snapshot = refreshed.snapshot
  }
  const view = (
    <VStack widgetURL={Script.createRunURLScheme(Script.name)} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <WidgetView
        snapshot={snapshot}
        family={family}
        parameter={parameter}
        selectedIndex={getWidgetIndex()}
        fallbackStyle={defaultStyleFor(family, settings)}
      />
    </VStack>
  )
  Widget.present(view, {
    reloadPolicy: { policy: "after", date: new Date(Date.now() + interval) },
  })
  Script.exit()
}

run().catch(error => {
  try {
    Widget.present(
      <VStack alignment="leading" spacing={4} padding={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground">
        <Text font={13} fontWeight="bold">高铁机票</Text>
        <Text font={11} foregroundStyle="secondaryLabel">打开 App 查看行程</Text>
      </VStack>,
      { reloadPolicy: { policy: "after", date: new Date(Date.now() + 15 * 60_000) } },
    )
  } catch { }
  try { Script.exit() } catch { }
})
