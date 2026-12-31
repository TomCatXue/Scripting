import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  installGlobals,
  resetTestState,
  setRequestAccessHandler,
} from "./globals.ts"

installGlobals()

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const model = await import("../connectors.ts")
const store = await import("../store.ts")

function readJson(name: string): any {
  return JSON.parse(fs.readFileSync(path.join(root, name), "utf8"))
}

test("metadata: script and Assistant Tool entries are wired correctly", () => {
  const script = readJson("script.json")
  const tool = readJson("assistant_tool.json")

  assert.equal(script.name, "应用连接")
  assert.equal(script.entry, "index.tsx")
  assert.equal(script.runInApp, true)
  assert.match(script.remoteResource.url, /\/应用连接$/)

  assert.equal(tool.id, "app_connectors")
  assert.equal(tool.displayName, "应用连接")
  assert.equal(tool.supportsUIRender, true)
  assert.equal(tool.requireApproval, false)
  assert.equal(tool.autoApprove, false)
  assert.equal(tool.scriptEditorOnly, false)
  assert.equal(tool.keepRenderingAfterComplete, false)
  assert.deepEqual(
    tool.parameters.map((item: any) => item.name),
    ["title", "description", "suggestedIds", "requiredIds", "finishLabel", "mode"]
  )

  const toolEntry = fs.readFileSync(path.join(root, "assistant_tool.tsx"), "utf8")
  assert.match(toolEntry, /AssistantTool\.registerUIView/)
  assert.equal(/Navigation\.present/.test(toolEntry), false)
  assert.equal(/Script\.exit/.test(toolEntry), false)

  const pageEntry = fs.readFileSync(path.join(root, "index.tsx"), "utf8")
  assert.match(pageEntry, /Navigation\.present/)
  assert.match(pageEntry, /Script\.exit/)
})

test("source: Scripting components used in TSX are imported", () => {
  const components = [
    "Button",
    "Capsule",
    "HStack",
    "Image",
    "Rectangle",
    "RoundedRectangle",
    "ScrollView",
    "Spacer",
    "Text",
    "VStack",
    "ZStack",
  ]
  const problems: string[] = []
  for (const name of ["ui.tsx", "tool_ui.tsx"]) {
    const source = fs.readFileSync(path.join(root, name), "utf8")
    const importMatch = source.match(/import\s*\{([\s\S]*?)\}\s*from\s*"scripting"/)
    const imported = new Set(
      (importMatch?.[1] ?? "")
        .split(",")
        .map(item => item.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop()!.trim())
        .filter(Boolean)
    )
    for (const component of components) {
      if (new RegExp(`<${component}[\\s/>]`).test(source) && !imported.has(component)) {
        problems.push(`${name} 使用了 <${component}> 但未从 scripting 导入`)
      }
    }
  }
  assert.deepEqual(problems, [])
})

test("catalog: ids, permissions and categories are valid and unique", () => {
  const ids = model.CONNECTORS.map((item: any) => item.id)
  const permissions = model.CONNECTORS.map((item: any) => item.permission)
  const categoryIds = new Set(model.CATEGORIES.map((item: any) => item.id))
  const documentedApis = new Set([
    "calendar",
    "reminders",
    "alarms",
    "contacts",
    "location",
    "homeKit",
    "photos",
    "health",
    "clipboard",
    "fileSystem",
  ])

  assert.equal(new Set(ids).size, ids.length)
  assert.equal(new Set(permissions).size, permissions.length)
  for (const item of model.CONNECTORS) {
    assert.equal(item.permission, item.id)
    assert.ok(categoryIds.has(item.category))
    assert.ok(documentedApis.has(item.permission))
    assert.ok(item.name && item.description && item.icon && item.color)
  }
})

test("catalog: normalize ids and filters", () => {
  assert.deepEqual(model.normalizeConnectorIds(["calendar", "bad", "calendar", "health"]), [
    "calendar",
    "health",
  ])
  assert.deepEqual(model.normalizeConnectorIds('["photos","location","photos"]'), [
    "photos",
    "location",
  ])
  assert.deepEqual(model.normalizeConnectorIds("not-json"), [])
  assert.equal(model.normalizeCategoryFilter("health"), "health")
  assert.equal(model.normalizeCategoryFilter("unknown"), "all")
  assert.equal(model.normalizeCategoryFilter(null, "life"), "life")
})

test("catalog: connected summary and available groups", () => {
  assert.equal(model.connectedSummary([]).text, "还没有连接")
  assert.equal(model.connectedSummary(["calendar"]).text, "日历")
  assert.equal(model.connectedSummary(["calendar", "reminders"]).text, "日历、提醒事项")
  assert.equal(
    model.connectedSummary(["calendar", "reminders", "alarms"]).text,
    "日历、提醒事项等 3 个"
  )

  const life = model.availableGroups(["calendar"], "life")
  assert.equal(life.length, 1)
  assert.equal(life[0].category.id, "life")
  assert.deepEqual(life[0].items.map((item: any) => item.id), ["reminders", "alarms"])

  const all = model.availableGroups(["calendar"], "all")
  assert.deepEqual(
    all.map((group: any) => group.category.id),
    ["life", "productivity", "health", "device"]
  )
  assert.equal(all.flatMap((group: any) => group.items).some((item: any) => item.id === "calendar"), false)
})

test("tool payload: params, required checks and stable JSON", () => {
  const defaults = model.normalizeToolParams({})
  assert.equal(defaults.title, "应用连接")
  assert.equal(defaults.finishLabel, "完成")
  assert.equal(defaults.mode, "suggest")
  assert.deepEqual(defaults.suggestedIds, [])

  const normalized = model.normalizeToolParams({
    title: "  连接能力  ",
    description: " 需要日历  ",
    suggestedIds: ["calendar", "bad"],
    requiredIds: ["calendar", "health"],
    finishLabel: " 继续 ",
    mode: "manage",
  })
  assert.equal(normalized.title, "连接能力")
  assert.equal(normalized.description, "需要日历")
  assert.equal(normalized.finishLabel, "继续")
  assert.equal(normalized.mode, "manage")
  assert.deepEqual(normalized.suggestedIds, ["calendar"])
  assert.deepEqual(normalized.requiredIds, ["calendar", "health"])

  const payload = model.buildToolPayload({
    connectedIds: ["calendar", "bad"],
    newlyConnectedIds: ["calendar", "photos"],
    suggestedIds: ["calendar", "reminders"],
    requiredIds: ["calendar", "health"],
  })
  assert.deepEqual(payload.connectedIds, ["calendar"])
  assert.deepEqual(payload.newlyConnectedIds, ["calendar"])
  assert.deepEqual(payload.missingRequiredIds, ["health"])
  assert.deepEqual(payload.invalidRequiredIds, [])
  assert.equal(payload.completed, false)
  assert.deepEqual(payload.connectors, [
    { id: "calendar", name: "日历", permission: "calendar" },
  ])
  assert.deepEqual(JSON.parse(model.toAssistantText(payload)), payload)
  assert.match(model.toUserSummary(payload), /已连接 1 项：日历/)
  assert.match(model.toUserSummary(payload), /本次新连接：日历/)
})

test("tool payload: invalid required ids are preserved and block completion", () => {
  const normalized = model.normalizeToolParams({
    requiredIds: ["calender", "calendar", "calender"],
  })
  assert.deepEqual(normalized.requiredIds, ["calendar"])
  assert.deepEqual(normalized.invalidRequiredIds, ["calender"])

  const payload = model.buildToolPayload({
    connectedIds: ["calendar"],
    requiredIds: ["calendar"],
    invalidRequiredIds: normalized.invalidRequiredIds,
  })
  assert.deepEqual(payload.missingRequiredIds, [])
  assert.deepEqual(payload.invalidRequiredIds, ["calender"])
  assert.equal(payload.completed, false)
  assert.match(model.toUserSummary(payload), /无效的必需能力 ID：calender/)
})

test("store: connect, deny, unavailable and disconnect", async () => {
  resetTestState()
  assert.deepEqual(store.loadEnabledIds(), [])

  let requested: string[][] = []
  setRequestAccessHandler(async apis => {
    requested.push(apis)
    return apis
  })
  const connected = await store.connectConnector("calendar")
  assert.equal(connected.ok, true)
  assert.deepEqual(connected.enabledIds, ["calendar"])
  assert.deepEqual(requested, [["calendar"]])
  assert.deepEqual(store.loadEnabledIds(), ["calendar"])

  const cached = await store.connectConnector("calendar")
  assert.equal(cached.ok, true)
  assert.equal(requested.length, 1)

  setRequestAccessHandler(async () => [])
  const denied = await store.connectConnector("health")
  assert.equal(denied.ok, false)
  assert.equal(denied.code, "denied")
  assert.match(denied.message, /未获得「健康」/)
  assert.deepEqual(store.loadEnabledIds(), ["calendar"])

  setRequestAccessHandler(async () => {
    const error: any = new Error("No UI context")
    error.code = "NO_UI_CONTEXT"
    throw error
  })
  const unavailable = await store.connectConnector("location")
  assert.equal(unavailable.ok, false)
  assert.equal(unavailable.code, "unavailable")
  assert.match(unavailable.message, /独立的「应用连接」/)
  assert.deepEqual(store.loadEnabledIds(), ["calendar"])

  assert.deepEqual(store.disconnectConnector("calendar"), [])
  assert.deepEqual(store.loadEnabledIds(), [])
})

test("store: concurrent connects merge instead of overwriting", async () => {
  resetTestState()
  const pending = new Map<string, () => void>()
  setRequestAccessHandler(apis => new Promise(resolve => {
    pending.set(apis[0], () => resolve(apis))
  }))

  const first = store.connectConnector("calendar")
  const second = store.connectConnector("health")
  assert.deepEqual([...pending.keys()].sort(), ["calendar", "health"])
  pending.get("calendar")!()
  pending.get("health")!()

  const results = await Promise.all([first, second])
  assert.equal(results.every(result => result.ok), true)
  assert.deepEqual(store.loadEnabledIds().sort(), ["calendar", "health"])
})

test("store: malformed storage falls back safely", () => {
  resetTestState()
  Storage.set(store.CONNECTOR_STORAGE_KEY, "{not json")
  assert.deepEqual(store.loadEnabledIds(), [])
  Storage.set(store.CONNECTOR_STORAGE_KEY, ["health", "unknown", "health"])
  assert.deepEqual(store.loadEnabledIds(), ["health"])
})
