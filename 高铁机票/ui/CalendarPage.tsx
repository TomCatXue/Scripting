import {
  Button,
  HStack,
  Image,
  Text,
  VStack,
  useState,
} from "scripting"
import { chooseTripCalendars } from "../calendar"
import { refreshCalendarOnly } from "../sync"
import { loadSettings, loadSyncState, patchSettings } from "../store"
import { C, FONT } from "../theme"
import { Card, Note, Page, Title, WideButton } from "./kit"

export function CalendarPage(props: { onChanged: () => void }) {
  const [settings, setSettings] = useState(() => loadSettings())
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  const sync = loadSyncState()

  async function choose() {
    if (busy) return
    setBusy(true)
    setNote("")
    try {
      const selected = await chooseTripCalendars()
      if (!selected.length) {
        setNote("没有选择日历。")
        return
      }
      const next = patchSettings({
        calendarIds: selected.map(calendar => calendar.identifier),
        calendarTitles: selected.map(calendar => calendar.title),
      })
      setSettings(next)
      const result = await refreshCalendarOnly()
      props.onChanged()
      setNote(result.calendarState === "ok" ? `已从 ${selected.length} 个日历读取行程。` : result.errors[0] || "已选择日历，稍后可下拉更新。")
    } catch (error) {
      setNote(String((error as Error)?.message ?? error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page title="行程日历">
      <Card inner={20}>
        <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={12}>
            <VStack frame={{ width: 48, height: 48 }} background={{ style: "#5E5CE6", shape: { type: "rect", cornerRadius: 15, style: "continuous" } }}>
              <Image systemName="calendar" font={24} fontWeight="semibold" foregroundStyle="white" />
            </VStack>
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={FONT.big} fontWeight="bold">航旅纵横 / 其他平台</Text>
              <Text font={FONT.label} foregroundStyle={C.secondary}>通过系统日历桥接行程，不抓取私有接口</Text>
            </VStack>
          </HStack>
          <Text font={FONT.text} foregroundStyle={C.secondary} fixedSize={{ horizontal: false, vertical: true }}>
            航旅纵横、飞常准、携程、飞猪、去哪儿、同程等 App 可以把行程写入系统日历。选择对应的行程日历后，脚本只读取日历标题、地点、时间和备注中的航班/车次字段，不读取无关日历内容。
          </Text>
        </VStack>
      </Card>

      <WideButton title={busy ? "正在读取…" : settings.calendarIds.length ? "重新选择日历" : "选择行程日历"} icon="calendar.badge.plus" action={() => { void choose() }} disabled={busy} />

      {settings.calendarIds.length ? (
        <VStack spacing={8}>
          <Title text="已选择" more={`${settings.calendarIds.length} 个`} />
          <Card inner={0}>
            {settings.calendarTitles.map((title, index) => (
              <HStack key={`${title}-${index}`} spacing={12} padding={{ horizontal: 14, vertical: 12 }}>
                <Image systemName="calendar" font={17} foregroundStyle="#5E5CE6" frame={{ width: 24 }} />
                <Text font={FONT.text} fontWeight="medium" frame={{ maxWidth: "infinity", alignment: "leading" }}>{title || `日历 ${index + 1}`}</Text>
                <Text font={FONT.label} foregroundStyle={C.secondary}>只读</Text>
              </HStack>
            ))}
          </Card>
        </VStack>
      ) : null}

      <Card inner={16}>
        <VStack alignment="leading" spacing={8}>
          <Text font={FONT.text} fontWeight="semibold">支持的识别方式</Text>
          <Text font={FONT.label} foregroundStyle={C.secondary}>• 标题 / 备注含航班号（如 MU5101）或车次（如 G101）</Text>
          <Text font={FONT.label} foregroundStyle={C.secondary}>• 出发到达地、机场/车站、航站楼、登机口、座位、PNR 等字段</Text>
          <Text font={FONT.label} foregroundStyle={C.secondary}>• 来源名称或备注中的「航旅纵横 / 飞常准 / 携程 / 飞猪 / 去哪儿 / 同程」会自动标到对应平台</Text>
        </VStack>
      </Card>
      {note ? <Note text={note} color={note.includes("失败") || note.includes("没有") ? C.orange : C.secondary} /> : null}
      {sync.lastCalendarError ? <Note text={`上次读取失败：${sync.lastCalendarError}`} color={C.orange} /> : null}
      <Note text="如果某个平台没有把行程写进日历，可在「添加 / 导入行程」里粘贴短信/邮件文本或手动填写；不会上传到任何服务器。" />
    </Page>
  )
}
