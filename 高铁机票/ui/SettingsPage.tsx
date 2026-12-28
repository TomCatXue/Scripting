import { useState } from "scripting"
import { clearTripCodes } from "../codes"
import { loadSettings, patchSettings, syncSnapshot, type TripSettings, type WidgetStyle } from "../store"
import { C } from "../theme"
import { ActionRow, NavRow, Note, Page, PickerRow, Rows, Title, ToggleRow } from "./kit"
import { WidgetsPage } from "./WidgetsPage"

export function SettingsPage(props: { onChanged: () => void }) {
  const [settings, setSettings] = useState<TripSettings>(() => loadSettings())

  function update(patch: Partial<TripSettings>) {
    const next = patchSettings(patch)
    setSettings(next)
    syncSnapshot()
    props.onChanged()
  }

  async function clearCodes() {
    const ok = await Dialog.confirm({
      title: "清除全部出行码？",
      message: "会删除本机 Keychain 里所有手动导入或 .pkpass 保存的码值，不影响行程和平台登录。",
      confirmLabel: "全部清除",
      cancelLabel: "取消",
    })
    if (!ok) return
    clearTripCodes()
    syncSnapshot()
    props.onChanged()
  }

  const styleOptions: Array<[WidgetStyle, string]> = [
    ["auto", "系统行程卡"],
    ["boarding", "登机牌"],
    ["rail", "铁路车票"],
    ["agenda", "日程列表"],
  ]

  return (
    <Page title="设置">
      <Title text="小组件" />
      <Rows>
        <NavRow
          icon="rectangle.3.group"
          iconColor={C.blue}
          title="小组件样式与预览"
          sub="小号 / 中号 / 大号 / 锁屏，四种样式实时预览"
          value="查看"
          destination={<WidgetsPage onChanged={props.onChanged} />}
        />
        <PickerRow
          icon="rectangle.3.group"
          iconColor={C.blue}
          title="全局兜底样式"
          sub="也可在桌面长按小组件，在 Parameter 填 登机牌 / 火车票 / 日程"
          value={settings.widgetStyle}
          options={styleOptions}
          onChanged={value => update({ widgetStyle: value })}
        />
        <PickerRow
          icon="clock.arrow.circlepath"
          iconColor={C.orange}
          title="小组件刷新间隔"
          sub="系统只会把它当作建议；实际时间由 iOS 决定"
          value={settings.refreshIntervalMin}
          options={[[5, "5 分钟"], [15, "15 分钟"], [30, "30 分钟"], [60, "1 小时"]]}
          onChanged={value => update({ refreshIntervalMin: value })}
        />
        <ToggleRow
          icon="arrow.clockwise.icloud"
          iconColor={C.green}
          title="小组件尝试同步 12306"
          sub="仅在有 12306 登录态时，用短暂预算刷新并回退缓存"
          value={settings.widgetAutoRefresh}
          onChanged={value => update({ widgetAutoRefresh: value })}
        />
      </Rows>

      <Title text="隐私" />
      <Rows>
        <ToggleRow
          icon="eye.slash"
          iconColor={C.secondary}
          title="乘客姓名脱敏"
          sub="App、小组件和快照中的姓名显示为张*"
          value={settings.maskPassenger}
          onChanged={value => update({ maskPassenger: value })}
        />
      </Rows>

      <Title text="数据" />
      <Rows>
        <ActionRow icon="trash" iconColor={C.red} title="清除全部出行码" sub="保留行程、登录态和设置" action={() => { void clearCodes() }} />
      </Rows>

      <Note text="小组件快照只包含行程展示字段：航班/车次、站名/机场、时间、登机口/检票口、座位和脱敏乘客。PNR、订单号、完整乘客名单和码值不会写入快照。12306 Cookie 与出行码只存在本机 Keychain。" />
    </Page>
  )
}
