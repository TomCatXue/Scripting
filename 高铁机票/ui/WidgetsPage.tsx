import {
  Button,
  HStack,
  Image,
  NavigationLink,
  Picker,
  Spacer,
  Text,
  VStack,
  Widget,
  useEffect,
  useState,
} from "scripting"
import {
  WIDGET_FAMILIES,
  WIDGET_STYLES,
  defaultStyleFor,
  sampleSnapshot,
  styleSlot,
  widgetFamilyDef,
  type WidgetFamilyKey,
  type WidgetStyleDef,
} from "../widgetStyles"
import { loadSettings, loadSnapshot, patchSettings, syncSnapshot, type WidgetSnapshot, type WidgetStyle } from "../store"
import { C, FONT } from "../theme"
import { Card, NavRow, Note, Page, Rows, Title, ToggleRow, WideButton } from "./kit"
import { WidgetView } from "./widgetViews"
import { prepareRouteMapSnapshots } from "./routeMapCache"

type SizeTab = "systemSmall" | "systemMedium" | "systemLarge" | "lock"

const LOCK_FAMILIES = WIDGET_FAMILIES.filter(item => item.accessory)

function previewIndex(style: WidgetStyle, snapshot: WidgetSnapshot): number {
  if (style === "rail") {
    const index = snapshot.trips.findIndex(trip => trip.kind === "rail")
    return index >= 0 ? index : 0
  }
  if (style === "boarding") {
    const index = snapshot.trips.findIndex(trip => trip.kind === "flight")
    return index >= 0 ? index : 0
  }
  return 0
}

function Preview(props: { key?: any; style: WidgetStyle; family: WidgetFamilyKey; snapshot: WidgetSnapshot; now?: number }) {
  const def = widgetFamilyDef(props.family) ?? WIDGET_FAMILIES[0]
  const available = Math.max(110, Device.screen.width - 54)
  const scale = Math.min(1, available / def.width)
  const now = props.now ?? Date.now()
  const radius = def.accessory ? Math.min(15, Math.round(def.height / 2)) : 24
  return (
    <VStack
      frame={{ width: def.width * scale, height: def.height * scale }}
      background={{ style: def.accessory ? "#1C1C1E" : C.card, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}
      clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
      allowsHitTesting={false}
    >
      <VStack frame={{ width: def.width, height: def.height }} scaleEffect={scale}>
        <WidgetView
          snapshot={props.snapshot}
          family={def.id}
          parameter={props.style}
          selectedIndex={previewIndex(props.style, props.snapshot)}
          now={now}
          fallbackStyle={props.style}
          displayWidth={def.width}
          displayHeight={def.height}
        />
      </VStack>
    </VStack>
  )
}

function StyleCard(props: { key?: any; style: WidgetStyleDef; family: WidgetFamilyKey; snapshot: WidgetSnapshot; selected: boolean; onChanged: () => void }) {
  const { style, family, snapshot } = props
  if (family === "systemSmall") {
    return (
      <NavigationLink destination={<StyleDetailPage style={style} family={family} snapshot={snapshot} onChanged={props.onChanged} />} buttonStyle="plain">
        <HStack spacing={14} padding={{ vertical: 4 }} contentShape="rect">
          <Preview style={style.id} family={family} snapshot={snapshot} />
          <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.title} fontWeight="semibold">{style.name}</Text>
            <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={3}>{style.description}</Text>
            <HStack spacing={5}>
              {props.selected ? <Image systemName="checkmark.circle.fill" font={13} foregroundStyle={C.blue} /> : null}
              <Text font={FONT.label} fontWeight="semibold" foregroundStyle={props.selected ? C.blue : C.secondary}>
                {props.selected ? "小号正在用" : "点开预览并设为默认"}
              </Text>
            </HStack>
          </VStack>
        </HStack>
      </NavigationLink>
    )
  }
  return (
    <NavigationLink destination={<StyleDetailPage style={style} family={family} snapshot={snapshot} onChanged={props.onChanged} />} buttonStyle="plain">
      <VStack alignment="leading" spacing={7} contentShape="rect">
        <Preview style={style.id} family={family} snapshot={snapshot} />
        <HStack spacing={5}>
          {props.selected ? <Image systemName="checkmark.circle.fill" font={14} foregroundStyle={C.blue} /> : null}
          <Text font={FONT.label} fontWeight="semibold">{style.name}</Text>
          <Text font={FONT.note} foregroundStyle={C.secondary}>{props.selected ? "正在用" : style.kind}</Text>
        </HStack>
      </VStack>
    </NavigationLink>
  )
}

function StyleDetailPage(props: { style: WidgetStyleDef; family: WidgetFamilyKey; snapshot: WidgetSnapshot; onChanged: () => void }) {
  const [selected, setSelected] = useState(() => defaultStyleFor(props.family, loadSettings()) === props.style.id)
  const [copied, setCopied] = useState(false)
  const [previewMapRevision, setPreviewMapRevision] = useState(0)
  useEffect(() => {
    let alive = true
    void prepareRouteMapSnapshots(props.snapshot.trips).then(changed => {
      if (alive && changed) setPreviewMapRevision(value => value + 1)
    })
    return () => { alive = false }
  }, [props.family, props.style.id])
  const slotName = props.family === "systemSmall" ? "小号" : props.family === "systemMedium" ? "中号" : "大号"
  async function setDefault() {
    const current = loadSettings()
    patchSettings({ widgetDefaults: { ...current.widgetDefaults, [styleSlot(props.family)]: props.style.id } })
    syncSnapshot()
    Widget.reloadAll()
    try { HapticFeedback.notificationSuccess() } catch { }
    setSelected(true)
    props.onChanged()
  }
  async function copyParameter() {
    try { await Pasteboard.setString(props.style.parameter) } catch { }
    try { HapticFeedback.selection() } catch { }
    setCopied(true)
  }
  return (
    <Page title={props.style.name} hue={props.style.id === "rail" ? "#E5484D" : "#0A84FF"}>
      <VStack spacing={12} frame={{ maxWidth: "infinity" }}>
        <Preview
          key={`${props.style.id}-${props.family}-${previewMapRevision}`}
          style={props.style.id}
          family={props.family}
          snapshot={props.snapshot}
        />
      </VStack>
      <Text font={FONT.text} foregroundStyle={C.secondary} multilineTextAlignment="center" frame={{ maxWidth: "infinity" }} fixedSize={{ horizontal: false, vertical: true }}>
        {props.style.description}
      </Text>
      <WideButton
        title={selected ? `${slotName}正在使用这款` : `设为${slotName}默认`}
        icon={selected ? "checkmark" : "pin"}
        action={() => { void setDefault() }}
        disabled={selected}
      />
      <Card inner={16}>
        <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font={FONT.text} fontWeight="semibold">只给某一个小组件用</Text>
          <Text font={FONT.note} foregroundStyle={C.secondary}>
            {`桌面上已经放了多个不同样式时，长按其中一个 → 编辑小组件，在 Parameter 里填「${props.style.parameter}」。不填就使用这个尺寸的默认样式。`}
          </Text>
          <Button title={copied ? "已复制" : `复制 Parameter「${props.style.parameter}」`} systemImage={copied ? "checkmark" : "doc.on.doc"} action={() => { void copyParameter() }} />
        </VStack>
      </Card>
      <Note text="预览直接复用桌面小组件的同一套渲染代码，并使用真实行程快照；没有真实行程时显示示例数据。" />
    </Page>
  )
}

export function WidgetsPage(props: { onChanged: () => void }) {
  const now = Date.now()
  const real = loadSnapshot()
  const hasReal = !!real && real.trips.length > 0
  const [demo, setDemo] = useState(!hasReal)
  const [tab, setTab] = useState<SizeTab>("systemMedium")
  const [, setRevision] = useState(0)
  const [mapRevision, setMapRevision] = useState(0)
  const snapshot = demo || !hasReal ? sampleSnapshot(now) : real!
  const settings = loadSettings()
  useEffect(() => {
    let alive = true
    void prepareRouteMapSnapshots(snapshot.trips).then(changed => {
      if (alive && changed) setMapRevision(value => value + 1)
    })
    return () => { alive = false }
  }, [demo, hasReal, real?.updatedAt])
  const changed = () => {
    setRevision(value => value + 1)
    props.onChanged()
  }

  const picker = (
    <Picker title="尺寸" labelsHidden pickerStyle="segmented" value={tab} onChanged={(value: any) => setTab(value as SizeTab)} tint={C.blue}>
      <Text tag="systemSmall">小</Text>
      <Text tag="systemMedium">中</Text>
      <Text tag="systemLarge">大</Text>
      <Text tag="lock">锁屏</Text>
    </Picker>
  )

  return (
    <Page title="小组件样式与预览" hue="#0A84FF">
      <VStack alignment="leading" spacing={3} padding={{ horizontal: 4 }}>
        <Text font={FONT.hero} fontWeight="bold">先看，再放上桌面</Text>
        <Text font={FONT.text} foregroundStyle={C.secondary}>{hasReal ? "当前使用真实行程快照，可切换示例查看完整效果。" : "还没有真实行程，先用示例预览四种样式。"}</Text>
      </VStack>
      <VStack padding={{ top: 4 }}>{picker}</VStack>

      {tab === "lock" ? (
        <VStack alignment="leading" spacing={14}>
          <Title text="锁屏与灵动岛" more="3 种尺寸" />
          {LOCK_FAMILIES.map(family => (
            <VStack key={family.id} alignment="leading" spacing={7}>
              <Text font={FONT.label} fontWeight="semibold" foregroundStyle={C.secondary}>{family.name}</Text>
              <Preview key={`${family.id}-${mapRevision}`} style="auto" family={family.id} snapshot={snapshot} />
            </VStack>
          ))}
          <Note text="锁屏颜色由系统根据壁纸和渲染模式决定；预览里用深色底展示结构。" />
        </VStack>
      ) : (
        <VStack alignment="leading" spacing={14}>
          <Title text={tab === "systemSmall" ? "小号样式" : tab === "systemMedium" ? "中号样式" : "大号样式"} more={`${WIDGET_STYLES.length} 款`} />
          {WIDGET_STYLES.map(style => (
            <StyleCard
              key={`${style.id}-${mapRevision}`}
              style={style}
              family={tab}
              snapshot={snapshot}
              selected={defaultStyleFor(tab, settings) === style.id}
              onChanged={changed}
            />
          ))}
        </VStack>
      )}

      <Rows>
        <ToggleRow
          icon="sparkles"
          iconColor={C.orange}
          title="使用示例行程预览"
          sub="只影响当前预览，不会写入桌面缓存"
          value={demo}
          onChanged={setDemo}
        />
      </Rows>
      <Note text="每个尺寸的默认样式独立保存；请在桌面长按小组件 → 编辑小组件，选择脚本并设置尺寸或 Parameter。" />
    </Page>
  )
}
