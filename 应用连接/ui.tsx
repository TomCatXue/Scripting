import {
  Button,
  Capsule,
  HStack,
  Image,
  Navigation,
  Rectangle,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
  useState,
  type Color,
} from "scripting"
import {
  ALL_CATEGORY,
  CATEGORIES,
  availableGroups,
  connectorById,
  connectedConnectors,
  connectedSummary,
  type CategoryFilter,
  type ConnectorCategory,
  type ConnectorDef,
  type ConnectorId,
} from "./connectors"
import { connectConnector, disconnectConnector, loadEnabledIds } from "./store"

export const C = {
  bg: "systemGroupedBackground",
  card: "secondarySystemGroupedBackground",
  label: "label",
  secondary: "secondaryLabel",
  tertiary: "tertiaryLabel",
  separator: "separator",
  fill: "tertiarySystemFill",
  blue: "systemBlue",
  green: "systemGreen",
  orange: "systemOrange",
  red: "systemRed",
} as const

export const FONT = {
  note: 12,
  label: 13,
  body: 15,
  title: 17,
  section: 20,
  hero: 24,
} as const

export const SIDE = 16
export const GAP = 14
export const RADIUS = 22
export const MAX_WIDTH = 560

const BLUE_SOFT_FILL = "rgba(10,132,255,0.12)"

export function ConnectorIcon(props: { def: ConnectorDef; size?: number; zIndex?: number }) {
  const size = props.size ?? 46
  return (
    <VStack
      frame={{ width: size, height: size }}
      zIndex={props.zIndex}
      background={
        <RoundedRectangle
          cornerRadius={Math.round(size * 0.28)}
          style="continuous"
          fill={props.def.color as Color}
        />
      }
    >
      <Image
        systemName={props.def.icon}
        font={Math.round(size * 0.46)}
        fontWeight="semibold"
        foregroundStyle="white"
      />
    </VStack>
  )
}

export function PillButton(props: {
  title: string
  action: () => void
  tone?: "primary" | "neutral"
  disabled?: boolean
}) {
  const primary = props.tone !== "neutral"
  const foreground = props.disabled ? C.tertiary : primary ? C.blue : C.label
  return (
    <Button
      action={props.action}
      buttonStyle="plain"
      disabled={props.disabled}
      accessibilityLabel={props.title}
    >
      <HStack
        frame={{ minHeight: 40 }}
        padding={{ horizontal: 12 }}
        contentShape="capsule"
      >
        <Text
          font={FONT.label}
          fontWeight="semibold"
          foregroundStyle={foreground}
          lineLimit={1}
          padding={{ horizontal: 4, vertical: 7 }}
          background={<Capsule fill={primary ? BLUE_SOFT_FILL : C.fill} />}
        >
          {props.title}
        </Text>
      </HStack>
    </Button>
  )
}

export function PrimaryWideButton(props: {
  title: string
  action: () => void
  disabled?: boolean
}) {
  return (
    <Button
      title={props.title}
      buttonStyle="borderedProminent"
      controlSize="large"
      tint={C.blue}
      frame={{ maxWidth: "infinity" }}
      disabled={props.disabled}
      action={props.action}
    />
  )
}

export function SectionTitle(props: {
  title: string
  count?: number
  trailing?: any
}) {
  return (
    <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
      <Text font={FONT.section} fontWeight="bold">
        {props.title}
      </Text>
      {typeof props.count === "number" && props.count > 0 ? (
        <Text font={FONT.label} foregroundStyle={C.secondary}>
          {props.count} 项
        </Text>
      ) : null}
      <Spacer minLength={4} />
      {props.trailing}
    </HStack>
  )
}

export function ExpandToggle(props: {
  expanded: boolean
  onToggle: () => void
  expandLabel?: string
  collapseLabel?: string
}) {
  const label = props.expanded
    ? props.collapseLabel ?? "收起"
    : props.expandLabel ?? "展开"
  return (
    <Button
      action={props.onToggle}
      buttonStyle="plain"
      accessibilityLabel={label}
    >
      <HStack spacing={4} frame={{ minHeight: 44 }} padding={{ horizontal: 4 }}>
        <Text font={FONT.label} foregroundStyle={C.secondary}>
          {label}
        </Text>
        <Image
          systemName={props.expanded ? "chevron.up" : "chevron.down"}
          font={11}
          fontWeight="semibold"
          foregroundStyle={C.tertiary}
        />
      </HStack>
    </Button>
  )
}

export function ConnectedCard(props: {
  def: ConnectorDef
  onDisconnect: () => void
  busy?: boolean
  disabled?: boolean
  required?: boolean
  compact?: boolean
}) {
  return (
    <VStack
      padding={{ horizontal: 12, vertical: 11 }}
      frame={{ maxWidth: "infinity" }}
      background={
        <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />
      }
    >
      <HStack spacing={12} frame={{ maxWidth: "infinity" }}>
        <ConnectorIcon def={props.def} size={props.compact ? 40 : 46} />
        <VStack
          alignment="leading"
          spacing={2}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
        >
          <HStack spacing={6}>
            <Text font={props.compact ? FONT.body : FONT.title} fontWeight="semibold" lineLimit={1}>
              {props.def.name}
            </Text>
            {props.required ? (
              <Text
                font={11}
                fontWeight="semibold"
                foregroundStyle={C.orange}
                padding={{ horizontal: 6, vertical: 2 }}
                background={<Capsule fill="rgba(255,149,0,0.14)" />}
              >
                必需
              </Text>
            ) : null}
          </HStack>
          <Text
            font={FONT.note}
            foregroundStyle={C.secondary}
            lineLimit={props.compact ? 1 : 2}
          >
            {props.def.description}
          </Text>
        </VStack>
        <PillButton
          title={props.busy ? "处理中…" : props.compact ? "取消" : "取消连接"}
          tone="neutral"
          disabled={props.busy || props.disabled}
          action={props.onDisconnect}
        />
      </HStack>
    </VStack>
  )
}

export function ConnectedSummaryCard(props: {
  defs: ConnectorDef[]
  expanded: boolean
  onToggle: () => void
}) {
  const summary = connectedSummary(props.defs.map(item => item.id))
  const icons = props.defs.slice(0, 3)
  return (
    <Button
      action={props.onToggle}
      buttonStyle="plain"
      accessibilityLabel={props.expanded ? "收起已连接" : "展开已连接"}
    >
      <HStack
        spacing={12}
        padding={{ horizontal: 14, vertical: 12 }}
        frame={{ maxWidth: "infinity", minHeight: 62 }}
        contentShape="rect"
        background={
          <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />
        }
      >
        <HStack spacing={-8}>
          {icons.map((def, index) => (
            <ConnectorIcon
              key={def.id}
              def={def}
              size={34}
              zIndex={icons.length - index}
            />
          ))}
        </HStack>
        <Text
          font={FONT.body}
          fontWeight="semibold"
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          lineLimit={1}
        >
          {summary.text}
        </Text>
        <Image
          systemName={props.expanded ? "chevron.up" : "chevron.down"}
          font={12}
          fontWeight="semibold"
          foregroundStyle={C.tertiary}
        />
      </HStack>
    </Button>
  )
}

export function EmptyConnectedCard(props: { compact?: boolean }) {
  return (
    <VStack
      spacing={props.compact ? 6 : 8}
      padding={{ horizontal: 18, vertical: props.compact ? 14 : 20 }}
      frame={{ maxWidth: "infinity" }}
      background={
        <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />
      }
    >
      <Image
        systemName="link.badge.plus"
        font={props.compact ? 24 : 30}
        foregroundStyle={C.tertiary}
      />
      <Text font={FONT.body} fontWeight="semibold">
        还没有连接
      </Text>
      <Text
        font={FONT.note}
        foregroundStyle={C.secondary}
        multilineTextAlignment="center"
        fixedSize={{ horizontal: false, vertical: true }}
      >
        {props.compact
          ? "点击下方按钮选择需要的能力，授权后当前脚本可使用。"
          : "从下方选择需要的能力，授权后当前脚本可使用。"}
      </Text>
    </VStack>
  )
}

export function CategoryChips(props: {
  value: CategoryFilter
  onChange: (value: CategoryFilter) => void
}) {
  const options: Array<{ id: CategoryFilter; name: string }> = [
    { id: ALL_CATEGORY, name: "全部" },
    ...CATEGORIES.map(category => ({ id: category.id as CategoryFilter, name: category.name })),
  ]
  return (
    <ScrollView axes="horizontal" scrollIndicator="hidden" scrollClipDisabled>
      <HStack spacing={8} padding={{ horizontal: 2, vertical: 2 }}>
        {options.map(option => {
          const selected = props.value === option.id
          return (
            <Button
              key={option.id}
              action={() => props.onChange(option.id)}
              buttonStyle="plain"
              accessibilityLabel={option.name}
            >
              <Text
                font={FONT.label}
                fontWeight="semibold"
                foregroundStyle={selected ? "white" : C.label}
                padding={{ horizontal: 14, vertical: 8 }}
                background={
                  <Capsule fill={selected ? C.blue : C.fill} />
                }
                contentShape="capsule"
                lineLimit={1}
              >
                {option.name}
              </Text>
            </Button>
          )
        })}
      </HStack>
    </ScrollView>
  )
}

export function ConnectorRow(props: {
  def: ConnectorDef
  onConnect: () => void
  busy?: boolean
  disabled?: boolean
  compact?: boolean
  badge?: string
  connected?: boolean
  onDisconnect?: () => void
}) {
  const action = props.connected ? props.onDisconnect : props.onConnect
  const title = props.busy
    ? "处理中…"
    : props.connected
      ? props.onDisconnect
        ? "取消"
        : "已连接"
      : "连接"
  return (
    <HStack
      spacing={12}
      padding={{ horizontal: 14, vertical: props.compact ? 10 : 11 }}
      frame={{ maxWidth: "infinity", minHeight: props.compact ? 58 : 66 }}
    >
      <ConnectorIcon def={props.def} size={props.compact ? 40 : 46} />
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
      >
        <HStack spacing={6}>
          <Text font={props.compact ? FONT.body : FONT.title} fontWeight="semibold" lineLimit={1}>
            {props.def.name}
          </Text>
          {props.badge ? (
            <Text
              font={11}
              fontWeight="semibold"
              foregroundStyle={C.blue}
              padding={{ horizontal: 6, vertical: 2 }}
              background={<Capsule fill={BLUE_SOFT_FILL} />}
            >
              {props.badge}
            </Text>
          ) : null}
        </HStack>
        <Text
          font={FONT.note}
          foregroundStyle={C.secondary}
          lineLimit={props.compact ? 1 : 2}
        >
          {props.def.description}
        </Text>
      </VStack>
      <PillButton
        title={title}
        tone={props.connected ? "neutral" : "primary"}
        disabled={!!props.busy || !!props.disabled || (props.connected && !props.onDisconnect)}
        action={() => {
          if (action) action()
        }}
      />
    </HStack>
  )
}

export function CategorySection(props: {
  category: ConnectorCategory
  items: ConnectorDef[]
  enabledIds: ConnectorId[]
  busyId: ConnectorId | null
  onConnect: (id: ConnectorId) => void
  onDisconnect: (id: ConnectorId) => void
  suggestedIds?: ConnectorId[]
  requiredIds?: ConnectorId[]
  compact?: boolean
}) {
  return (
    <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={6} padding={{ horizontal: 4 }}>
        <Image
          systemName={props.category.icon}
          font={12}
          fontWeight="semibold"
          foregroundStyle={C.secondary}
        />
        <Text font={FONT.label} fontWeight="semibold" foregroundStyle={C.secondary}>
          {props.category.name}
        </Text>
      </HStack>
      <VStack
        spacing={0}
        frame={{ maxWidth: "infinity" }}
        background={
          <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />
        }
      >
        {props.items.map((def, index) => {
          const connected = props.enabledIds.includes(def.id)
          const badge = props.requiredIds?.includes(def.id)
            ? "必需"
            : props.suggestedIds?.includes(def.id)
              ? "推荐"
              : undefined
          return (
            <VStack key={def.id} spacing={0} frame={{ maxWidth: "infinity" }}>
              {index > 0 ? (
                <Rectangle
                  fill={C.separator}
                  frame={{ height: 0.5 }}
                  padding={{ leading: 68 }}
                />
              ) : null}
              <ConnectorRow
                def={def}
                compact={props.compact}
                busy={props.busyId === def.id}
                disabled={props.busyId !== null}
                badge={badge}
                connected={connected}
                onConnect={() => props.onConnect(def.id)}
                onDisconnect={() => props.onDisconnect(def.id)}
              />
            </VStack>
          )
        })}
      </VStack>
    </VStack>
  )
}

export function NoticeBanner(props: {
  kind: "success" | "error"
  text: string
}) {
  const success = props.kind === "success"
  return (
    <HStack
      spacing={8}
      padding={{ horizontal: 12, vertical: 9 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={
        <RoundedRectangle cornerRadius={14} style="continuous" fill={C.card} />
      }
    >
      <Image
        systemName={success ? "checkmark.circle.fill" : "exclamationmark.circle.fill"}
        font={14}
        foregroundStyle={success ? C.green : C.orange}
      />
      <Text
        font={FONT.note}
        foregroundStyle={C.secondary}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        lineLimit={3}
      >
        {props.text}
      </Text>
    </HStack>
  )
}

export function HeroCopy(props: { compact?: boolean }) {
  return (
    <VStack alignment="leading" spacing={4} padding={{ horizontal: 4, top: 2 }}>
      <Text font={props.compact ? 20 : FONT.hero} fontWeight="bold">
        连接越多，我越懂你
      </Text>
      <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={2}>
        只连接你需要的能力，授权范围由你决定。
      </Text>
    </VStack>
  )
}

export function FooterNote(props: { compact?: boolean }) {
  return (
    <Text
      font={FONT.note}
      foregroundStyle={C.secondary}
      padding={{ horizontal: 4, top: 2 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      fixedSize={{ horizontal: false, vertical: true }}
    >
      {props.compact
        ? "连接仅授权当前脚本；取消不会自动撤销 Scripting 权限，状态保存在本机。"
        : "连接表示允许当前脚本使用对应能力；部分系统权限会在实际调用时再次确认。状态保存在本机，取消连接只关闭本页开关；彻底撤销请到「设置 → 脚本权限」修改。"}
    </Text>
  )
}

function CenteredContent(props: { children?: any }) {
  return (
    <VStack frame={{ maxWidth: "infinity" }}>
      <VStack
        alignment="leading"
        spacing={GAP}
        frame={{ maxWidth: MAX_WIDTH }}
        padding={{ horizontal: SIDE, top: 12, bottom: 32 }}
      >
        {props.children}
      </VStack>
    </VStack>
  )
}

export function ConnectorPage() {
  const dismiss = Navigation.useDismiss()
  const initial = loadEnabledIds()
  const [enabledIds, setEnabledIds] = useState<ConnectorId[]>(initial)
  const [expanded, setExpanded] = useState(initial.length === 0 || initial.length <= 4)
  const [filter, setFilter] = useState<CategoryFilter>(ALL_CATEGORY)
  const [busyId, setBusyId] = useState<ConnectorId | null>(null)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  const connectedDefs = connectedConnectors(enabledIds)
  const groups = availableGroups(enabledIds, filter)

  async function connect(id: ConnectorId) {
    if (busyId) return
    setBusyId(id)
    setNotice("")
    setError("")
    const result = await connectConnector(id)
    if (result.ok) {
      setEnabledIds(result.enabledIds)
      const def = connectorById(id)
      setNotice(`已连接「${def?.name ?? id}」`)
    } else {
      setError(result.message)
    }
    setBusyId(null)
  }

  function disconnect(id: ConnectorId) {
    if (busyId) return
    setNotice("")
    setError("")
    try {
      const next = disconnectConnector(id)
      setEnabledIds(next)
      const def = connectorById(id)
      setNotice(`已取消连接「${def?.name ?? id}」`)
    } catch (err) {
      setError(`保存连接状态失败：${String((err as Error)?.message ?? err)}`)
    }
  }

  return (
    <ZStack
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={C.bg}
      navigationTitle="应用连接"
      navigationBarTitleDisplayMode="inline"
      toolbar={{
        topBarLeading: (
          <Button
            action={() => dismiss()}
            buttonStyle="plain"
            accessibilityLabel="返回"
          >
            <Image systemName="chevron.left" font={17} fontWeight="semibold" />
          </Button>
        ),
      }}
    >
      <ScrollView scrollIndicator="hidden">
        <CenteredContent>
          <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
            <SectionTitle
              title="已连接"
              count={connectedDefs.length}
              trailing={
                connectedDefs.length > 0 ? (
                  <ExpandToggle
                    expanded={expanded}
                    onToggle={() => setExpanded(value => !value)}
                  />
                ) : undefined
              }
            />

            {connectedDefs.length === 0 ? (
              <EmptyConnectedCard />
            ) : expanded ? (
              <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
                {connectedDefs.map(def => (
                  <ConnectedCard
                    key={def.id}
                    def={def}
                    busy={busyId === def.id}
                    disabled={!!busyId}
                    onDisconnect={() => disconnect(def.id)}
                  />
                ))}
              </VStack>
            ) : (
              <ConnectedSummaryCard
                defs={connectedDefs}
                expanded={false}
                onToggle={() => setExpanded(true)}
              />
            )}
          </VStack>

          {notice ? <NoticeBanner kind="success" text={notice} /> : null}
          {error ? <NoticeBanner kind="error" text={error} /> : null}

          <HeroCopy />
          <CategoryChips value={filter} onChange={setFilter} />

          {groups.length > 0 ? (
            groups.map(group => (
              <CategorySection
                key={group.category.id}
                category={group.category}
                items={group.items}
                enabledIds={enabledIds}
                busyId={busyId}
                onConnect={id => void connect(id)}
                onDisconnect={disconnect}
              />
            ))
          ) : (
            <VStack
              spacing={8}
              padding={{ horizontal: 18, vertical: 22 }}
              frame={{ maxWidth: "infinity" }}
              background={
                <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />
              }
            >
              <Image systemName="checkmark.seal.fill" font={30} foregroundStyle={C.green} />
              <Text font={FONT.body} fontWeight="semibold">
                {filter === ALL_CATEGORY ? "全部能力都已连接" : "这个分类已经全部连接"}
              </Text>
              <Text font={FONT.note} foregroundStyle={C.secondary} multilineTextAlignment="center">
                可以在上方管理已连接项，或切换其他分类。
              </Text>
            </VStack>
          )}

          <FooterNote />
        </CenteredContent>
      </ScrollView>
    </ZStack>
  )
}
