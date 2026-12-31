import {
  Button,
  HStack,
  Image,
  Rectangle,
  RoundedRectangle,
  ScrollView,
  Text,
  VStack,
  useState,
} from "scripting"
import {
  ALL_CATEGORY,
  availableGroups,
  buildToolPayload,
  connectorById,
  connectedConnectors,
  normalizeCategoryFilter,
  normalizeConnectorIds,
  normalizeToolParams,
  toAssistantText,
  toUserSummary,
  type CategoryFilter,
  type ConnectorDef,
  type ConnectorId,
  type ConnectorToolParams,
} from "./connectors"
import { connectConnector, disconnectConnector, loadEnabledIds } from "./store"
import {
  C,
  CategoryChips,
  CategorySection,
  ConnectedCard,
  ConnectedSummaryCard,
  ConnectorRow,
  EmptyConnectedCard,
  ExpandToggle,
  FONT,
  FooterNote,
  NoticeBanner,
  PrimaryWideButton,
  SectionTitle,
} from "./ui"

const STATE_FILTER = "filter"
const STATE_CONNECTED_EXPANDED = "connectedExpanded"
const STATE_SHOW_MORE = "showMore"
const STATE_NEWLY_CONNECTED = "newlyConnectedIds"
const STATE_SUBMITTED = "submitted"

function uniqueIds(ids: ConnectorId[]): ConnectorId[] {
  return Array.from(new Set(ids))
}

function defaultFilterFor(mode: "suggest" | "manage", suggestedIds: ConnectorId[], requiredIds: ConnectorId[]): CategoryFilter {
  if (mode === "manage") return ALL_CATEGORY
  const first = connectorById(requiredIds[0] ?? suggestedIds[0] ?? "")
  return first?.category ?? ALL_CATEGORY
}

function FeaturedRows(props: {
  defs: ConnectorDef[]
  enabledIds: ConnectorId[]
  requiredIds: ConnectorId[]
  suggestedIds: ConnectorId[]
  busyId: ConnectorId | null
  onConnect: (id: ConnectorId) => void
  onDisconnect: (id: ConnectorId) => void
}) {
  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity" }}
      background={
        <RoundedRectangle cornerRadius={22} style="continuous" fill={C.card} />
      }
    >
      {props.defs.map((def, index) => (
        <VStack key={def.id} spacing={0} frame={{ maxWidth: "infinity" }}>
          {index > 0 ? (
            <Rectangle
              fill={C.separator}
              frame={{ height: 0.5 }}
              padding={{ leading: 66 }}
            />
          ) : null}
          <ConnectorRow
            def={def}
            compact
            connected={props.enabledIds.includes(def.id)}
            busy={props.busyId === def.id}
            disabled={props.busyId !== null}
            badge={
              props.requiredIds.includes(def.id)
                ? "必需"
                : props.suggestedIds.includes(def.id)
                  ? "推荐"
                  : undefined
            }
            onConnect={() => props.onConnect(def.id)}
            onDisconnect={() => props.onDisconnect(def.id)}
          />
        </VStack>
      ))}
    </VStack>
  )
}

function ToolHeader(props: { title: string; description: string }) {
  return (
    <HStack spacing={11} frame={{ maxWidth: "infinity" }}>
      <VStack
        frame={{ width: 42, height: 42 }}
        background={
          <RoundedRectangle cornerRadius={13} style="continuous" fill={C.blue} />
        }
      >
        <Image systemName="link" font={20} fontWeight="semibold" foregroundStyle="white" />
      </VStack>
      <VStack
        alignment="leading"
        spacing={2}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
      >
        <Text font={FONT.title} fontWeight="bold" lineLimit={1}>
          {props.title}
        </Text>
        <Text
          font={FONT.note}
          foregroundStyle={C.secondary}
          lineLimit={3}
          fixedSize={{ horizontal: false, vertical: true }}
        >
          {props.description}
        </Text>
      </VStack>
    </HStack>
  )
}

export function ConnectorToolView({ params, response }: AssistantTool.UIProps<ConnectorToolParams>) {
  const normalized = normalizeToolParams(params)
  const initialEnabled = loadEnabledIds()
  const initialFilter = normalizeCategoryFilter(
    AssistantTool.getState<string>(STATE_FILTER),
    defaultFilterFor(normalized.mode, normalized.suggestedIds, normalized.requiredIds)
  )
  const initialNewly = normalizeConnectorIds(
    AssistantTool.getState<unknown>(STATE_NEWLY_CONNECTED)
  ).filter(id => initialEnabled.includes(id))

  const [enabledIds, setEnabledIds] = useState<ConnectorId[]>(initialEnabled)
  const [newlyConnectedIds, setNewlyConnectedIds] = useState<ConnectorId[]>(initialNewly)
  const [filter, setFilter] = useState<CategoryFilter>(initialFilter)
  const [connectedExpanded, setConnectedExpanded] = useState(
    AssistantTool.getState<boolean>(STATE_CONNECTED_EXPANDED) === true
  )
  const [showMore, setShowMore] = useState(
    AssistantTool.getState<boolean>(STATE_SHOW_MORE) ?? (normalized.mode === "manage")
  )
  const [busyId, setBusyId] = useState<ConnectorId | null>(null)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(
    AssistantTool.getState<boolean>(STATE_SUBMITTED) === true
  )

  const connectedDefs = connectedConnectors(enabledIds)
  const requiredDefs = normalized.requiredIds
    .map(connectorById)
    .filter((def): def is ConnectorDef => !!def)
  const requiredSet = new Set(normalized.requiredIds)
  const suggestedDefs = normalized.suggestedIds
    .filter(id => !requiredSet.has(id))
    .map(connectorById)
    .filter((def): def is ConnectorDef => !!def)
  const missingRequiredIds = normalized.requiredIds.filter(id => !enabledIds.includes(id))
  const visibleConnectedDefs = connectedDefs.slice(0, 3)
  const hiddenConnectedCount = connectedDefs.length - visibleConnectedDefs.length
  const groups = availableGroups(enabledIds, filter)

  function persistNewly(next: ConnectorId[]) {
    setNewlyConnectedIds(next)
    AssistantTool.setState(STATE_NEWLY_CONNECTED, next)
  }

  async function connect(id: ConnectorId) {
    if (busyId || submitted) return
    setBusyId(id)
    setNotice("")
    setError("")
    const result = await connectConnector(id)
    if (result.ok) {
      setEnabledIds(result.enabledIds)
      persistNewly(uniqueIds([...newlyConnectedIds, id]))
      setNotice(`已连接「${connectorById(id)?.name ?? id}」`)
    } else {
      setError(result.message)
    }
    setBusyId(null)
  }

  function disconnect(id: ConnectorId) {
    if (busyId || submitted) return
    setNotice("")
    setError("")
    try {
      const next = disconnectConnector(id)
      setEnabledIds(next)
      persistNewly(newlyConnectedIds.filter(item => item !== id))
      setNotice(`已取消连接「${connectorById(id)?.name ?? id}」`)
    } catch (err) {
      setError(`保存连接状态失败：${String((err as Error)?.message ?? err)}`)
    }
  }

  function toggleConnected() {
    const next = !connectedExpanded
    setConnectedExpanded(next)
    AssistantTool.setState(STATE_CONNECTED_EXPANDED, next)
  }

  function toggleShowMore() {
    const next = !showMore
    setShowMore(next)
    AssistantTool.setState(STATE_SHOW_MORE, next)
  }

  function changeFilter(value: CategoryFilter) {
    setFilter(value)
    AssistantTool.setState(STATE_FILTER, value)
  }

  function finish() {
    if (submitted || busyId || normalized.invalidRequiredIds.length > 0) return
    setSubmitted(true)
    AssistantTool.setState(STATE_SUBMITTED, true)
    const payload = buildToolPayload({
      connectedIds: enabledIds,
      newlyConnectedIds,
      suggestedIds: normalized.suggestedIds,
      requiredIds: normalized.requiredIds,
      invalidRequiredIds: normalized.invalidRequiredIds,
    })
    response({
      success: true,
      output: {
        userParts: [{ type: "text", text: toUserSummary(payload) }],
        assistantParts: [{ type: "text", text: toAssistantText(payload) }],
      },
    })
  }

  const missingText = missingRequiredIds
    .map(id => connectorById(id)?.name ?? id)
    .join("、")
  const hasInvalidRequired = normalized.invalidRequiredIds.length > 0
  const finishDisabled = submitted || !!busyId || hasInvalidRequired
  const finishTitle = submitted
    ? "已完成"
    : busyId
      ? "处理中…"
      : hasInvalidRequired
        ? "参数有误"
        : missingRequiredIds.length > 0
          ? "暂不连接，返回当前状态"
          : normalized.finishLabel

  return (
    <VStack
      alignment="leading"
      spacing={12}
      padding={{ horizontal: 2, vertical: 2 }}
      frame={{ maxWidth: "infinity" }}
    >
      <ToolHeader title={normalized.title} description={normalized.description} />

      {notice ? <NoticeBanner kind="success" text={notice} /> : null}
      {error ? <NoticeBanner kind="error" text={error} /> : null}
      {hasInvalidRequired ? (
        <NoticeBanner
          kind="error"
          text={`必需连接 ID 无效：${normalized.invalidRequiredIds.join("、")}。请让智能体改用 calendar、reminders 等有效 ID。`}
        />
      ) : null}

      {requiredDefs.length > 0 ? (
        <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
          <SectionTitle
            title="必需连接"
            count={requiredDefs.length}
          />
          <FeaturedRows
            defs={requiredDefs}
            enabledIds={enabledIds}
            requiredIds={normalized.requiredIds}
            suggestedIds={[]}
            busyId={busyId}
            onConnect={id => void connect(id)}
            onDisconnect={disconnect}
          />
        </VStack>
      ) : null}

      {suggestedDefs.length > 0 ? (
        <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
          <SectionTitle
            title="智能体推荐"
            count={suggestedDefs.length}
          />
          <FeaturedRows
            defs={suggestedDefs}
            enabledIds={enabledIds}
            requiredIds={[]}
            suggestedIds={normalized.suggestedIds}
            busyId={busyId}
            onConnect={id => void connect(id)}
            onDisconnect={disconnect}
          />
        </VStack>
      ) : null}

      <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
        <SectionTitle
          title="已连接"
          count={connectedDefs.length}
          trailing={
            connectedDefs.length > 0 ? (
              <ExpandToggle
                expanded={connectedExpanded}
                onToggle={toggleConnected}
                expandLabel="管理"
                collapseLabel="收起"
              />
            ) : undefined
          }
        />
        {connectedDefs.length === 0 ? (
          <EmptyConnectedCard compact />
        ) : connectedExpanded ? (
          <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
            {visibleConnectedDefs.map(def => (
              <ConnectedCard
                key={def.id}
                def={def}
                compact
                required={normalized.requiredIds.includes(def.id)}
                busy={busyId === def.id}
                disabled={!!busyId}
                onDisconnect={() => disconnect(def.id)}
              />
            ))}
            {hiddenConnectedCount > 0 ? (
              <Text
                font={FONT.note}
                foregroundStyle={C.secondary}
                padding={{ horizontal: 4 }}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
              >
                还有 {hiddenConnectedCount} 项，请在独立的「应用连接」页面管理。
              </Text>
            ) : null}
          </VStack>
        ) : (
          <ConnectedSummaryCard
            defs={connectedDefs}
            expanded={false}
            onToggle={toggleConnected}
          />
        )}
      </VStack>

      {showMore ? (
        <VStack spacing={8} frame={{ maxWidth: "infinity" }}>
          <SectionTitle
            title="连接更多"
            trailing={
              showMore ? (
                <ExpandToggle
                  expanded
                  onToggle={toggleShowMore}
                  collapseLabel="收起"
                />
              ) : undefined
            }
          />
          <CategoryChips value={filter} onChange={changeFilter} />
          <ScrollView
            scrollIndicator="hidden"
            frame={{ maxWidth: "infinity", maxHeight: 260 }}
          >
            {groups.length > 0 ? (
              <VStack spacing={12} padding={{ bottom: 2 }} frame={{ maxWidth: "infinity" }}>
                {groups.map(group => (
                  <CategorySection
                    key={group.category.id}
                    category={group.category}
                    items={group.items}
                    enabledIds={enabledIds}
                    busyId={busyId}
                    compact
                    suggestedIds={normalized.suggestedIds}
                    requiredIds={normalized.requiredIds}
                    onConnect={id => void connect(id)}
                    onDisconnect={disconnect}
                  />
                ))}
              </VStack>
            ) : (
              <VStack
                spacing={6}
                padding={{ horizontal: 14, vertical: 18 }}
                frame={{ maxWidth: "infinity" }}
                background={
                  <RoundedRectangle cornerRadius={18} style="continuous" fill={C.card} />
                }
              >
                <Image systemName="checkmark.seal.fill" font={26} foregroundStyle={C.green} />
                <Text font={FONT.body} fontWeight="semibold">
                  {filter === ALL_CATEGORY ? "全部能力都已连接" : "这个分类已经全部连接"}
                </Text>
                <Text font={FONT.note} foregroundStyle={C.secondary} multilineTextAlignment="center">
                  可以切换其他分类，或在上方管理已连接项。
                </Text>
              </VStack>
            )}
          </ScrollView>
        </VStack>
      ) : (
        <Button
          title="选择其他能力"
          buttonStyle="bordered"
          tint={C.blue}
          frame={{ maxWidth: "infinity" }}
          action={toggleShowMore}
        />
      )}

      {missingRequiredIds.length > 0 ? (
        <Text
          font={FONT.note}
          foregroundStyle={C.orange}
          padding={{ horizontal: 4 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          lineLimit={2}
        >
          完成前还需要连接：{missingText}；也可以先返回当前状态。
        </Text>
      ) : null}

      <FooterNote compact />
      <PrimaryWideButton
        title={finishTitle}
        disabled={finishDisabled}
        action={finish}
      />
    </VStack>
  )
}
