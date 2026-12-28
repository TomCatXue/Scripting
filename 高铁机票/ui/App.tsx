import {
  Navigation,
  NavigationStack,
  Tab,
  TabView,
  Widget,
  useObservable,
  useEffect,
  useState,
} from "scripting"
import { loadTrips } from "../store"
import { refreshAll } from "../sync"
import { HomeTab } from "./HomeTab"
import { CodeTab } from "./CodeTab"
import { MineTab } from "./MineTab"
import { prepareRouteMapSnapshots } from "./routeMapCache"

function RootTabView(props: { initialTab?: string; trips: any[]; loading: boolean; refreshing: boolean; revision: number; onClose: () => void; onRefresh: () => Promise<void>; onChanged: () => void }) {
  const initial = props.initialTab === "code" || props.initialTab === "mine" ? props.initialTab : "trips"
  const tab = useObservable(initial)
  return (
    <TabView selection={tab as any} tint="systemBlue" tabViewStyle="sidebarAdaptable" tabBarMinimizeBehavior="onScrollDown">
      <Tab title="行程" systemImage="airplane" value="trips">
        <HomeTab trips={props.trips} loading={props.loading} refreshing={props.refreshing} onClose={props.onClose} onRefresh={props.onRefresh} onChanged={props.onChanged} />
      </Tab>
      <Tab title="出行码" systemImage="qrcode" value="code">
        <CodeTab trips={props.trips} onClose={props.onClose} onChanged={props.onChanged} />
      </Tab>
      <Tab title="我的" systemImage="person.crop.circle" value="mine">
        <MineTab trips={props.trips} revision={props.revision} refreshing={props.refreshing} onClose={props.onClose} onRefresh={props.onRefresh} onChanged={props.onChanged} />
      </Tab>
    </TabView>
  )
}

export function App(props: { initialTab?: string }) {
  const dismiss = Navigation.useDismiss()
  const [trips, setTrips] = useState<any[]>(() => loadTrips())
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [revision, setRevision] = useState(0)

  function reload() {
    setTrips(loadTrips())
    setRevision(value => value + 1)
    try { Widget.reloadAll() } catch { }
  }

  async function refresh() {
    if (refreshing) return
    setRefreshing(true)
    try {
      await refreshAll({ force: true })
      reload()
    } catch {
      reload()
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    let alive = true
    reload()
    void (async () => {
      try {
        await refreshAll({ force: false })
      } catch {
        // 网络失败时继续展示本地缓存
      }
      if (alive) {
        setTrips(loadTrips())
        setRevision(value => value + 1)
        setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    void prepareRouteMapSnapshots(trips).then(changed => {
      if (!alive || !changed) return
      try { Widget.reloadAll() } catch { }
    })
    return () => { alive = false }
  }, [trips])

  return (
    <RootTabView
      initialTab={props.initialTab}
      trips={trips}
      loading={loading}
      refreshing={refreshing}
      revision={revision}
      onClose={dismiss}
      onRefresh={refresh}
      onChanged={reload}
    />
  )
}
