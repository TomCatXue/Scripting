import {
  Button,
  HStack,
  Navigation,
  Spacer,
  Text,
  TextField,
  VStack,
  useState,
} from "scripting"
import { airportCodeOf, airlineOf, normalizeTripCode, type Trip, type TripKind } from "../model"
import { parseImportedText } from "../importText"
import { importPkPassToStore, pickPkPassFile } from "../pkpass"
import { syncSnapshot, upsertTrip } from "../store"
import { C, FONT } from "../theme"
import { ActionRow, Card, Divider, Note, Page, Rows, Title, WideButton } from "./kit"

function localInput(iso?: string): string {
  if (!iso) return ""
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ""
  const p = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`
}

function parseLocalInput(value: string): Date | null {
  const text = String(value ?? "").trim()
  const match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:\s+(\d{1,2})[:：](\d{1,2}))?/)
  if (!match) return null
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    match[4] ? Number(match[4]) : 0,
    match[5] ? Number(match[5]) : 0,
    0,
    0,
  )
  return Number.isFinite(date.getTime()) ? date : null
}

function Field(props: { title: string; value: string; onChanged: (value: string) => void; prompt?: string }) {
  return (
    <TextField
      title={props.title}
      value={props.value}
      onChanged={props.onChanged}
      prompt={props.prompt}
      frame={{ maxWidth: "infinity" }}
    />
  )
}

export function AddTripPage(props: { onChanged: () => void; existing?: Trip }) {
  const dismiss = Navigation.useDismiss()
  const existing = props.existing
  const [kind, setKind] = useState<TripKind>(existing?.kind ?? "flight")
  const [source, setSource] = useState(existing?.source ?? "manual")
  const [code, setCode] = useState(existing?.code ?? "")
  const [from, setFrom] = useState(existing?.from ?? "")
  const [to, setTo] = useState(existing?.to ?? "")
  const [depart, setDepart] = useState(localInput(existing?.departAt))
  const [arrive, setArrive] = useState(localInput(existing?.arriveAt))
  const [terminal, setTerminal] = useState(existing?.terminal ?? "")
  const [gate, setGate] = useState(existing?.gate ?? "")
  const [seat, setSeat] = useState(existing?.seat ?? "")
  const [coach, setCoach] = useState(existing?.coach ?? "")
  const [cabin, setCabin] = useState(existing?.cabin ?? "")
  const [passenger, setPassenger] = useState((existing?.passengers ?? []).join("、"))
  const [bookingRef, setBookingRef] = useState(existing?.bookingRef ?? "")
  const [notes, setNotes] = useState(existing?.notes ?? "")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")

  async function importText() {
    setNote("")
    const raw = await Dialog.prompt({
      title: "粘贴行程文本",
      message: "支持常见航班短信/邮件、12306 行程文本或含车次/航班号和出发时间的文本。",
      placeholder: "例如：MU5101 2026-12-30 08:30 北京首都T2 → 上海虹桥T2",
      confirmLabel: "识别",
      cancelLabel: "取消",
    }).catch(() => null)
    if (!raw?.trim()) return
    const parsed = parseImportedText(raw, Date.now())
    if (!parsed) {
      setNote("没有识别到完整行程，请检查日期、航班号/车次或出发到达地，也可以手动填写。")
      return
    }
    setKind(parsed.kind)
    setSource(existing?.source ?? "import")
    setCode(parsed.code)
    setFrom(parsed.from)
    setTo(parsed.to)
    setDepart(localInput(parsed.departAt))
    setArrive(localInput(parsed.arriveAt))
    setTerminal(parsed.terminal ?? "")
    setGate(parsed.gate ?? "")
    setSeat(parsed.seat ?? "")
    setCoach(parsed.coach ?? "")
    setCabin(parsed.cabin ?? "")
    setPassenger((parsed.passengers ?? []).join("、"))
    setBookingRef(parsed.bookingRef ?? "")
    setNotes(parsed.notes ?? "")
    setNote("已识别，请核对字段后点「保存行程」。")
  }

  async function importPkPass() {
    if (busy) return
    setBusy(true)
    setNote("")
    try {
      const path = await pickPkPassFile()
      if (!path) return
      const result = await importPkPassToStore(path)
      try { HapticFeedback.notificationSuccess() } catch { }
      props.onChanged()
      setNote(`已导入 ${result.trip.code || "登机牌"}，码值已保存到本机钥匙串。`)
      dismiss()
    } catch (error) {
      setNote(String((error as Error)?.message ?? error))
    } finally {
      try { DocumentPicker.stopAcessingSecurityScopedResources() } catch { }
      setBusy(false)
    }
  }

  function save() {
    if (busy) return
    const date = parseLocalInput(depart)
    if (!date) {
      setNote("请填写有效的出发时间，格式如 2026-12-30 08:30。")
      return
    }
    const normalizedCode = normalizeTripCode(code, kind)
    if (!normalizedCode && !from.trim() && !to.trim()) {
      setNote("至少填写航班号/车次或出发、到达地。")
      return
    }
    const arrivalDate = parseLocalInput(arrive)
    const now = Date.now()
    const next: Trip = {
      ...(existing ?? {}),
      id: existing?.id ?? `${kind}:${source}:${now}`,
      kind,
      source: existing?.source ?? source,
      code: normalizedCode,
      airline: kind === "flight" ? airlineOf(normalizedCode) : undefined,
      from: from.trim(),
      to: to.trim(),
      fromCode: kind === "flight" ? airportCodeOf(from) : undefined,
      toCode: kind === "flight" ? airportCodeOf(to) : undefined,
      departAt: date.toISOString(),
      arriveAt: arrivalDate?.toISOString(),
      terminal: terminal.trim() || undefined,
      gate: gate.trim().toUpperCase() || undefined,
      seat: seat.trim().toUpperCase() || undefined,
      coach: coach.trim() || undefined,
      cabin: cabin.trim() || undefined,
      passengers: passenger.split(/[、,，\s]+/).map(value => value.trim()).filter(Boolean),
      ticketCount: passenger.split(/[、,，\s]+/).filter(value => value.trim()).length || 1,
      bookingRef: bookingRef.trim().toUpperCase() || undefined,
      notes: notes.trim() || undefined,
      statusText: existing?.statusText ?? "手动添加",
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    upsertTrip(next)
    syncSnapshot()
    try { HapticFeedback.notificationSuccess() } catch { }
    props.onChanged()
    dismiss()
  }

  return (
    <Page
      title={existing ? "编辑行程" : "添加行程"}
      hue={kind === "rail" ? "#E5484D" : "#0A84FF"}
      trailing={<Button title="保存" disabled={busy} action={save} />}
    >
      <Card inner={14}>
        <HStack spacing={8}>
          {(["flight", "rail"] as TripKind[]).map(value => {
            const selected = kind === value
            return (
              <Button key={value} buttonStyle="plain" action={() => setKind(value)}>
                <Text
                  font={FONT.text}
                  fontWeight="semibold"
                  foregroundStyle={selected ? "white" : C.label}
                  padding={{ horizontal: 18, vertical: 9 }}
                  background={{ style: selected ? (value === "rail" ? "#E5484D" : "#0A84FF") : C.fill, shape: { type: "capsule", style: "continuous" } }}
                  contentShape="capsule"
                >
                  {value === "flight" ? "航班" : "火车"}
                </Text>
              </Button>
            )
          })}
          <Spacer />
          <Text font={FONT.note} foregroundStyle={C.secondary}>{existing ? "修改后保存" : "可先识别再核对"}</Text>
        </HStack>
      </Card>

      <Card inner={0}>
        <VStack spacing={0} padding={{ horizontal: 14 }}>
          <Field title={kind === "flight" ? "航班号" : "车次"} value={code} onChanged={setCode} prompt={kind === "flight" ? "例如 MU5101" : "例如 G101"} />
          <Divider />
          <Field title={kind === "flight" ? "出发机场/城市" : "出发站"} value={from} onChanged={setFrom} prompt={kind === "flight" ? "例如 北京首都国际机场" : "例如 北京南站"} />
          <Divider />
          <Field title={kind === "flight" ? "到达机场/城市" : "到达站"} value={to} onChanged={setTo} prompt={kind === "flight" ? "例如 上海虹桥国际机场" : "例如 上海虹桥站"} />
          <Divider />
          <Field title="出发时间" value={depart} onChanged={setDepart} prompt="2026-12-30 08:30" />
          <Divider />
          <Field title="到达时间（可选）" value={arrive} onChanged={setArrive} prompt="2026-12-30 10:50" />
        </VStack>
      </Card>

      <Title text="出行信息" />
      <Card inner={0}>
        <VStack spacing={0} padding={{ horizontal: 14 }}>
          <Field title={kind === "flight" ? "航站楼" : "车厢"} value={kind === "flight" ? terminal : coach} onChanged={kind === "flight" ? setTerminal : setCoach} prompt={kind === "flight" ? "例如 T2" : "例如 05"} />
          <Divider />
          <Field title={kind === "flight" ? "登机口" : "检票口"} value={gate} onChanged={setGate} prompt={kind === "flight" ? "例如 C12" : "例如 12B"} />
          <Divider />
          <Field title={kind === "flight" ? "座位" : "座位号"} value={seat} onChanged={setSeat} prompt={kind === "flight" ? "例如 32A" : "例如 12A"} />
          {kind === "rail" ? <Divider /> : null}
          {kind === "rail" ? <Field title="席别" value={cabin} onChanged={setCabin} prompt="例如 二等座" /> : null}
          <Divider />
          <Field title="乘客（多人用顿号分隔）" value={passenger} onChanged={setPassenger} prompt="例如 张三、李四" />
          <Divider />
          <Field title={kind === "flight" ? "预订号 / PNR（可选）" : "订单号（可选）"} value={bookingRef} onChanged={setBookingRef} prompt={kind === "flight" ? "例如 ABC123" : "12306 订单号"} />
          <Divider />
          <Field title="备注（可选）" value={notes} onChanged={setNotes} prompt="例如 靠窗、提前值机" />
        </VStack>
      </Card>

      <VStack spacing={10}>
        <WideButton title="保存行程" icon="checkmark" action={save} disabled={busy} />
        <Rows>
          <ActionRow icon="text.viewfinder" iconColor={C.blue} title="从文本识别" sub="粘贴短信、邮件或行程文本后自动填入" action={() => { void importText() }} />
          <ActionRow icon="wallet.pass" iconColor={C.orange} title="导入 .pkpass 登机牌" sub="读取 Apple 钱包登机牌里的真实字段和条码" action={() => { void importPkPass() }} disabled={busy} />
        </Rows>
      </VStack>
      {note ? <Note text={note} color={note.includes("失败") || note.includes("没有识别") ? C.orange : C.secondary} /> : null}
      <Note text="手动填写的行程只保存在本机；.pkpass 条码保存在 Keychain，不会进入小组件缓存或日志。动态乘车码/登机码仍以官方 App 为准。" />
    </Page>
  )
}
