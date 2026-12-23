import {
  Navigation,
  Form,
  Section,
  TextField,
  SecureField,
  Toggle,
  Picker,
  Button,
  useState,
  Text,
  HStack,
  ZStack,
  Image,
  Circle,
  Widget,
} from "scripting"
import type { Color } from "scripting"
import {
  defaultSettings,
  fetchBundle,
  fetchCaptcha,
  formatPhone,
  loadPassword,
  loadSettings,
  loginWithCaptcha,
  normalizeMobile,
  recognizeCaptcha,
  savePassword,
  saveSettings,
  daysLeftText,
  fmtGB,
  type CaptchaChallenge,
  type Settings,
  type WidgetAppearance,
  type WidgetStyle,
} from "./shared"

const ACCENTS: { hex: Color; name: string }[] = [
  { hex: "#FF9F0A", name: "琥珀橙" },
  { hex: "#0A84FF", name: "晴空蓝" },
  { hex: "#30D158", name: "生机绿" },
  { hex: "#FF375F", name: "绯红粉" },
  { hex: "#BF5AF2", name: "星云紫" },
  { hex: "#64D2FF", name: "冰川青" },
]

export function SettingsPage() {
  const dismiss = Navigation.useDismiss()
  const initial = loadSettings()

  const [mobile, setMobile] = useState(initial.mobile)
  const [password, setPassword] = useState(loadPassword())
  const [refreshInterval, setRefreshInterval] = useState(String(initial.refreshInterval))
  const [accentColor, setAccentColor] = useState<Color>(initial.accentColor)
  const [maskPhone, setMaskPhone] = useState(initial.maskPhone)
  const [widgetStyle, setWidgetStyle] = useState<WidgetStyle>(initial.widgetStyle)
  const [widgetAppearance, setWidgetAppearance] = useState<WidgetAppearance>(initial.widgetAppearance)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null)
  const [verifyCode, setVerifyCode] = useState("")

  const persist = (): Settings | null => {
    const next: Settings = {
      mobile: normalizeMobile(mobile),
      // Keep the v1.0.0 manually-pasted cookie as a fallback until login succeeds.
      cookie: initial.cookie ?? "",
      refreshInterval: Math.max(15, parseInt(refreshInterval, 10) || defaultSettings.refreshInterval),
      accentColor,
      maskPhone,
      widgetStyle,
      widgetAppearance,
    }
    saveSettings(next)
    if (!savePassword(password)) {
      setStatus("❌ 密码保存到钥匙串失败")
      return null
    }
    return next
  }

  const showBundle = (result: Awaited<ReturnType<typeof fetchBundle>>, masked = maskPhone) => {
    if (result.ok) {
      const b = result.bundle
      setStatus(
        [
          "✅ 登录成功",
          `号码：${formatPhone(b.phone, masked)}`,
          `套餐：${b.bundleName}`,
          `流量：${fmtGB(b.dataRemainMB)} / ${fmtGB(b.dataTotalMB)} GB`,
          `语音：${b.voiceRemain === null ? "—" : `${Math.round(b.voiceRemain)} 分钟`}`,
          `短信：${b.smsText}`,
          `余额：£${b.balance}`,
          `到期：${b.expireDate}（${daysLeftText(b.daysLeft)}）`,
        ].join("\n")
      )
    } else {
      setStatus(`❌ ${result.error}`)
    }
  }

  const handleSave = () => {
    if (!persist()) return
    Widget.reloadAll()
    dismiss()
  }

  /**
   * Fetch a captcha image, OCR it, and — when a code was recognized and the
   * account is filled in — submit the login immediately, no extra tap.
   * A wrong code fetches a fresh image and retries; only when OCR cannot
   * read the image at all does it stop and wait for manual input.
   * Caller owns the busy flag.
   */
  const autoCaptchaLogin = async (next: Settings): Promise<void> => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const nextChallenge = await fetchCaptcha({})
      setChallenge(nextChallenge)
      const recognized = await recognizeCaptcha(nextChallenge.image)
      setVerifyCode(recognized ?? "")
      if (!recognized) {
        setStatus("已获取验证码图片，自动识别失败，请看图输入 4 位数字后点「用验证码登录」")
        return
      }
      setStatus(`已自动识别验证码 ${recognized}，正在自动登录…`)
      const login = await loginWithCaptcha(next.mobile, password, recognized, nextChallenge.jar)
      if (login.ok) {
        const result = await fetchBundle(next)
        showBundle(result, next.maskPhone)
        if (result.ok) Widget.reloadAll()
        return
      }
      if (!/验证码/.test(login.error)) {
        setStatus(`❌ ${login.error}`)
        return
      }
      // Captcha was misread: loop with a fresh image.
    }
    setStatus("自动识别多次未通过，请点「刷新验证码」后看图手动输入")
  }

  const handleTest = async () => {
    const next = persist()
    if (!next) return
    if (!next.mobile || !password) {
      setStatus("请先填写手机号和密码")
      return
    }
    setBusy(true)
    setStatus("正在登录 ctexcel.com（自动识别验证码并自动提交）…")
    try {
      await autoCaptchaLogin(next)
    } catch (error) {
      setStatus(`❌ ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  const handleFetchCaptcha = async () => {
    const next = persist()
    if (!next) return
    setBusy(true)
    try {
      if (!next.mobile || !password) {
        const nextChallenge = await fetchCaptcha({})
        setChallenge(nextChallenge)
        const recognized = await recognizeCaptcha(nextChallenge.image)
        setVerifyCode(recognized ?? "")
        setStatus(
          recognized
            ? `已自动识别验证码 ${recognized}，填好手机号和密码后点「登录并测试」即可自动登录`
            : "已获取验证码图片，请先填手机号和密码"
        )
        return
      }
      await autoCaptchaLogin(next)
    } catch (error) {
      setStatus(`❌ ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  const handleManualLogin = async () => {
    const next = persist()
    if (!next) return
    if (!next.mobile || !password) {
      setStatus("请先填写手机号和密码")
      return
    }
    if (!challenge) {
      await handleFetchCaptcha()
      return
    }
    if (!/^\d{4}$/.test(verifyCode.trim())) {
      setStatus("请输入 4 位数字验证码")
      return
    }
    setBusy(true)
    setStatus("正在登录 ctexcel.com…")
    try {
      const login = await loginWithCaptcha(next.mobile, password, verifyCode, challenge.jar)
      if (!login.ok) {
        if (/验证码/.test(login.error)) {
          // Wrong/expired code: fetch a fresh one and auto-submit it.
          setStatus(`❌ ${login.error}，正在重新获取验证码自动登录…`)
          await autoCaptchaLogin(next)
        } else {
          setStatus(`❌ ${login.error}`)
        }
        return
      }
      const result = await fetchBundle(next)
      showBundle(result, next.maskPhone)
      if (result.ok) Widget.reloadAll()
    } catch (error) {
      setStatus(`❌ ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  const handlePreview = async (family: "systemSmall" | "systemMedium" | "systemLarge" = "systemMedium") => {
    if (!persist()) return
    Widget.reloadAll()
    try {
      await Widget.preview({ family })
    } catch (error) {
      setStatus(`预览失败：${String(error)}`)
    }
  }

  const phonePreview = formatPhone(normalizeMobile(mobile) || "447700900123", maskPhone)

  return (
    <Form navigationTitle="CTExcel 套餐" navigationBarTitleDisplayMode="inline">
      <Section
        header={<Text>账号密码</Text>}
        footer={
          <Text>
            填 CTExcel 手机号和登录密码即可，不用再抓 Cookie。密码和登录会话保存在本机钥匙串；
            登录时的图片验证码会自动识别并自动提交，识别不了时才需要手动输入。
          </Text>
        }
      >
        <TextField
          title="手机号"
          value={mobile}
          prompt="07xxxxxxxxx 或 447xxxxxxxxx"
          onChanged={setMobile}
        />
        <SecureField
          title="密码"
          value={password}
          prompt="CTExcel 登录密码"
          onChanged={setPassword}
        />
      </Section>

      <Section
        header={<Text>验证码（自动识别并自动登录）</Text>}
        footer={
          <Text>
            获取图片后会自动识别并直接提交登录，不用再手动点；只有自动识别失败时才需要看图输入。
            验证码与本次图片绑定。
          </Text>
        }
      >
        {challenge?.image ? (
          <HStack spacing={12} padding={{ vertical: 6 }}>
            <Image
              image={challenge.image}
              resizable
              scaleToFit
              frame={{ width: 150, height: 36 }}
            />
            <Button title="刷新并自动登录" action={handleFetchCaptcha} disabled={busy} />
          </HStack>
        ) : (
          <Button title="获取验证码并自动登录" action={handleFetchCaptcha} disabled={busy} />
        )}
        <TextField
          title="验证码"
          value={verifyCode}
          prompt="4 位数字"
          onChanged={setVerifyCode}
        />
        <Button
          title={busy ? "登录中…" : "用验证码登录"}
          action={handleManualLogin}
          disabled={busy}
        />
      </Section>

      <Section
        header={<Text>刷新</Text>}
        footer={
          <Text>
            小组件按间隔在后台刷新，系统可能会延迟。数据或会话失效时，会用保存的账号密码在后台
            自动重新登录（验证码自动识别）再获取新数据；失败时先显示上次数据并提前重试。
          </Text>
        }
      >
        <TextField
          title="间隔（分钟）"
          value={refreshInterval}
          prompt="30"
          onChanged={setRefreshInterval}
        />
      </Section>

      <Section
        header={<Text>隐私显示</Text>}
        footer={<Text>{`仅隐藏展示文字，不影响账号登录。当前效果：${phonePreview}`}</Text>}
      >
        <Toggle title="隐藏手机号中间三位" value={maskPhone} onChanged={setMaskPhone} />
      </Section>

      <Section
        header={<Text>小组件外观</Text>}
        footer={
          <Text>
            桌面同时放多个组件时，也可长按组件 → 编辑小组件 → 参数填写 dashboard / rings / minimal
            单独指定风格。开启透明背景后会自动切换液态玻璃材质。
          </Text>
        }
      >
        <Picker
          title="布局风格"
          pickerStyle="navigationLink"
          value={widgetStyle}
          onChanged={value => setWidgetStyle(value as WidgetStyle)}
        >
          <Text tag="dashboard">风格一 · 液态玻璃仪表盘</Text>
          <Text tag="rings">风格二 · 健身圆环清单</Text>
          <Text tag="minimal">风格四 · 极简通透无框</Text>
        </Picker>
        <Picker
          title="配色模式"
          pickerStyle="navigationLink"
          value={widgetAppearance}
          onChanged={value => setWidgetAppearance(value as WidgetAppearance)}
        >
          <Text tag="auto">跟随系统与壁纸</Text>
          <Text tag="light">固定浅色</Text>
          <Text tag="dark">固定深色</Text>
        </Picker>
      </Section>

      <Section header={<Text>强调色</Text>}>
        <HStack spacing={10} padding={{ vertical: 6 }}>
          {ACCENTS.map(item => (
            <Button key={item.hex} action={() => setAccentColor(item.hex)}>
              <ZStack frame={{ width: 34, height: 34 }}>
                <Circle fill={item.hex} frame={{ width: 28, height: 28 }} />
                {accentColor === item.hex ? (
                  <Image systemName="checkmark" font={12} fontWeight="bold" foregroundStyle="#FFFFFF" />
                ) : null}
              </ZStack>
            </Button>
          ))}
        </HStack>
      </Section>

      <Section header={<Text>操作</Text>}>
        <Button title={busy ? "登录中…" : "登录并测试"} action={handleTest} disabled={busy} />
        <HStack spacing={8}>
          <Button title="预览小号" buttonStyle="bordered" action={() => handlePreview("systemSmall")} />
          <Button title="预览中号" buttonStyle="bordered" action={() => handlePreview("systemMedium")} />
          <Button title="预览大号" buttonStyle="bordered" action={() => handlePreview("systemLarge")} />
        </HStack>
        <Button title="保存并刷新组件" action={handleSave} />
      </Section>

      {status ? (
        <Section header={<Text>结果</Text>}>
          <Text font="footnote" foregroundStyle="secondaryLabel">
            {status}
          </Text>
        </Section>
      ) : null}
    </Form>
  )
}
