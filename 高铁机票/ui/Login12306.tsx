import {
  Button,
  HStack,
  Image,
  Navigation,
  NavigationLink,
  ProgressView,
  Spacer,
  Text,
  VStack,
  WebView,
  useEffect,
  useRef,
  useState,
} from "scripting"
import { C, FONT } from "../theme"
import { Card, NavRow, Note, Page, Rows, Title, WideButton } from "./kit"
import {
  checkRailLogin,
  checkRailQr,
  createRailQr,
  loginRailFromWebCookies,
  type RailQrChallenge,
} from "../railway12306"
import { refreshRailOnly } from "../sync"

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

export function Login12306Page(props: { onDone: () => void }) {
  const [status, setStatus] = useState("")
  useEffect(() => {
    void checkRailLogin().then(result => {
      if (result.loggedIn) setStatus("当前已登录 12306")
      else if (result.error) setStatus(result.error)
    })
  }, [])
  return (
    <Page title="登录 12306">
      <Card inner={20}>
        <HStack spacing={14}>
          <VStack frame={{ width: 54, height: 54 }} background={{ style: "#E64A45", shape: { type: "rect", cornerRadius: 17, style: "continuous" } }}>
            <Image systemName="tram.fill" font={27} fontWeight="semibold" foregroundStyle="white" />
          </VStack>
          <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font={FONT.big} fontWeight="bold">12306 官方登录</Text>
            <Text font={FONT.label} foregroundStyle={C.secondary}>{status || "只读取本人近期订单，不会下单或支付。"}</Text>
          </VStack>
        </HStack>
      </Card>
      <Rows>
        <NavRow
          icon="qrcode"
          iconColor={C.red}
          title="用 12306 App 扫码登录"
          sub="推荐 · 不接触密码，登录票据只存本机钥匙串"
          destination={<QrLogin12306Page onDone={props.onDone} />}
        />
        <NavRow
          icon="safari"
          iconColor={C.blue}
          title="用官方网页登录"
          sub="短信、滑块或密码验证都在 12306 官方页面内完成"
          destination={<WebLogin12306Page onDone={props.onDone} />}
        />
      </Rows>
      <Note text="登录信息保存在这台设备的 Keychain；不会把 Cookie、密码或验证码写入小组件缓存、日志或仓库。退出登录会立即清除本脚本保存的 12306 会话。" />
    </Page>
  )
}

export function QrLogin12306Page(props: { onDone: () => void }) {
  const dismiss = Navigation.useDismiss()
  const [round, setRound] = useState(0)
  const [challenge, setChallenge] = useState<RailQrChallenge | null>(null)
  const [qr, setQr] = useState<UIImage | null>(null)
  const [status, setStatus] = useState("正在申请二维码…")
  const [busy, setBusy] = useState(true)
  const runRef = useRef(0)

  useEffect(() => {
    const run = ++runRef.current
    let alive = true
    let timer: any = null
    const sleep = (ms: number) => new Promise<void>(resolve => { timer = setTimeout(resolve, ms) })
    const update = (text: string) => { if (alive && run === runRef.current) setStatus(text) }
    const start = async () => {
      setBusy(true)
      setQr(null)
      setChallenge(null)
      update("正在申请二维码…")
      try {
        const next = await createRailQr()
        if (!alive || run !== runRef.current) return
        const data = Data.fromBase64String(next.imageBase64)
        const image = data ? UIImage.fromData(data) : null
        if (!image) throw new Error("12306 二维码图片解码失败")
        setChallenge(next)
        setQr(image)
        setBusy(false)
        update("打开 12306 App，首页「扫一扫」扫描二维码")
        const deadline = Date.now() + 5 * 60_000
        while (alive && run === runRef.current) {
          await sleep(2000)
          if (!alive || run !== runRef.current) return
          if (Date.now() > deadline) {
            setBusy(true)
            update("二维码已过期，请换一张")
            return
          }
          const result = await checkRailQr(next.uuid)
          if (!alive || run !== runRef.current) return
          if (result.status === "waiting") update("打开 12306 App，首页「扫一扫」扫描二维码")
          else if (result.status === "scanned") update("已扫码，请在手机 12306 里点「确认登录」")
          else if (result.status === "authorized" && result.loggedIn) {
            setBusy(true)
            update("登录成功，正在读取行程…")
            try { HapticFeedback.notificationSuccess() } catch { }
            const synced = await refreshRailOnly()
            if (synced.railState !== "ok" || synced.errors.length) {
              setBusy(false)
              update(`12306 已登录，但行程同步失败：${synced.errors[0] || "请返回后下拉重试"}`)
              props.onDone()
              return
            }
            props.onDone()
            dismiss()
            return
          } else if (result.status === "expired") {
            setBusy(true)
            update(result.message || "二维码已过期，请换一张")
            return
          } else if (result.status === "error") {
            setBusy(true)
            update(result.message || "二维码登录失败")
            return
          }
        }
      } catch (error) {
        if (!alive || run !== runRef.current) return
        setBusy(true)
        setQr(null)
        update(String((error as Error)?.message ?? error))
      }
    }
    void start()
    return () => {
      alive = false
      runRef.current++
      if (timer !== null) clearTimeout(timer)
    }
  }, [round])

  async function retrySync() {
    if (busy) return
    setBusy(true)
    setStatus("正在重试同步行程…")
    const synced = await refreshRailOnly()
    props.onDone()
    if (synced.railState === "ok" && !synced.errors.length) {
      try { HapticFeedback.notificationSuccess() } catch { }
      dismiss()
      return
    }
    setBusy(false)
    setStatus(`同步仍失败：${synced.errors[0] || "请稍后下拉重试"}`)
  }

  return (
    <Page
      title="扫码登录 12306"
      hue="#E64A45"
      trailing={<Button title="换一张" systemImage="arrow.clockwise" disabled={busy && !challenge} action={() => setRound(value => value + 1)} />}
    >
      <Card inner={20}>
        <VStack spacing={16} frame={{ maxWidth: "infinity" }}>
          <VStack frame={{ width: 248, height: 248 }} padding={14} background="white" clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}>
            {qr ? (
              <Image image={qr} resizable antialiased interpolation="high" scaleToFit frame={{ width: 220, height: 220 }} />
            ) : (
              <VStack spacing={10} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
                {busy ? <ProgressView /> : <Image systemName="qrcode" font={78} foregroundStyle="gray" />}
                <Text font={FONT.label} foregroundStyle="gray" multilineTextAlignment="center">{status}</Text>
              </VStack>
            )}
          </VStack>
          <VStack spacing={5} frame={{ maxWidth: "infinity" }}>
            <Text font={FONT.title} fontWeight="semibold" multilineTextAlignment="center">{status}</Text>
            <Text font={FONT.note} foregroundStyle={C.secondary} multilineTextAlignment="center">
              二维码由 12306 官方接口下发，约 2 秒检查一次状态；确认后自动完成登录。
            </Text>
          </VStack>
          {status.includes("同步失败") ? (
            <WideButton title="重试同步行程" icon="arrow.clockwise" action={() => { void retrySync() }} disabled={busy} />
          ) : null}
          {challenge ? <WideButton title="换一张二维码" icon="arrow.clockwise" action={() => setRound(value => value + 1)} /> : null}
          <NavigationLink destination={<WebLogin12306Page onDone={props.onDone} />} buttonStyle="plain">
            <Text font={FONT.text} fontWeight="semibold" foregroundStyle={C.blue}>改用官方网页登录</Text>
          </NavigationLink>
        </VStack>
      </Card>
      <Note text="二维码内容与登录票据只用于 12306 官方登录流程；脚本不会读取或保存你的 12306 密码。" />
    </Page>
  )
}

export function WebLogin12306Page(props: { onDone: () => void }) {
  const dismiss = Navigation.useDismiss()
  const [wv] = useState(() => new WebViewController({
    ephemeral: true,
    preferredContentMode: "mobile",
    settings: { customUserAgent: UA },
  }))
  const [note, setNote] = useState("在官方页面完成登录后，点右上角「完成」。")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    wv.shouldAllowRequest = async (request: any) => /^(https?:\/\/[^/]*12306\.cn|https?:\/\/12306\.cn|about:|data:|blob:)/i.test(String(request?.url ?? ""))
    void (async () => {
      try {
        await wv.loadURL("https://kyfw.12306.cn/otn/resources/login.html")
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
    setNote("正在确认 12306 登录状态…")
    try {
      const cookies = await wv.getAllCookies()
      const usable = (cookies || []).filter((cookie: any) => /12306\.cn$/i.test(String(cookie.domain ?? "").replace(/^\./, "")))
      if (!usable.length) throw new Error("还没有读到 12306 登录 Cookie，请先在页面里完成登录")
      await loginRailFromWebCookies(usable)
      setNote("登录成功，正在读取行程…")
      const synced = await refreshRailOnly()
      if (synced.railState !== "ok" || synced.errors.length) {
        setNote(`12306 已登录，但行程同步失败：${synced.errors[0] || "请点完成重试"}`)
        setBusy(false)
        props.onDone()
        return
      }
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
      navigationTitle="网页登录 12306"
      navigationBarTitleDisplayMode="inline"
      toolbar={{ topBarTrailing: <Button title={busy ? "确认中…" : "完成"} disabled={busy} action={() => { void finish() }} /> }}>
      <WebView controller={wv} />
      <HStack spacing={8} padding={{ horizontal: 16, vertical: 9 }} frame={{ maxWidth: "infinity" }}>
        {busy ? <ProgressView controlSize="mini" /> : null}
        <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={3}>{note}</Text>
      </HStack>
    </VStack>
  )
}
