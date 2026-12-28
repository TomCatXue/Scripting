import {
  Button,
  HStack,
  Image,
  NavigationLink,
  NavigationStack,
  Spacer,
  Text,
  VStack,
  useState,
} from "scripting"
import { hasRailCookies, clearRailCookies } from "../railway12306"
import { countTripsByKind, loadSettings, loadSyncState, loadTrips, patchSyncState, saveTrips, syncSnapshot } from "../store"
import { upcomingTrips } from "../model"
import { C, FONT } from "../theme"
import { ActionRow, Card, NavRow, Note, Page, Rows, Tag, Title } from "./kit"
import { Login12306Page } from "./Login12306"
import { CalendarPage } from "./CalendarPage"
import { SettingsPage } from "./SettingsPage"
import { AddTripPage } from "./AddTripPage"

function ago(at: number): string {
  if (!at) return "尚未同步"
  const minutes = Math.floor((Date.now() - at) / 60_000)
  if (minutes < 1) return "刚刚同步"
  if (minutes < 60) return `${minutes} 分钟前同步`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前同步`
  return `${Math.floor(hours / 24)} 天前同步`
}

export function MineTab(props: {
  trips: ReturnType<typeof loadTrips>
  revision: number
  refreshing: boolean
  onClose: () => void
  onRefresh: () => Promise<void>
  onChanged: () => void
}) {
  const [note, setNote] = useState("")
  const settings = loadSettings()
  const sync = loadSyncState()
  const counts = countTripsByKind(props.trips)
  const active = upcomingTrips(props.trips)
  const railOn = hasRailCookies()
  const railState = !railOn ? "未登录" : sync.last12306Error ? (/失效|登录|验证/.test(sync.last12306Error) ? "登录已失效" : "上次更新失败") : "已登录"
  const calendarState = settings.calendarIds.length ? (sync.lastCalendarError ? "读取失败" : `已选 ${settings.calendarIds.length} 个日历`) : "未选择"

  async function logoutRail() {
    const ok = await Dialog.confirm({
      title: "退出 12306？",
      message: "会清除本机保存的 12306 登录 Cookie，并删除缓存的 12306 行程；不影响 12306 官方账号和日历导入的其他行程。",
      confirmLabel: "退出登录",
      cancelLabel: "取消",
    })
    if (!ok) return
    clearRailCookies()
    const next = loadTrips().filter(trip => trip.source !== "12306")
    saveTrips(next)
    patchSyncState({ last12306Error: undefined, last12306At: 0 })
    syncSnapshot()
    setNote("已退出 12306，本机缓存已清除。")
    props.onChanged()
  }

  return (
    <NavigationStack>
      <Page
        title="我的"
        hue="#0A84FF"
        onClose={props.onClose}
        refreshable={props.onRefresh}
        trailing={<Button title="更新" systemImage="arrow.clockwise" disabled={props.refreshing} action={() => { void props.onRefresh() }} />}
      >
        <Card inner={20}>
          <HStack spacing={14}>
            <VStack frame={{ width: 62, height: 62 }} background={{ style: "#0A84FF", shape: { type: "rect", cornerRadius: 20, style: "continuous" } }}>
              <Image systemName="airplane" font={30} fontWeight="semibold" foregroundStyle="white" />
            </VStack>
            <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={FONT.hero} fontWeight="bold">高铁机票</Text>
              <Text font={FONT.label} foregroundStyle={C.secondary}>{`${active.length} 个待出发 · ${counts.flight} 航班 · ${counts.rail} 火车`}</Text>
              <HStack spacing={6}>
                <Tag text={railState} color={railOn && !sync.last12306Error ? C.green : C.orange} />
                <Tag text={calendarState} color={settings.calendarIds.length ? C.blue : C.secondary} />
              </HStack>
            </VStack>
          </HStack>
        </Card>

        <Title text="账号与来源" />
        <Rows>
          <NavRow
            icon="tram.fill"
            iconColor={C.red}
            title="12306"
            sub={railOn ? `${railState} · ${ago(sync.last12306At)}` : "官方扫码或网页登录，只读本人行程"}
            value={railOn ? "管理" : "登录"}
            destination={<Login12306Page onDone={props.onChanged} />}
          />
          {railOn ? (
            <ActionRow icon="arrow.clockwise" iconColor={C.blue} title="更新 12306 行程" sub={sync.last12306Error || "只读同步未出行订单"} action={() => { void props.onRefresh() }} disabled={props.refreshing} />
          ) : null}
          {railOn ? <ActionRow icon="rectangle.portrait.and.arrow.right" iconColor={C.red} title="退出 12306" action={() => { void logoutRail() }} /> : null}
          <NavRow
            icon="calendar"
            iconColor="#5E5CE6"
            title="航旅纵横 / 其他平台"
            sub={settings.calendarTitles.length ? settings.calendarTitles.join("、") : "通过系统日历桥接行程，不抓取私有接口"}
            value={settings.calendarIds.length ? `${settings.calendarIds.length} 个` : "选择"}
            destination={<CalendarPage onChanged={props.onChanged} />}
          />
          <NavRow
            icon="wallet.pass"
            iconColor={C.orange}
            title="Apple 钱包登机牌"
            sub="导入 .pkpass 的官方字段和真实条码"
            destination={<AddTripPage onChanged={props.onChanged} />}
          />
          <NavRow
            icon="plus"
            iconColor={C.blue}
            title="手动 / 文本导入"
            sub="没有日历或接口时，也能把行程加入本机"
            destination={<AddTripPage onChanged={props.onChanged} />}
          />
        </Rows>

        <Title text="外观与小组件" />
        <Rows>
          <NavRow icon="gearshape" iconColor={C.blue} title="小组件、隐私与刷新" sub="默认样式、刷新间隔、姓名脱敏" destination={<SettingsPage onChanged={props.onChanged} />} />
        </Rows>

        {note ? <Note text={note} /> : null}
        <Note text="航旅纵横目前没有面向个人的公开行程 API，移动 H5 已跳转下载页；本项目不调用其私有加密接口。通过官方写入系统日历的行程读取数据，稳定且权限最小。" />
        <Note text="所有行程、设置和缓存都保存在本机。12306 Cookie、.pkpass 条码和手动导入码值保存在 Keychain；不会上传到自建服务器。" />
      </Page>
    </NavigationStack>
  )
}
