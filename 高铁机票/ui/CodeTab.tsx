import {
  Button,
  HStack,
  Image,
  Navigation,
  NavigationStack,
  QRImage,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
  useState,
} from "scripting"
import {
  KIND_META,
  SOURCE_META,
  dayLabel,
  isActiveTrip,
  routeText,
  sortTrips,
  timeOf,
  tripStatusOf,
  type Trip,
} from "../model"
import {
  codeFormatLabel,
  getCodeForTrip,
  removeTripCode,
  saveTripCode,
  tripCodeKey,
  type StoredTripCode,
} from "../codes"
import { syncSnapshot } from "../store"
import { C, FONT, GAP } from "../theme"
import { barRuns, code128B } from "../utils/code128"
import { Card, EmptyState, NavRow, Note, Page, Rows, Tag, Title, WideButton } from "./kit"
import { AddTripPage } from "./AddTripPage"
import { TripTicketStub } from "./tripCard"
import { PlatformsPage } from "./PlatformsPage"
import { PlatformIcon } from "./platformIcon"
import { connectedPlatforms, officialUrlForTrip } from "../platforms"

function Bars(props: { value: string; width: number; height: number }) {
  let runs: Array<{ black: boolean; width: number }> = []
  try { runs = barRuns(code128B(props.value)) } catch { return <Text font={FONT.note} foregroundStyle={C.secondary}>该码值无法用 Code 128 编码</Text> }
  if (!runs.length) return null
  const total = runs.reduce((sum, run) => sum + run.width, 0)
  const unit = props.width / total
  return (
    <HStack spacing={0} frame={{ width: props.width, height: props.height }} background="white">
      {runs.map((run, index) => (
        <VStack key={`${index}-${run.width}`} frame={{ width: run.width * unit, height: props.height }} background={run.black ? "black" : "white"} />
      ))}
    </HStack>
  )
}

function codeSubtitle(code: StoredTripCode): string {
  const alt = code.altText ? ` · ${code.altText}` : ""
  const source = code.source === "pkpass" ? "Apple 钱包登机牌" : code.source === "12306" ? "12306 官方签发" : "手动导入"
  return `${source} · ${codeFormatLabel(code.format)}${alt}`
}

function codeImage(code: StoredTripCode): UIImage | null {
  if (!code.imageBase64) return null
  try {
    const data = Data.fromBase64String(code.imageBase64)
    return data ? UIImage.fromData(data) : null
  } catch {
    return null
  }
}

function BigCodeView(props: { trip: Trip; code: StoredTripCode }) {
  const dismiss = Navigation.useDismiss()
  const width = Math.min(Device.screen.width - 36, 390)
  const image = codeImage(props.code)
  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="white" contentShape="rect" onTapGesture={dismiss}>
      <VStack spacing={18} padding={18} foregroundStyle="black">
        <Text font={22} fontWeight="bold" foregroundStyle="black">{props.trip.code}</Text>
        {image ? (
          <Image image={image} resizable antialiased interpolation="high" scaleToFit frame={{ width: Math.min(Device.screen.width - 64, 320), height: Math.min(Device.screen.width - 64, 320) }} />
        ) : props.code.format === "qr" ? (
          <QRImage data={props.code.value} size={Math.min(Device.screen.width - 64, 320)} />
        ) : props.code.format === "code128" ? (
          <Bars value={props.code.value} width={width} height={150} />
        ) : (
          <Image systemName="exclamationmark.triangle.fill" font={64} foregroundStyle="gray" />
        )}
        <Text font={16} fontWeight="semibold" foregroundStyle="black" multilineTextAlignment="center">
          {image || props.code.format === "qr" || props.code.format === "code128" ? (props.code.altText || props.code.notice || "请调高屏幕亮度后出示") : "该格式暂不能在本机重绘，请打开官方 App 或 Apple 钱包"}
        </Text>
        <Text font={13} foregroundStyle="gray" multilineTextAlignment="center">点任意位置关闭</Text>
      </VStack>
    </ZStack>
  )
}

export function CodeTab(props: { trips: Trip[]; onClose: () => void; onChanged: () => void }) {
  const now = Date.now()
  const active = sortTrips(props.trips.filter(trip => isActiveTrip(trip, now) || !!getCodeForTrip(trip)), now)
  const connected = connectedPlatforms(props.trips)
  const [selectedId, setSelectedId] = useState(() => active[0]?.id ?? "")
  const selected = active.find(trip => trip.id === selectedId) ?? active[0]
  const code = selected ? getCodeForTrip(selected) : null

  async function setManualCode(trip: Trip) {
    const raw = await Dialog.prompt({
      title: "导入官方出行码",
      message: "只粘贴官方 App、官方邮件或 .pkpass 中的码值。动态码过期后请重新导入；不会根据订单号生成假码。",
      placeholder: "二维码 / 条码内容",
      confirmLabel: "保存到钥匙串",
      cancelLabel: "取消",
    }).catch(() => null)
    if (!raw?.trim()) return
    saveTripCode(tripCodeKey(trip), {
      value: raw.trim(),
      format: "qr",
      source: "manual",
      importedAt: Date.now(),
    })
    syncSnapshot()
    props.onChanged()
  }

  async function clearCode(trip: Trip) {
    const ok = await Dialog.confirm({
      title: "清除这个码值？",
      message: "只会删除本机钥匙串里的码值，不影响行程。",
      confirmLabel: "清除",
      cancelLabel: "取消",
    })
    if (!ok) return
    removeTripCode(tripCodeKey(trip))
    syncSnapshot()
    props.onChanged()
  }

  async function openOfficial(trip: Trip) {
    try {
      await Safari.openURL(officialUrlForTrip(trip))
    } catch { }
  }

  return (
    <NavigationStack>
      <Page title="出行码" hue={selected ? KIND_META[selected.kind].color : "#0A84FF"} onClose={props.onClose}>
        <VStack alignment="leading" spacing={4} padding={{ horizontal: 4 }}>
          <Text font={30} fontWeight="bold">{selected ? selected.code || KIND_META[selected.kind].name : "还没有可出示的行程"}</Text>
          <Text font={FONT.text} foregroundStyle={C.secondary}>
            {selected ? `${routeText(selected)} · ${dayLabel(selected.departAt, now)} ${timeOf(selected.departAt)}` : "先登录 12306、选择日历或添加行程。"}
          </Text>
        </VStack>

        {active.length ? (
          <ScrollView axes="horizontal" scrollIndicator="hidden" scrollClipDisabled>
            <HStack spacing={8} padding={{ horizontal: 2, vertical: 2 }}>
              {active.map(trip => {
                const chosen = trip.id === selected?.id
                return (
                  <Button key={trip.id} buttonStyle="plain" action={() => setSelectedId(trip.id)}>
                    <Text
                      font={FONT.text}
                      fontWeight="semibold"
                      foregroundStyle={chosen ? "white" : C.label}
                      padding={{ horizontal: 14, vertical: 8 }}
                      background={{ style: chosen ? KIND_META[trip.kind].color : C.fill, shape: { type: "capsule", style: "continuous" } }}
                      contentShape="capsule"
                    >
                      {trip.code || KIND_META[trip.kind].name}
                    </Text>
                  </Button>
                )
              })}
            </HStack>
          </ScrollView>
        ) : null}

        {selected ? (
          <VStack spacing={GAP}>
            <TripTicketStub trip={selected} now={now} />
            <Card inner={0}>
              <VStack spacing={0}>
                <HStack spacing={10} padding={{ horizontal: 16, top: 15, bottom: 10 }}>
                  <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font={FONT.note} foregroundStyle={C.secondary}>{selected.kind === "flight" ? "电子登机牌" : "电子客票"}</Text>
                    <Text font={FONT.title} fontWeight="bold">{code ? (code.source === "12306" ? "已获取 12306 电子客票二维码" : "已保存真实码值") : "动态码请打开官方 App"}</Text>
                  </VStack>
                  <Tag text={SOURCE_META[selected.source]?.name ?? selected.source} color={KIND_META[selected.kind].color as any} />
                </HStack>
                <HStack spacing={0} padding={{ horizontal: 16, vertical: 6 }}>
                  <VStack spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font={FONT.note} foregroundStyle={C.secondary}>乘客</Text>
                    <Text font={FONT.text} fontWeight="semibold" lineLimit={1}>{selected.passengers?.[0] || "本人"}</Text>
                  </VStack>
                  <VStack spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font={FONT.note} foregroundStyle={C.secondary}>{selected.kind === "flight" ? "登机口" : "检票口"}</Text>
                    <Text font={FONT.text} fontWeight="semibold" lineLimit={1}>{selected.gate || "待定"}</Text>
                  </VStack>
                  <VStack spacing={1} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
                    <Text font={FONT.note} foregroundStyle={C.secondary}>座位</Text>
                    <Text font={FONT.text} fontWeight="semibold" lineLimit={1}>{selected.seat || "待定"}</Text>
                  </VStack>
                </HStack>
                <VStack frame={{ height: 0.5 }} background={C.separator} />
                {code ? (
                  <VStack spacing={12} padding={{ horizontal: 16, vertical: 18 }} frame={{ maxWidth: "infinity" }}>
                    {codeImage(code) ? (
                      <Button buttonStyle="plain" action={() => { void Navigation.present({ element: <BigCodeView trip={selected} code={code} />, modalPresentationStyle: "fullScreen" }) }}>
                        <VStack spacing={8}>
                          <VStack padding={10} background="white" clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}>
                            <Image image={codeImage(code)!} resizable antialiased interpolation="high" scaleToFit frame={{ width: 190, height: 190 }} />
                          </VStack>
                          <Text font={FONT.label} foregroundStyle={C.secondary}>点二维码放大出示</Text>
                        </VStack>
                      </Button>
                    ) : code.format === "qr" ? (
                      <Button buttonStyle="plain" action={() => { void Navigation.present({ element: <BigCodeView trip={selected} code={code} />, modalPresentationStyle: "fullScreen" }) }}>
                        <VStack spacing={8}>
                          <VStack padding={10} background="white" clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}>
                            <QRImage data={code.value} size={190} />
                          </VStack>
                          <Text font={FONT.label} foregroundStyle={C.secondary}>点二维码放大出示</Text>
                        </VStack>
                      </Button>
                    ) : code.format === "code128" ? (
                      <Button buttonStyle="plain" action={() => { void Navigation.present({ element: <BigCodeView trip={selected} code={code} />, modalPresentationStyle: "fullScreen" }) }}>
                        <VStack spacing={8}>
                          <VStack padding={10} background="white" clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}>
                            <Bars value={code.value} width={280} height={82} />
                          </VStack>
                          <Text font={FONT.label} foregroundStyle={C.secondary}>点条码放大出示</Text>
                        </VStack>
                      </Button>
                    ) : (
                      <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
                        <Image systemName="exclamationmark.triangle.fill" font={42} foregroundStyle={C.orange} />
                        <Text font={FONT.text} fontWeight="semibold">此登机牌使用 {codeFormatLabel(code.format)}</Text>
                        <Text font={FONT.label} foregroundStyle={C.secondary} multilineTextAlignment="center">本机暂不能重绘该格式，请打开 Apple 钱包或航司/航旅纵横官方 App 出示。</Text>
                      </VStack>
                    )}
                    <Text font={FONT.label} foregroundStyle={C.secondary} multilineTextAlignment="center">{codeSubtitle(code)}</Text>
                    {code.notice ? <Text font={FONT.note} foregroundStyle={C.orange} multilineTextAlignment="center">{code.notice}</Text> : null}
                    <Text font={FONT.note} foregroundStyle={C.tertiary} multilineTextAlignment="center">码值只保存在本机 Keychain；动态码可能过期，请以官方 App 为准。</Text>
                    <HStack spacing={8}>
                      <Button title="更新码值" systemImage="square.and.pencil" action={() => { void setManualCode(selected) }} />
                      <Button title="清除码值" systemImage="trash" role="destructive" action={() => { void clearCode(selected) }} />
                    </HStack>
                  </VStack>
                ) : (
                  <VStack spacing={12} padding={{ horizontal: 18, vertical: 20 }} frame={{ maxWidth: "infinity" }}>
                    <VStack frame={{ width: 58, height: 58 }} background={{ style: C.fill, shape: { type: "circle", style: "continuous" } }}>
                      <Image systemName="lock.shield" font={26} fontWeight="semibold" foregroundStyle={C.secondary} />
                    </VStack>
                    <Text font={FONT.title} fontWeight="bold" multilineTextAlignment="center">动态码只由官方生成</Text>
                    <Text font={FONT.text} foregroundStyle={C.secondary} multilineTextAlignment="center" fixedSize={{ horizontal: false, vertical: true }}>
                      12306 乘车码、航旅纵横电子登机牌会在官方 App 内实时刷新。本脚本不会用订单号、证件号或航班号拼造二维码。
                    </Text>
                    <WideButton title={selected.kind === "rail" ? "打开 12306" : "打开航旅纵横"} icon="arrow.up.right.square" action={() => { void openOfficial(selected) }} />
                    <Button title="导入官方静态码值" systemImage="qrcode" action={() => { void setManualCode(selected) }} />
                  </VStack>
                )}
              </VStack>
            </Card>
            <Note text="登机牌/乘车码可能让你通过安检或乘车，请勿截图分享给不认识的人。航旅纵横与 12306 的动态码仅在其官方 App 内出示。" />
          </VStack>
        ) : (
          <EmptyState
            icon={connected.length ? "checkmark.shield" : "qrcode"}
            title={connected.length ? "平台已连接，等待出行码" : "还没有出行码"}
            text={connected.length
              ? `已连接 ${connected.length} 个平台。进入对应平台读取行程，12306 登录后会自动获取官方电子客票二维码。`
              : "先连接行程，再在详情里导入官方静态码值或 .pkpass 登机牌。"}
          >
            {connected.length ? (
              <HStack spacing={8}>
                {connected.map(item => <PlatformIcon key={item.id} id={item.id} size={38} />)}
              </HStack>
            ) : null}
            <Rows>
              <NavRow icon="person.2.fill" iconColor={C.blue} title="平台账号与授权" sub="登录 12306、携程、飞猪等，或授权行程日历" destination={<PlatformsPage onChanged={props.onChanged} />} />
              <NavRow icon="plus" iconColor={C.blue} title="添加 / 导入行程" sub="手动填写或导入 .pkpass 登机牌" destination={<AddTripPage onChanged={props.onChanged} />} />
            </Rows>
          </EmptyState>
        )}
      </Page>
    </NavigationStack>
  )
}
