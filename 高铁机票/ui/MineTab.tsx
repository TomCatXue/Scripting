import {
  Button,
  HStack,
  Image,
  NavigationStack,
  Text,
  VStack,
} from "scripting"
import { hasRailCookies } from "../railway12306"
import { countTripsByKind, loadSettings, loadSyncState, loadTrips } from "../store"
import { upcomingTrips } from "../model"
import { C, FONT } from "../theme"
import { Card, NavRow, Note, Page, Rows, Tag, Title } from "./kit"
import { SettingsPage } from "./SettingsPage"
import { AddTripPage } from "./AddTripPage"
import { WidgetsPage } from "./WidgetsPage"
import { PlatformList } from "./PlatformsPage"

export function MineTab(props: {
  trips: ReturnType<typeof loadTrips>
  revision: number
  refreshing: boolean
  onClose: () => void
  onRefresh: () => Promise<void>
  onChanged: () => void
}) {
  const settings = loadSettings()
  const sync = loadSyncState()
  const counts = countTripsByKind(props.trips)
  const active = upcomingTrips(props.trips)
  const railOn = hasRailCookies()
  const railState = !railOn ? "未登录" : sync.last12306Error ? (/失效|登录|验证/.test(sync.last12306Error) ? "登录已失效" : "上次更新失败") : "已登录"
  const calendarState = settings.calendarIds.length ? (sync.lastCalendarError ? "读取失败" : `已选 ${settings.calendarIds.length} 个日历`) : "未选择"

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

        <Title text="平台账号与来源" more={`${railOn ? "12306 已登录" : "未登录 12306"}`} />
        <PlatformList trips={props.trips} onChanged={props.onChanged} />

        <Title text="导入与工具" />
        <Rows>
          <NavRow
            icon="plus"
            iconColor={C.blue}
            title="手动 / 文本 / 登机牌导入"
            sub="没有日历、网页或接口时，也能把行程加入本机"
            destination={<AddTripPage onChanged={props.onChanged} />}
          />
        </Rows>

        <Title text="外观与小组件" />
        <Rows>
          <NavRow icon="rectangle.3.group" iconColor={C.blue} title="小组件样式与预览" sub="小/中/大/锁屏实时预览，设为各尺寸默认" value="预览" destination={<WidgetsPage onChanged={props.onChanged} />} />
          <NavRow icon="gearshape" iconColor={C.blue} title="小组件、隐私与刷新" sub="默认样式、刷新间隔、姓名脱敏" destination={<SettingsPage onChanged={props.onChanged} />} />
        </Rows>

        <Note text="平台能力按证据分级：12306 为官方直连；携程 / 飞猪 / 去哪儿 / 同程为官方网页登录；航旅纵横 / 飞常准 / 智行 / 高铁管家为日历桥接；Apple 钱包为本地 .pkpass 导入。未验证的网页行程读取会明确标注为实验能力。" />
        <Note text="所有行程、设置和缓存都保存在本机。12306 Cookie、.pkpass 条码和手动导入码值保存在 Keychain；不会上传到自建服务器。" />
      </Page>
    </NavigationStack>
  )
}
