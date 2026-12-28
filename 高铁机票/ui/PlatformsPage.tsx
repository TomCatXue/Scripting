import {
  Button,
  HStack,
  Image,
  Navigation,
  NavigationLink,
  Text,
  VStack,
  WebView,
  useEffect,
  useState,
} from "scripting"
import {
  PLATFORMS,
  loadPlatformCookies,
  platformById,
  platformStatus,
  savePlatformSession,
  type PlatformDef,
  type PlatformId,
} from "../platforms"
import { loadTrips, loadSettings, saveTrips, syncSnapshot } from "../store"
import { type Trip } from "../model"
import { mergePlatformTrips, parsePlatformPageText } from "../platformPage"
import { C, FONT } from "../theme"
import { ActionRow, Card, NavRow, Note, Page, Rows, Tag } from "./kit"
import { PlatformIcon } from "./platformIcon"
import { Login12306Page } from "./Login12306"
import { CalendarPage } from "./CalendarPage"
import { AddTripPage } from "./AddTripPage"
import { refreshAll } from "../sync"
import { clearRailCookies } from "../railway12306"

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

function hostAllowed(url: string, hosts: string[]): boolean {
  try {
    const parsed = new URL(url)
    if (!/^https?:$/.test(parsed.protocol)) return /^(about|data|blob):/i.test(url)
    const host = parsed.hostname.toLowerCase()
    return hosts.some(item => host === item.toLowerCase() || host.endsWith(`.${item.toLowerCase()}`))
  } catch {
    return /^(about|data|blob):/i.test(url)
  }
}

function platformRowStatus(id: PlatformId, trips = loadTrips()) {
  return platformStatus(id, trips, loadSettings())
}

function PlatformRow(props: { key?: any; platform: PlatformDef; trips: Trip[]; onChanged: () => void }) {
  const status = platformRowStatus(props.platform.id, props.trips)
  return (
    <NavigationLink destination={<PlatformDetailPage id={props.platform.id} onChanged={props.onChanged} />} buttonStyle="plain">
      <HStack spacing={12} padding={{ horizontal: 14, vertical: 11 }} frame={{ maxWidth: "infinity", minHeight: 68 }} contentShape="rect">
        <PlatformIcon id={props.platform.id} size={42} />
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <HStack spacing={7}>
            <Text font={FONT.text} fontWeight="semibold" lineLimit={1}>{props.platform.name}</Text>
            {props.platform.id === "12306" ? <Tag text="直连" color={C.red} /> : null}
          </HStack>
          <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={2}>{status.detail}</Text>
        </VStack>
        <Tag text={status.label} color={status.connected ? C.green : C.secondary} />
        <Image systemName="chevron.right" font={12} fontWeight="semibold" foregroundStyle={C.tertiary} />
      </HStack>
    </NavigationLink>
  )
}

export function PlatformList(props: { trips?: Trip[]; onChanged: () => void }) {
  const trips = props.trips ?? loadTrips()
  return <Rows>{PLATFORMS.map(platform => <PlatformRow key={platform.id} platform={platform} trips={trips} onChanged={props.onChanged} />)}</Rows>
}

export function PlatformsPage(props: { onChanged: () => void }) {
  const [revision, setRevision] = useState(0)
  const trips = loadTrips()
  return (
    <Page title="平台账号与授权" hue="#0A84FF">
      <Note text="不同平台能力不同：12306 支持官方登录与只读行程；携程 / 飞猪 / 去哪儿 / 同程支持官方网页登录；航旅纵横、飞常准、智行、高铁管家通过官方日历桥接；Apple 钱包支持 .pkpass 登机牌。" />
      <PlatformList trips={trips} onChanged={() => { props.onChanged(); setRevision(value => value + 1) }} />
      <Note text="所有平台会话只保存在本机 Keychain；动态乘车码、电子登机牌仍以各自官方 App 为准。" />
    </Page>
  )
}

export function PlatformDetailPage(props: { id: PlatformId; onChanged: () => void }) {
  const def = platformById(props.id)
  const [trips, setTrips] = useState(() => loadTrips())
  const [note, setNote] = useState("")
  const status = platformRowStatus(props.id, trips)

  function changed() {
    setTrips(loadTrips())
    props.onChanged()
  }

  async function refresh12306() {
    setNote("正在更新 12306 行程…")
    const result = await refreshAll({ force: true, rail: true, calendar: false })
    changed()
    setNote(result.railState === "ok" ? "12306 行程已更新" : result.errors[0] || "更新完成")
  }

  async function logout12306() {
    const ok = await Dialog.confirm({
      title: "退出 12306？",
      message: "会清除本机 12306 登录 Cookie 和缓存的 12306 行程。",
      confirmLabel: "退出登录",
      cancelLabel: "取消",
    })
    if (!ok) return
    clearRailCookies()
    saveTrips(loadTrips().filter(trip => trip.source !== "12306"))
    syncSnapshot()
    changed()
    setNote("已退出 12306")
  }

  return (
    <Page title={def.name} hue={def.color}>
      <Card inner={20}>
        <HStack spacing={14}>
          <PlatformIcon id={props.id} size={62} />
          <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.hero} fontWeight="bold">{def.name}</Text>
            <Text font={FONT.label} foregroundStyle={C.secondary}>{def.description}</Text>
            <HStack spacing={6}>
              <Tag text={status.modeLabel} color={def.color as any} />
              <Tag text={status.label} color={status.connected ? C.green : C.secondary} />
            </HStack>
          </VStack>
        </HStack>
      </Card>

      {props.id === "12306" ? (
        <Rows>
          <NavRow icon="qrcode" title="登录 / 管理 12306" sub={status.detail} destination={<Login12306Page onDone={changed} />} />
          {status.connected ? <ActionRow icon="arrow.clockwise" iconColor={C.blue} title="更新 12306 行程" sub="按订票日期和乘车日期一起查询" action={() => { void refresh12306() }} /> : null}
          {status.connected ? <ActionRow icon="rectangle.portrait.and.arrow.right" iconColor={C.red} title="退出 12306" action={() => { void logout12306() }} /> : null}
        </Rows>
      ) : null}

      {def.mode === "web" ? (
        <VStack spacing={8}>
          <Rows>
            <NavRow
              icon="safari"
              iconColor={C.blue}
              title={status.connected ? "重新登录 / 更新官方会话" : "用官方网页登录"}
              sub="在官方页面输入账号、验证码或滑块，脚本只保存本机 Cookie"
              destination={<PlatformLoginPage id={props.id} onDone={changed} />}
            />
            {def.tripUrl && status.connected ? (
              <NavRow
                icon="doc.text.magnifyingglass"
                iconColor={C.orange}
                title="打开官方行程页并读取"
                sub="登录后打开官方本人行程页；点「读取本页」仅识别页内可见行程（实验）"
                destination={<PlatformTripReaderPage id={props.id} onDone={changed} />}
              />
            ) : null}
          </Rows>
          <Note text="如果没有识别出完整行程，可以在官方行程页核对，或用「选择行程日历」/「添加行程」补充。网页读取不会绕过登录，也不会调用未公开的 App 加密接口。" />
        </VStack>
      ) : null}

      {def.mode === "calendar" ? (
        <VStack spacing={8}>
          <Rows>
            <NavRow icon="calendar.badge.plus" iconColor={def.color as any} title="选择行程日历" sub="授权读取航旅纵横 / 飞常准 / OTA 写入系统日历的行程" destination={<CalendarPage onChanged={changed} />} />
            <NavRow icon="square.and.pencil" iconColor={C.blue} title="添加 / 文本导入" sub="日历里没有的行程可以手动粘贴或录入" destination={<AddTripPage onChanged={changed} />} />
          </Rows>
          <Note text={`${def.name} 没有面向个人的公开行程接口；脚本不抓取私有加密接口。请在官方 App 打开行程同步到系统日历，或使用文本导入。`} />
        </VStack>
      ) : null}

      {def.mode === "import" ? (
        <VStack spacing={8}>
          <Rows>
            <NavRow icon="wallet.pass" iconColor={C.orange} title="导入 .pkpass 登机牌" sub="读取官方字段和真实条码，不伪造登机码" destination={<AddTripPage onChanged={changed} />} />
            <NavRow icon="square.and.pencil" iconColor={C.blue} title="手动 / 文本导入" destination={<AddTripPage onChanged={changed} />} />
          </Rows>
          <Note text="Apple 钱包登机牌是当前最稳定的真实登机条码来源；动态码过期后请重新导入或打开官方 App。" />
        </VStack>
      ) : null}

      {note ? <Note text={note} color={note.includes("失败") ? C.orange : C.secondary} /> : null}
    </Page>
  )
}

export function PlatformLoginPage(props: { id: PlatformId; onDone: () => void }) {
  const def = platformById(props.id)
  const dismiss = Navigation.useDismiss()
  const [wv] = useState(() => new WebViewController({ ephemeral: true, preferredContentMode: "mobile", settings: { customUserAgent: UA } }))
  const [note, setNote] = useState("在官方页面完成登录后，点右上角「完成」。")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    const hosts = def.allowedHosts ?? []
    if (hosts.length) wv.shouldAllowRequest = async (request: any) => hostAllowed(String(request?.url ?? ""), hosts)
    void (async () => {
      try {
        if (!def.loginUrl) throw new Error("该平台没有可用的官方网页登录入口")
        await wv.loadURL(def.loginUrl)
      } catch (error) {
        if (alive) setNote(`页面加载失败：${String((error as Error)?.message ?? error)}`)
      }
    })()
    return () => {
      alive = false
      try { wv.dispose() } catch { }
    }
  }, [])

  async function finish() {
    if (busy) return
    setBusy(true)
    setNote("正在读取官方网页登录状态…")
    try {
      const cookies = await wv.getAllCookies()
      const usable = (cookies || []).filter((cookie: any) => {
        const domain = String(cookie.domain ?? "").replace(/^\./, "").toLowerCase()
        return domain && (def.allowedHosts ?? []).some(host => domain === host || domain.endsWith(`.${host}`))
      })
      if (!usable.length) throw new Error("还没有读到该平台的登录 Cookie，请先完成登录")
      const required = def.authCookieNames ?? []
      if (required.length && !usable.some((cookie: any) => required.includes(String(cookie.name)) && !!cookie.value)) {
        throw new Error(`没有检测到 ${def.name} 的登录 Cookie，请确认页面已登录并再次点击完成`)
      }
      savePlatformSession(props.id, usable)
      try { HapticFeedback.notificationSuccess() } catch { }
      props.onDone()
      dismiss()
    } catch (error) {
      setNote(String((error as Error)?.message ?? error))
      setBusy(false)
    }
  }

  return (
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={C.bg}
      navigationTitle={`登录${def.shortName}`}
      navigationBarTitleDisplayMode="inline"
      toolbar={{ topBarTrailing: <Button title={busy ? "确认中…" : "完成"} disabled={busy} action={() => { void finish() }} /> }}>
      <WebView controller={wv} />
      <HStack spacing={8} padding={{ horizontal: 16, vertical: 9 }} frame={{ maxWidth: "infinity" }}>
        {busy ? <Image systemName="arrow.clockwise" font={13} /> : <Image systemName="lock.shield" font={13} foregroundStyle={C.secondary} />}
        <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={3}>{note}</Text>
      </HStack>
    </VStack>
  )
}

export function PlatformTripReaderPage(props: { id: PlatformId; onDone: () => void }) {
  const def = platformById(props.id)
  const dismiss = Navigation.useDismiss()
  const [wv] = useState(() => new WebViewController({ ephemeral: false, preferredContentMode: "mobile", settings: { customUserAgent: UA } }))
  const [note, setNote] = useState("在官方行程页确认已登录，然后点右上角「读取本页」。")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    const hosts = def.allowedHosts ?? []
    if (hosts.length) wv.shouldAllowRequest = async (request: any) => hostAllowed(String(request?.url ?? ""), hosts)
    void (async () => {
      try {
        if (!def.tripUrl) throw new Error("该平台暂未配置官方行程页")
        for (const cookie of loadPlatformCookies(props.id)) {
          try {
            await wv.setCookie({
              name: cookie.name,
              value: cookie.value,
              domain: cookie.domain,
              path: cookie.path ?? "/",
              isSecure: cookie.isSecure !== false,
              isHTTPOnly: cookie.isHTTPOnly === true,
              isSessionOnly: cookie.isSessionOnly === true,
            })
          } catch { }
        }
        setNote(loadPlatformCookies(props.id).length ? "请确认页面已显示本人行程，然后点右上角「读取本页」。" : "尚未保存该平台登录会话，请先返回用官方网页登录。")
        await wv.loadURL(def.tripUrl)
      } catch (error) {
        if (alive) setNote(`页面加载失败：${String((error as Error)?.message ?? error)}`)
      }
    })()
    return () => {
      alive = false
      try { wv.dispose() } catch { }
    }
  }, [])

  async function readPage() {
    if (busy) return
    setBusy(true)
    setNote("正在读取官方行程页…")
    try {
      const html = String(await wv.getHTML().catch(() => "") ?? "")
      const visible = String(await wv.evaluateJavaScript("return document.body ? document.body.innerText : ''").catch(() => "") ?? "")
      const incoming = parsePlatformPageText(`${visible}\n${html}`, props.id as any, Date.now())
      if (!incoming.length) {
        setNote("没有识别到完整行程。请向下滚动页面加载更多订单，或改用日历 / 文本导入。")
        return
      }
      const next = mergePlatformTrips(loadTrips(), props.id as any, incoming)
      saveTrips(next)
      syncSnapshot(next)
      try { HapticFeedback.notificationSuccess() } catch { }
      props.onDone()
      setNote(`已读取 ${incoming.length} 条行程，请返回核对。`)
      dismiss()
    } catch (error) {
      setNote(String((error as Error)?.message ?? error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background={C.bg}
      navigationTitle={`${def.shortName}行程页`}
      navigationBarTitleDisplayMode="inline"
      toolbar={{ topBarTrailing: <Button title={busy ? "读取中…" : "读取本页"} disabled={busy} action={() => { void readPage() }} /> }}>
      <WebView controller={wv} />
      <HStack spacing={8} padding={{ horizontal: 16, vertical: 9 }} frame={{ maxWidth: "infinity" }}>
        <Image systemName="doc.text.magnifyingglass" font={14} foregroundStyle={C.secondary} />
        <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={3}>{note}</Text>
      </HStack>
    </VStack>
  )
}
