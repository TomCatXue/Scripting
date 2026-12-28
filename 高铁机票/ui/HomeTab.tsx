import {
  Button,
  HStack,
  Image,
  NavigationLink,
  NavigationStack,
  ProgressView,
  Spacer,
  Text,
  VStack,
  useState,
} from "scripting"
import {
  countdownLabel,
  dayLabel,
  isActiveTrip,
  routeText,
  timeOf,
  upcomingTrips,
  type Trip,
  type TripKind,
} from "../model"
import { C, FONT } from "../theme"
import { Card, EmptyState, NavRow, Note, Page, Rows, Title } from "./kit"
import { TripHeroCard, TripRowContent } from "./tripCard"
import { TripDetailPage } from "./TripDetailPage"
import { AddTripPage } from "./AddTripPage"
import { PlatformsPage } from "./PlatformsPage"
import { PlatformIcon } from "./platformIcon"
import { connectedPlatforms } from "../platforms"
import { loadSyncState } from "../store"

type Filter = "all" | TripKind

function greeting(now: Date): string {
  const hour = now.getHours()
  if (hour < 5 || hour >= 18) return "晚上好"
  if (hour < 11) return "早上好"
  if (hour < 14) return "中午好"
  return "下午好"
}

export function HomeTab(props: {
  trips: Trip[]
  loading: boolean
  refreshing: boolean
  onClose: () => void
  onRefresh: () => Promise<void>
  onChanged: () => void
  firstTrip?: string
}) {
  const [filter, setFilter] = useState<Filter>("all")
  const now = Date.now()
  const active = upcomingTrips(props.trips, now)
  const shown = active.filter(trip => filter === "all" || trip.kind === filter)
  const past = props.trips.filter(trip => !isActiveTrip(trip, now)).filter(trip => filter === "all" || trip.kind === filter)
  const next = active[0]
  const connected = connectedPlatforms(props.trips)
  const sync = loadSyncState()
  const syncError = sync.last12306Error || sync.lastCalendarError

  const filters: Array<[Filter, string]> = [["all", "全部"], ["flight", "航班"], ["rail", "火车"]]
  const summary = next
    ? `${countdownLabel(next.departAt, now)}${next.code ? ` · ${next.code}` : ""}`
    : props.loading
      ? "正在读取行程"
      : "还没有即将出发的行程"

  return (
    <NavigationStack>
      <Page
        title="行程"
        hue="#0A84FF"
        onClose={props.onClose}
        refreshable={props.onRefresh}
        trailing={
          <NavigationLink destination={<AddTripPage onChanged={props.onChanged} />} buttonStyle="plain">
            <HStack spacing={4}>
              <Image systemName="plus" font={16} fontWeight="semibold" />
              <Text font={FONT.text} fontWeight="semibold">添加</Text>
            </HStack>
          </NavigationLink>
        }
      >
        <VStack alignment="leading" spacing={4} padding={{ horizontal: 4, bottom: 2 }}>
          <Text font={FONT.text} fontWeight="semibold" foregroundStyle={C.blue}>{greeting(new Date(now))}</Text>
          <Text font={30} fontWeight="bold" lineLimit={2}>{summary}</Text>
          <Text font={FONT.text} foregroundStyle={C.secondary}>
            {next ? `${routeText(next)} · ${dayLabel(next.departAt, now)} ${timeOf(next.departAt)}` : "登录 12306、选择行程日历，或导入登机牌和行程文本。"}
          </Text>
        </VStack>

        {props.refreshing ? (
          <HStack spacing={7} padding={{ horizontal: 4 }}>
            <ProgressView controlSize="mini" />
            <Text font={FONT.note} foregroundStyle={C.secondary}>正在更新行程…</Text>
          </HStack>
        ) : null}
        {syncError ? (
          <HStack spacing={7} padding={{ horizontal: 4 }}>
            <Image systemName="exclamationmark.triangle.fill" font={13} foregroundStyle={C.orange} />
            <Text font={FONT.note} foregroundStyle={C.orange} lineLimit={2}>{syncError}</Text>
          </HStack>
        ) : null}

        {next ? <TripHeroCard trip={next} now={now} /> : null}

        <HStack spacing={8} padding={{ horizontal: 4, top: 2 }}>
          {filters.map(([value, label]) => {
            const selected = filter === value
            return (
              <Button key={value} buttonStyle="plain" action={() => setFilter(value)}>
                <Text
                  font={FONT.text}
                  fontWeight="semibold"
                  foregroundStyle={selected ? "white" : C.label}
                  padding={{ horizontal: 14, vertical: 8 }}
                  background={{ style: selected ? C.blue : C.fill, shape: { type: "capsule", style: "continuous" } }}
                  contentShape="capsule"
                >
                  {label}
                </Text>
              </Button>
            )
          })}
          <Spacer />
          <Text font={FONT.label} foregroundStyle={C.secondary} padding={{ top: 8 }}>{`${shown.length} 个行程`}</Text>
        </HStack>

        {props.loading && !props.trips.length ? (
          <Card inner={26}><VStack spacing={10} frame={{ maxWidth: "infinity" }}><ProgressView /><Text font={FONT.text} foregroundStyle={C.secondary}>正在同步行程…</Text></VStack></Card>
        ) : null}

        {!props.loading && !props.trips.length ? (
          <EmptyState
            icon={connected.length ? "checkmark.shield" : "airplane.circle"}
            title={connected.length ? "账号已连接，等待读取行程" : "还没有行程"}
            text={connected.length
              ? `已连接 ${connected.length} 个平台。下拉更新，或进入对应平台同步官方行程页 / 日历。`
              : "12306 可直接扫码登录；携程、飞猪、去哪儿、同程支持官方网页登录，航旅纵横等可把行程写入系统日历。"}
          >
            <VStack spacing={8} frame={{ maxWidth: "infinity" }} padding={{ top: 8 }}>
              {connected.length ? (
                <HStack spacing={8} padding={{ bottom: 4 }}>
                  {connected.map(item => <PlatformIcon key={item.id} id={item.id} size={38} />)}
                </HStack>
              ) : null}
              <Rows>
                <NavRow icon="person.2.fill" iconColor={C.blue} title="平台账号与授权" sub="登录 12306、携程、飞猪等，或授权行程日历" destination={<PlatformsPage onChanged={props.onChanged} />} />
                <NavRow icon="plus" iconColor={C.blue} title="添加 / 导入行程" sub="手动填写、粘贴行程文本或导入 .pkpass 登机牌" destination={<AddTripPage onChanged={props.onChanged} />} />
              </Rows>
            </VStack>
          </EmptyState>
        ) : null}

        {props.trips.length && !shown.length ? (
          <Card inner={16}>
            <HStack spacing={10}>
              <Image systemName="clock" font={18} foregroundStyle={C.secondary} />
              <Text font={FONT.text} foregroundStyle={C.secondary}>{`当前没有即将出发的${filter === "flight" ? "航班" : filter === "rail" ? "火车" : "行程"}，历史行程如下。`}</Text>
            </HStack>
          </Card>
        ) : null}

        {shown.length > 1 ? (
          <VStack alignment="leading" spacing={8}>
            <Title text="接下来" more={`${shown.length - 1} 个`} />
            <Card inner={0}>
              {shown.slice(1).map((trip, index) => (
                <VStack key={trip.id} spacing={0}>
                  {index ? <VStack frame={{ height: 0.5 }} padding={{ leading: 66 }} background={C.separator} /> : null}
                  <NavigationLink destination={<TripDetailPage trip={trip} onChanged={props.onChanged} />} buttonStyle="plain">
                    <TripRowContent trip={trip} now={now} />
                  </NavigationLink>
                </VStack>
              ))}
            </Card>
          </VStack>
        ) : null}

        {past.length ? (
          <VStack alignment="leading" spacing={8}>
            <Title text="历史行程" more={`${past.length} 个`} />
            <Card inner={0}>
              {past.map((trip, index) => (
                <VStack key={trip.id} spacing={0}>
                  {index ? <VStack frame={{ height: 0.5 }} padding={{ leading: 66 }} background={C.separator} /> : null}
                  <NavigationLink destination={<TripDetailPage trip={trip} onChanged={props.onChanged} />} buttonStyle="plain">
                    <TripRowContent trip={trip} now={now} showDate={false} />
                  </NavigationLink>
                </VStack>
              ))}
            </Card>
          </VStack>
        ) : null}

        <Note text="12306 只读同步；动态乘车码/登机码由官方 App 生成。手动导入或 .pkpass 中的真实码值可在「出行码」查看，不会上传到服务器。" />
      </Page>
    </NavigationStack>
  )
}
