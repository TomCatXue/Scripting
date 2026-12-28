import {
  Button,
  HStack,
  Image,
  Navigation,
  NavigationLink,
  Text,
  VStack,
} from "scripting"
import {
  KIND_META,
  SOURCE_META,
  dateTimeLabel,
  durationLabel,
  maskPassengers,
  routeText,
  sourceLabel,
  statusLabel,
  tripStatusOf,
  type Trip,
} from "../model"
import { codeFormatLabel, getCodeForTrip, removeTripCode, saveTripCode, tripCodeKey } from "../codes"
import { deleteTripById, loadSettings, syncSnapshot } from "../store"
import { C, FONT } from "../theme"
import { ActionRow, Card, Divider, InfoRow, NavRow, Note, Page, Rows, Title, WideButton } from "./kit"
import { AddTripPage } from "./AddTripPage"
import { gateLabel, seatLabel, TripHeroCard } from "./tripCard"

export function TripDetailPage(props: { trip: Trip; onChanged: () => void }) {
  const { trip } = props
  const dismiss = Navigation.useDismiss()
  const settings = loadSettings()
  const status = tripStatusOf(trip)
  const code = getCodeForTrip(trip)
  const passengers = settings.maskPassenger ? maskPassengers(trip.passengers) : (trip.passengers ?? []).join("、")
  const source = SOURCE_META[trip.source] ?? SOURCE_META.manual

  async function copy(value: string, label: string) {
    try {
      await Pasteboard.setString(value)
      try { HapticFeedback.notificationSuccess() } catch { }
    } catch { }
  }

  async function openOfficial() {
    const url = trip.kind === "rail" ? "https://kyfw.12306.cn/otn/view/index.html" : "https://www.umetrip.com"
    try { await Safari.openURL(url) } catch { }
  }

  async function setCode() {
    const raw = await Dialog.prompt({
      title: "添加 / 更新出行码",
      message: "只粘贴官方 App、官方邮件或 .pkpass 中给出的码值。动态码会过期，请以官方 App 为准；这里不会根据订单号生成假码。",
      placeholder: "粘贴二维码/条码内容",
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

  async function clearCode() {
    if (!code) return
    const ok = await Dialog.confirm({
      title: "清除这个行程的码？",
      message: "只删除本机钥匙串里保存的码值，不影响行程本身。",
      confirmLabel: "清除",
      cancelLabel: "取消",
    })
    if (!ok) return
    removeTripCode(tripCodeKey(trip))
    syncSnapshot()
    props.onChanged()
  }

  async function remove() {
    const ok = await Dialog.confirm({
      title: "删除这个行程？",
      message: "会从本机删除行程及其保存的登机牌/出行码；不会影响 12306 或其他平台的原始订单。",
      confirmLabel: "删除",
      cancelLabel: "取消",
    })
    if (!ok) return
    deleteTripById(trip.id)
    syncSnapshot()
    props.onChanged()
    dismiss()
  }

  return (
    <Page title={trip.code || KIND_META[trip.kind].name} hue={KIND_META[trip.kind].color}>
      <TripHeroCard trip={trip} />
      <VStack spacing={8}>
        <Title text="行程信息" />
        <Rows>
          <InfoRow icon={source.icon} iconColor={source.color as any} title="来源" value={sourceLabel(trip.source)} />
          <InfoRow icon="arrow.left.arrow.right" iconColor={C.blue} title="路线" value={routeText(trip)} />
          <InfoRow icon="clock" iconColor={C.blue} title="出发" value={dateTimeLabel(trip.departAt)} />
          <InfoRow icon="clock.badge.checkmark" iconColor={C.green} title="到达" value={trip.arriveAt ? dateTimeLabel(trip.arriveAt) : "待定"} />
          <InfoRow icon="timer" iconColor={C.secondary} title="时长" value={durationLabel(trip.departAt, trip.arriveAt) || "待定"} />
          <InfoRow icon={trip.kind === "flight" ? "door.left.hand.open" : "signpost.right"} iconColor={C.orange} title={trip.kind === "flight" ? "登机口" : "检票口"} value={gateLabel(trip).replace(/^.*?\s/, "")} />
          <InfoRow icon="chair.lounge" iconColor={C.blue} title="座位" value={seatLabel(trip)} />
          {trip.terminal ? <InfoRow icon="building.2" iconColor={C.secondary} title="航站楼" value={trip.terminal} /> : null}
          {trip.airline ? <InfoRow icon="airplane" iconColor={C.blue} title="航空公司" value={trip.airline} /> : null}
          {passengers ? <InfoRow icon="person.2" iconColor={C.secondary} title="乘客" value={passengers} /> : null}
          {trip.bookingRef ? <InfoRow icon="number" iconColor={C.secondary} title={trip.kind === "flight" ? "预订号 / PNR" : "订单号"} value={trip.bookingRef} /> : null}
          {trip.orderNo && trip.orderNo !== trip.bookingRef ? <InfoRow icon="number" iconColor={C.secondary} title="12306 订单号" value={trip.orderNo} /> : null}
          <InfoRow icon="checkmark.circle" iconColor={status === "cancelled" ? C.red : C.green} title="状态" value={trip.statusText || statusLabel(status)} />
          {trip.notes ? <InfoRow icon="note.text" iconColor={C.secondary} title="备注" value={trip.notes} /> : null}
        </Rows>
      </VStack>

      <VStack spacing={8}>
        <Title text="出行码" />
        <Card inner={16}>
          <HStack spacing={12}>
            <VStack frame={{ width: 42, height: 42 }} background={{ style: code ? C.green : C.fill, shape: { type: "rect", cornerRadius: 13, style: "continuous" } }}>
              <Image systemName={code ? "qrcode" : "lock"} font={20} fontWeight="semibold" foregroundStyle={code ? "white" : C.secondary} />
            </VStack>
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={FONT.text} fontWeight="semibold">{code ? `已保存${codeFormatLabel(code.format)}` : "尚未导入出行码"}</Text>
              <Text font={FONT.label} foregroundStyle={C.secondary} lineLimit={2}>
                {code ? "只保存在本机 Keychain；动态码过期后需重新导入。" : "12306 / 航旅纵横动态码请打开官方 App；也可导入 .pkpass 或官方静态码值。"}
              </Text>
            </VStack>
          </HStack>
          <VStack spacing={10} padding={{ top: 14 }}>
            <WideButton title={code ? "更新出行码" : "添加官方码值"} icon="qrcode" action={() => { void setCode() }} />
            <HStack spacing={8}>
              <Button title="打开官方 App / 网页" systemImage="arrow.up.right.square" action={() => { void openOfficial() }} />
              {code ? <Button title="清除码值" systemImage="trash" role="destructive" action={() => { void clearCode() }} /> : null}
            </HStack>
          </VStack>
        </Card>
      </VStack>

      <VStack spacing={8}>
        <Title text="管理" />
        <Rows>
          <NavRow icon="square.and.pencil" iconColor={C.blue} title="编辑行程" sub="修改字段，不会改动平台原始订单" destination={<AddTripPage existing={trip} onChanged={props.onChanged} />} />
          {trip.bookingRef ? <ActionRow icon="doc.on.doc" iconColor={C.secondary} title="复制预订号 / 订单号" value={trip.bookingRef} action={() => { void copy(trip.bookingRef!, "预订号") }} /> : null}
          {trip.orderNo && trip.orderNo !== trip.bookingRef ? <ActionRow icon="doc.on.doc" iconColor={C.secondary} title="复制 12306 订单号" value={trip.orderNo} action={() => { void copy(trip.orderNo!, "订单号") }} /> : null}
          <ActionRow icon="trash" iconColor={C.red} title="删除行程" sub="仅删除本机记录和保存的码值" action={() => { void remove() }} />
        </Rows>
      </VStack>
      <Note text="动态乘车码、电子登机牌由 12306、航司或航旅纵横官方实时生成；本脚本不伪造、不推算动态码。登机牌码值和 PNR 默认不进入小组件快照。" />
    </Page>
  )
}
