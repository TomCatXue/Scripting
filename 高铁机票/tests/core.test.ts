import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import {
  installGlobals,
  resetTestState,
  setMockArchivePass,
  setMockCalendars,
  setMockCalendarEvents,
  setMockFetch,
  setMockFile,
} from "./globals.ts"

installGlobals()

const model = await import("../model.ts")
const railway = await import("../railway12306.ts")
const calendar = await import("../calendar.ts")
const importer = await import("../importText.ts")
const pkpass = await import("../pkpass.ts")
const store = await import("../store.ts")
const sync = await import("../sync.ts")
const codes = await import("../codes.ts")
const platformPage = await import("../platformPage.ts")
const widgetStyles = await import("../widgetStyles.ts")
const platforms = await import("../platforms.ts")
const routeMap = await import("../routeMap.ts")
const routeMapCache = await import("../ui/routeMapCache.ts")

function localIso(year: number, month: number, day: number, hour: number, minute: number): string {
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString()
}

test("model: airport codes, masking, status and countdown", () => {
  assert.equal(model.airportCodeOf("北京首都国际机场T2"), "PEK")
  assert.equal(model.airportCodeOf("上海虹桥国际机场"), "SHA")
  assert.equal(model.airportCodeOf("PEK"), "PEK")
  assert.equal(model.maskPassenger("张三"), "张*")
  assert.equal(model.maskPassenger("欧阳娜娜"), "欧**")
  assert.equal(model.maskPassengers(["张三", "李四", "王五"]), "张*、李* 等3人")

  const depart = localIso(2026, 12, 30, 8, 30)
  const arrive = localIso(2026, 12, 30, 12, 30)
  assert.equal(model.tripStatusOf({ departAt: depart, arriveAt: arrive }, new Date(2026, 11, 30, 6, 0).getTime()), "upcoming")
  assert.equal(model.tripStatusOf({ departAt: depart, arriveAt: arrive }, new Date(2026, 11, 30, 7, 0).getTime()), "boarding")
  assert.equal(model.tripStatusOf({ departAt: depart, arriveAt: arrive }, new Date(2026, 11, 30, 9, 0).getTime()), "departed")
  assert.equal(model.tripStatusOf({ departAt: depart, arriveAt: arrive }, new Date(2026, 11, 30, 13, 0).getTime()), "arrived")
  assert.equal(model.tripStatusOf({ departAt: depart, arriveAt: arrive, statusText: "已退票" }), "cancelled")
  assert.match(model.countdownLabel(depart, new Date(2026, 11, 30, 6, 30).getTime()), /2 小时/)
})

test("model: merge prefers 12306 and widget snapshot strips sensitive fields", () => {
  const depart = localIso(2026, 12, 30, 8, 30)
  const rail = {
    id: "rail:12306:1",
    kind: "rail" as const,
    source: "12306" as const,
    code: "G101",
    from: "北京南站",
    to: "上海虹桥站",
    departAt: depart,
    arriveAt: localIso(2026, 12, 30, 13, 28),
    seat: "12A",
    coach: "05",
    passengers: ["张三"],
    orderNo: "ORDER-SECRET",
    bookingRef: "PNR-SECRET",
    createdAt: 1,
    updatedAt: 2,
  }
  const calendarTrip = {
    ...rail,
    id: "calendar:1",
    source: "umetrip" as const,
    eventId: "event-1",
    calendarId: "cal-1",
    passengers: ["张三", "李四"],
    notes: "来自航旅纵横",
  }
  const merged = model.mergeTrips([calendarTrip], [rail])
  assert.equal(merged.length, 1)
  assert.equal(merged[0].source, "12306")
  assert.equal(merged[0].orderNo, "ORDER-SECRET")
  assert.deepEqual(merged[0].passengers?.sort(), ["张三", "李四"].sort())

  const widgetTrips = model.buildWidgetTrips([rail], {
    maskPassenger: true,
    hasCode: () => false,
    now: new Date(2026, 11, 30, 6, 0).getTime(),
  })
  assert.equal(widgetTrips.length, 1)
  assert.equal(widgetTrips[0].passenger, "张*")
  const serialized = JSON.stringify(widgetTrips)
  assert.equal(serialized.includes("ORDER-SECRET"), false)
  assert.equal(serialized.includes("PNR-SECRET"), false)
  assert.equal(serialized.includes("李四"), false)
})

test("railway: cookie filtering and QR login protocol", async () => {
  resetTestState()
  const cookies = railway.mergeRailCookies([], [
    { name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" },
    { name: "evil", value: "x", domain: ".example.com" },
    { name: "OLD", value: "1", domain: ".12306.cn", expiresDate: "2000-01-01T00:00:00Z" },
  ], Date.parse("2026-12-28T00:00:00Z"))
  assert.deepEqual(cookies.map(cookie => cookie.name), ["RAIL_DEVICEID"])

  const calls: string[] = []
  setMockFetch(async (url, init) => {
    calls.push(`${init?.method || "GET"} ${url}`)
    if (url.endsWith("/otn/resources/login.html")) {
      return { status: 200, text: "<!doctype html><html>login</html>", cookies: [{ name: "BIGipServerpassport", value: "1", domain: "kyfw.12306.cn" }] }
    }
    if (url.endsWith("/passport/web/create-qr64")) {
      return { status: 200, body: { result_code: "0", result_message: "ok", uuid: "uuid-1", image: "iVBORw0KGgo=" }, cookies: [{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }] }
    }
    if (url.endsWith("/passport/web/checkqr")) {
      return { status: 200, body: { result_code: "0", result_message: "waiting" } }
    }
    if (url.endsWith("/otn/login/conf")) {
      return { status: 200, body: { data: { is_login: "N" } } }
    }
    return { status: 404, body: { error: url } }
  })
  const qr = await railway.createRailQr()
  assert.equal(qr.uuid, "uuid-1")
  assert.equal(qr.imageBase64, "iVBORw0KGgo=")
  assert.equal((await railway.checkRailQr("uuid-1")).status, "waiting")
  assert.equal((await railway.checkRailLogin()).loggedIn, false)
  assert.ok(calls.some(line => line.includes("create-qr64")))
  assert.ok(railway.railCookieHeader().includes("RAIL_DEVICEID=abc"))
})

test("railway: maps 12306 order fields and timestamps", () => {
  const trip = railway.mapRailOrder({
    sequence_no: "E123456789",
    train_code_page: "G101",
    from_station_name_page: ["北京南"],
    to_station_name_page: ["上海虹桥"],
    start_train_date_page: "2026-12-30",
    start_time_page: "08:30",
    arrive_time_page: "13:28",
    ticket_totalnum: "2",
    order_status_name: "已支付",
    tickets: [
      {
        passengerDTO: { passenger_name: "张三" },
        ticket_type_name: "成人票",
        seat_type_name: "二等座",
        coach_name: "05",
        seat_name: "12A",
        str_ticket_price_page: "553元",
        ticket_status_name: "已出票",
      },
      {
        passengerDTO: { passenger_name: "李四" },
        seat_type_name: "二等座",
        coach_name: "05",
        seat_name: "12B",
        ticket_price: 55300,
        ticket_status_name: "已出票",
      },
    ],
  }, Date.parse("2026-12-28T00:00:00Z"))!
  assert.equal(trip.kind, "rail")
  assert.equal(trip.code, "G101")
  assert.equal(trip.from, "北京南")
  assert.equal(trip.to, "上海虹桥")
  assert.equal(trip.seat, "12A")
  assert.equal(trip.coach, "05")
  assert.equal(trip.cabin, "二等座")
  assert.equal(trip.ticketCount, 2)
  assert.equal(trip.orderNo, "E123456789")
  assert.equal(trip.price, "¥1106")
  assert.deepEqual(trip.passengers, ["张三", "李四"])
  assert.equal(new Date(trip.departAt).getHours(), 8)
  assert.equal(new Date(trip.arriveAt!).getHours(), 13)
})

test("railway: maps electronic ticket number and fetches official itinerary notice", async () => {
  resetTestState()
  const depart = new Date()
  depart.setDate(depart.getDate() + 2)
  const date = `${depart.getFullYear()}-${String(depart.getMonth() + 1).padStart(2, "0")}-${String(depart.getDate()).padStart(2, "0")}`
  const queryTypes: string[] = []
  railway.saveRailCookies([{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }])
  setMockFetch(async (url, init) => {
    const body = String(init?.body ?? "")
    if (url.endsWith("/otn/login/conf")) return { status: 200, body: { data: { is_login: "Y" } } }
    if (url.endsWith("/otn/queryOrder/queryMyOrder")) {
      const match = body.match(/queryType=(\d+)/)
      if (match) queryTypes.push(match[1])
      return {
        status: 200,
        body: {
          data: {
            OrderDTODataList: [{
              sequence_no: "QR-ORDER",
              train_code_page: "G101",
              from_station_name_page: "北京南",
              to_station_name_page: "上海虹桥",
              start_train_date_page: date,
              start_time_page: "09:00",
              arrive_time_page: "13:28",
              tickets: [{ passengerDTO: { passenger_name: "张三" }, seat_name: "12A", ext_ticket_no: "E-TICKET-1" }],
            }],
          },
        },
      }
    }
    if (url.endsWith("/otn/psr/getItineraryNotice")) {
      return { status: 200, body: { data: { itinerary_notice: { qrcode: "QUJDRA==" } } } }
    }
    return { status: 404, body: { error: url } }
  })
  const result = await sync.refreshRailOnly(Date.now())
  assert.equal(result.railState, "ok")
  assert.equal(result.trips[0].extTicketNo, "E-TICKET-1")
  assert.ok(queryTypes.includes("1"))
  assert.ok(queryTypes.includes("2"))
  const code = codes.getCodeForTrip(result.trips[0])
  assert.equal(code?.source, "12306")
  assert.equal(code?.imageBase64, "QUJDRA==")
  assert.equal(store.loadSnapshot()?.trips[0].hasCode, true)
})

test("calendar: parses flight, train and source attribution", () => {
  const flight = calendar.parseCalendarEvent({
    identifier: "evt-flight",
    title: "MU5101 北京首都T2 → 上海虹桥T2",
    notes: "登机口 C12\n座位 32A\n乘机人 张三\n预订编号 ABC123",
    location: "北京首都国际机场T2",
    startDate: new Date(2026, 11, 30, 8, 30),
    endDate: new Date(2026, 11, 30, 10, 50),
    calendar: { identifier: "cal-1", title: "航旅纵横" },
  }, Date.parse("2026-12-28T00:00:00Z"))!
  assert.equal(flight.kind, "flight")
  assert.equal(flight.code, "MU5101")
  assert.equal(flight.source, "umetrip")
  assert.equal(flight.fromCode, "PEK")
  assert.equal(flight.toCode, "SHA")
  assert.equal(flight.gate, "C12")
  assert.equal(flight.seat, "32A")
  assert.equal(flight.bookingRef, "ABC123")
  assert.deepEqual(flight.passengers, ["张三"])

  const rail = calendar.parseCalendarEvent({
    identifier: "evt-rail",
    title: "G101 北京南站 → 上海虹桥站",
    notes: "检票口 12B\n座位 12A\n乘客 李四",
    startDate: new Date(2026, 11, 30, 8, 30),
    endDate: new Date(2026, 11, 30, 13, 28),
    calendar: { identifier: "cal-2", title: "携程行程" },
  }, Date.parse("2026-12-28T00:00:00Z"))!
  assert.equal(rail.kind, "rail")
  assert.equal(rail.code, "G101")
  assert.equal(rail.source, "ctrip")
  assert.equal(rail.gate, "12B")
  assert.equal(rail.seat, "12A")
})

test("importText: parses a shared flight line", () => {
  const trip = importer.parseImportedText("MU5101 2026-12-30 08:30 北京首都T2 → 上海虹桥T2 登机口 C12 座位 32A", Date.parse("2026-12-28T00:00:00Z"))!
  assert.equal(trip.kind, "flight")
  assert.equal(trip.code, "MU5101")
  assert.equal(trip.gate, "C12")
  assert.equal(trip.seat, "32A")
  assert.equal(new Date(trip.departAt).getHours(), 8)
  assert.equal(trip.source, "import")
})

test("pkpass: parses real barcode and fields; manual code stays in Keychain", async () => {
  resetTestState()
  const pass = {
    formatVersion: 1,
    serialNumber: "PASS-001",
    description: "上海航空登机牌",
    relevantDate: "2026-12-30T08:30:00+08:00",
    barcodes: [{ format: "PKBarcodeFormatQR", message: "official-qr-value", altText: "MU5101" }],
    boardingPass: {
      primaryFields: [
        { key: "depart", label: "From", value: "PEK" },
        { key: "destination", label: "To", value: "SHA" },
      ],
      secondaryFields: [
        { key: "flight", label: "Flight", value: "MU5101" },
        { key: "gate", label: "Gate", value: "C12" },
        { key: "seat", label: "Seat", value: "32A" },
      ],
      auxiliaryFields: [
        { key: "passenger", label: "Passenger", value: "张三" },
        { key: "confirmation", label: "Confirmation", value: "ABC123" },
      ],
    },
  }
  const parsed = pkpass.parsePkPassJson(pass, Date.parse("2026-12-28T00:00:00Z"))
  assert.equal(parsed.trip.kind, "flight")
  assert.equal(parsed.trip.code, "MU5101")
  assert.equal(parsed.trip.from, "PEK")
  assert.equal(parsed.trip.to, "SHA")
  assert.equal(parsed.trip.fromCode, "PEK")
  assert.equal(parsed.trip.toCode, "SHA")
  assert.equal(parsed.trip.gate, "C12")
  assert.equal(parsed.trip.seat, "32A")
  assert.equal(parsed.trip.bookingRef, "ABC123")
  assert.equal(parsed.code.format, "qr")
  assert.equal(parsed.code.value, "official-qr-value")
  assert.equal(parsed.code.source, "pkpass")

  setMockArchivePass(pass)
  setMockFile("/mock/test.pkpass", "zip")
  const imported = await pkpass.importPkPassToStore("/mock/test.pkpass", Date.parse("2026-12-28T00:00:00Z"))
  assert.equal(imported.trip.code, "MU5101")
  assert.equal(store.loadTrips().length, 1)
  assert.equal(store.loadSnapshot()?.trips[0].hasCode, true)
  const codeKey = imported.trip.kind + ":" + imported.trip.code + ":" + model.localDateKey(imported.trip.departAt)
  assert.equal((await import("../codes.ts")).getTripCode(codeKey)?.value, "official-qr-value")

  const pdf417 = pkpass.parsePkPassJson({
    ...pass,
    serialNumber: "PASS-002",
    barcodes: [{ format: "PKBarcodeFormatPDF417", message: "pdf417-value" }],
  }, Date.parse("2026-12-28T00:00:00Z"))
  assert.equal(pdf417.code.format, "pdf417")
})

test("platform page parser: extracts only complete flight/train records", () => {
  const text = "订单列表\n2026-12-30 08:30 北京首都T2 → 上海虹桥T2 MU5101 登机口 C12 座位 32A\n¥1200"
  const trips = platformPage.parsePlatformPageText(text, "ctrip", Date.parse("2026-12-28T00:00:00Z"))
  assert.equal(trips.length, 1)
  assert.equal(trips[0].code, "MU5101")
  assert.equal(trips[0].source, "ctrip")
  assert.equal(trips[0].gate, "C12")
  assert.equal(trips[0].seat, "32A")
  assert.deepEqual(platformPage.parsePlatformPageText("订单列表\nMU5101", "ctrip"), [])
})

test("widget styles: per-size defaults and sample snapshot", () => {
  assert.equal(widgetStyles.defaultStyleFor("systemSmall", { widgetStyle: "auto", widgetDefaults: { systemSmall: "boarding" } }), "boarding")
  assert.equal(widgetStyles.defaultStyleFor("systemMedium", { widgetStyle: "rail", widgetDefaults: {} }), "rail")
  assert.equal(widgetStyles.defaultStyleFor("accessoryRectangular", { widgetStyle: "boarding", widgetDefaults: {} }), "auto")
  assert.equal(widgetStyles.styleSlot("systemExtraLargePortrait"), "systemLarge")
  assert.equal(widgetStyles.stylesForFamily("accessoryCircular").length, 1)
  const snapshot = widgetStyles.sampleSnapshot(Date.parse("2026-12-28T00:00:00Z"))
  assert.equal(snapshot.version, 1)
  assert.ok(snapshot.trips.some(trip => trip.kind === "flight"))
  assert.ok(snapshot.trips.some(trip => trip.kind === "rail"))
  assert.ok(snapshot.trips[0].hasCode)
})

test("route map: known coordinates produce a bounded curved route geometry", () => {
  const geo = routeMap.buildRouteGeometry("北京首都国际机场", "上海虹桥国际机场", "PEK", "SHA", 308, 104)
  assert.equal(geo.knownCoordinates, true)
  assert.equal(geo.path.length, 17)
  assert.ok(geo.from.x < geo.to.x)
  assert.ok(geo.from.y < geo.to.y)
  for (const point of geo.path) {
    assert.ok(point.x >= 0 && point.x <= 308)
    assert.ok(point.y >= 0 && point.y <= 104)
  }
  assert.ok(geo.mid.x > geo.from.x && geo.mid.x < geo.to.x)
  const fallback = routeMap.buildRouteGeometry("未知起点", "未知终点", "", "", 308, 104)
  assert.equal(fallback.knownCoordinates, false)
  assert.ok(fallback.from.x < fallback.to.x)
  const same = routeMap.buildRouteGeometry("北京", "北京", "PEK", "PEK", 308, 104)
  assert.equal(same.knownCoordinates, false)
})

test("route map: snapshot layouts, cache keys and region framing stay bounded", () => {
  const region = routeMap.routeRegion("北京首都国际机场", "上海虹桥国际机场", "PEK", "SHA", 338, 168)
  assert.ok(region)
  assert.ok(region.center.latitude > 31 && region.center.latitude < 40)
  assert.ok(region.center.longitude > 118 && region.center.longitude < 120)
  assert.ok(region.span.latitudeDelta > 8)
  assert.ok(region.span.longitudeDelta > 16)
  assert.equal(routeMap.routeRegion("未知起点", "未知终点", "", "", 338, 168), null)
  assert.equal(routeMap.routeRegion("北京", "北京", "PEK", "PEK", 338, 168), null)

  const key = routeMap.routeMapCacheKey({ from: "北京首都国际机场", to: "上海虹桥国际机场", fromCode: "PEK", toCode: "SHA" })
  assert.ok(key.startsWith("route-"))
  assert.equal(
    key,
    routeMap.routeMapCacheKey({ from: "北京南站", to: "上海虹桥站", fromCode: "", toCode: "" }),
  )
  assert.notEqual(
    key,
    routeMap.routeMapCacheKey({ from: "上海虹桥国际机场", to: "北京首都国际机场", fromCode: "SHA", toCode: "PEK" }),
  )
  assert.equal(routeMap.routeMapCacheKey({ from: "未知", to: "终点" }), "")
  assert.equal(routeMap.routeMapCacheKey({ from: "北京", to: "北京", fromCode: "PEK", toCode: "PEK" }), "")

  const normalized = routeMap.normalizedMapPoint(676, -14, 338, 168)
  assert.equal(normalized.x, 2)
  assert.ok(normalized.y < 0)
  const snapshotGeo = routeMap.buildRouteGeometry("北京", "上海", "PEK", "SHA", 338, 168, {
    visibleHeight: 144,
    from: { x: 68, y: 44 },
    to: { x: 270, y: 112 },
  })
  assert.equal(snapshotGeo.from.x, 68)
  assert.equal(snapshotGeo.to.y, 112)
  for (const point of snapshotGeo.path) {
    assert.ok(point.x >= 0 && point.x <= 338)
    assert.ok(point.y >= 0 && point.y <= 168)
  }
})

test("route map cache: primes light/dark snapshots and repairs an incomplete cache record", async () => {
  resetTestState()
  ;(globalThis as any).Script.env = "index"
  ;(globalThis as any).Script.hasFullAccess = () => true
  let calls = 0
  ;(globalThis as any).MapSnapshotter = {
    async take(options: any) {
      calls += 1
      return {
        size: options.size,
        image: {
          toJPEGData() {
            return (globalThis as any).Data.fromRawString(`jpeg-${options.appearance}`)
          },
        },
        point(coordinate: any) {
          return coordinate.latitude > 35 ? { x: 68, y: 34 } : { x: 270, y: 122 }
        },
      }
    },
  }
  const trips = widgetStyles.sampleSnapshot(Date.parse("2026-12-28T00:00:00Z")).trips
  const trip = trips[0]
  assert.equal(await routeMapCache.prepareRouteMapSnapshots([trip], 1), true)
  assert.equal(calls, 2)
  assert.equal(await routeMapCache.prepareRouteMapSnapshots([trip], 1), false)
  assert.equal(calls, 2)
  const light = routeMapCache.readRouteMapSnapshot(trip, "light")
  assert.ok(light)
  assert.equal(light.image.mockImage, true)
  assert.equal(light.from.x, 68 / 338)
  assert.equal(light.to.y, 122 / 168)
  const dark = routeMapCache.readRouteMapSnapshot(trip, "dark")
  assert.ok(dark)

  const indexPath = `${FileManager.appGroupDocumentsDirectory}/trippal/maps/cache.json`
  const index = JSON.parse(FileManager.readAsStringSync(indexPath))
  delete index.routes[0].positions.light
  FileManager.writeAsStringSync(indexPath, JSON.stringify(index))
  assert.equal(await routeMapCache.prepareRouteMapSnapshots([trip], 1), true)
  assert.equal(calls, 3)
  assert.ok(routeMapCache.readRouteMapSnapshot(trip, "light"))

  ;(globalThis as any).Script.env = "widget"
  assert.equal(await routeMapCache.prepareRouteMapSnapshots([trips[2]], 1), false)
  assert.equal(calls, 3)
  ;(globalThis as any).Script.env = "index"
  delete (globalThis as any).MapSnapshotter
})

test("platforms: official icons exist and session/calendar states are recognized", () => {
  resetTestState()
  assert.ok(platforms.PLATFORMS.length >= 9)
  for (const platform of platforms.PLATFORMS) {
    if (platform.icon === "wallet") continue
    const iconUrl = new URL(`../assets/platforms/${platform.icon}`, import.meta.url)
    assert.equal(fs.existsSync(iconUrl), true, `missing icon for ${platform.id}`)
  }
  assert.equal(platforms.sourceToPlatformId("pkpass"), "wallet")
  assert.equal(platforms.sourceToPlatformId("manual"), null)
  assert.equal(platforms.platformStatus("12306").connected, false)
  railway.saveRailCookies([{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }])
  assert.equal(platforms.platformStatus("12306").connected, true)
  assert.equal(platforms.platformStatus("ctrip").connected, false)
  assert.equal(platforms.savePlatformSession("ctrip", [{ name: "cticket", value: "1", domain: ".ctrip.com" }]), true)
  assert.equal(platforms.platformStatus("ctrip").connected, true)
  assert.equal(platforms.platformStatus("umetrip").connected, false)
  store.patchSettings({ calendarIds: ["cal-1"], calendarTitles: ["航旅纵横"] })
  assert.equal(platforms.platformStatus("umetrip").connected, true)
})

test("calendar: sync reads only selected calendars and parses events", async () => {
  resetTestState()
  setMockCalendars([{ identifier: "cal-1", title: "飞常准" }, { identifier: "cal-2", title: "无关日历" }])
  setMockCalendarEvents([{
    identifier: "evt-1",
    title: "CA1234 北京 → 成都",
    notes: "登机口 A8 座位 12A",
    startDate: new Date(2026, 11, 30, 9, 0),
    endDate: new Date(2026, 11, 30, 12, 0),
    calendar: { identifier: "cal-1", title: "飞常准" },
  }])
  const trips = await calendar.syncCalendarEvents(["cal-1"], { now: new Date(2026, 11, 28).getTime() })
  assert.equal(trips.length, 1)
  assert.equal(trips[0].code, "CA1234")
  assert.equal(trips[0].source, "variflight")
})

test("sync: calendar + 12306 merge, and failed refresh keeps stale snapshot timestamp", async () => {
  resetTestState()
  const now = new Date(2026, 11, 28, 10, 0).getTime()
  store.patchSettings({ calendarIds: ["cal-1"], calendarTitles: ["航旅纵横"] })
  setMockCalendars([{ identifier: "cal-1", title: "航旅纵横" }])
  setMockCalendarEvents([{
    identifier: "evt-1",
    title: "MU5101 北京首都T2 → 上海虹桥T2",
    notes: "登机口 C12 座位 32A",
    startDate: new Date(2026, 11, 30, 8, 30),
    endDate: new Date(2026, 11, 30, 10, 50),
    calendar: { identifier: "cal-1", title: "航旅纵横" },
  }])
  const first = await sync.refreshAll({ force: true, now })
  assert.equal(first.calendarState, "ok")
  assert.equal(first.trips.length, 1)
  assert.equal(first.trips[0].source, "umetrip")
  assert.equal(store.loadSnapshot()?.updatedAt, now)

  railway.saveRailCookies([{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }])
  setMockFetch(async (url) => {
    if (url.endsWith("/otn/login/conf")) return { status: 200, body: { data: { is_login: "Y" } } }
    if (url.endsWith("/otn/queryOrder/queryMyOrder")) {
      return {
        status: 200,
        body: {
          data: {
            OrderDTODataList: [{
              sequence_no: "ORDER-1",
              train_code_page: "G101",
              from_station_name_page: "北京南",
              to_station_name_page: "上海虹桥",
              start_train_date_page: "2026-12-30",
              start_time_page: "09:00",
              arrive_time_page: "13:28",
              ticket_totalnum: "1",
              tickets: [{ passengerDTO: { passenger_name: "张三" }, seat_type_name: "二等座", coach_name: "05", seat_name: "12A", ticket_status_name: "已出票" }],
            }],
          },
        },
      }
    }
    return { status: 404, body: { error: url } }
  })
  const second = await sync.refreshAll({ force: true, now: now + 60_000 })
  assert.equal(second.railState, "ok")
  assert.equal(second.trips.length, 2)
  assert.ok(second.trips.some(trip => trip.source === "12306" && trip.code === "G101"))
  const savedAt = store.loadSnapshot()!.updatedAt

  setMockFetch(async () => ({ status: 503, body: { error: "down" } }))
  setMockCalendars([])
  const third = await sync.refreshAll({ force: true, now: now + 120_000 })
  assert.equal(third.railState, "error")
  assert.equal(third.calendarState, "error")
  assert.equal(store.loadSnapshot()!.updatedAt, savedAt, "失败时不能把旧快照伪装成新数据")
})

test("sync: refreshRailOnly writes a fresh widget snapshot", async () => {
  resetTestState()
  const now = new Date(2026, 11, 28, 11, 0).getTime()
  railway.saveRailCookies([{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }])
  setMockFetch(async (url) => {
    if (url.endsWith("/otn/login/conf")) return { status: 200, body: { data: { is_login: "Y" } } }
    if (url.endsWith("/otn/queryOrder/queryMyOrder")) {
      return {
        status: 200,
        body: {
          data: {
            OrderDTODataList: [{
              sequence_no: "ONLY-RAIL",
              train_code_page: "D1",
              from_station_name_page: "北京",
              to_station_name_page: "沈阳",
              start_train_date_page: "2026-12-30",
              start_time_page: "10:00",
              arrive_time_page: "14:00",
              tickets: [{ passengerDTO: { passenger_name: "张三" }, seat_type_name: "二等座", seat_name: "3A" }],
            }],
          },
        },
      }
    }
    return { status: 404, body: { error: url } }
  })
  const result = await sync.refreshRailOnly(now)
  assert.equal(result.railState, "ok")
  assert.equal(result.trips.length, 1)
  assert.equal(store.loadSnapshot()!.updatedAt, now)
  assert.equal(store.loadSnapshot()!.trips[0].code, "D1")
})

test("sync: widget refresh updates shared snapshot without touching App private trips", async () => {
  resetTestState()
  const now = new Date(2026, 11, 28, 12, 0).getTime()
  const existingCalendar = {
    id: "calendar:keep",
    kind: "flight" as const,
    source: "umetrip" as const,
    code: "MU5101",
    from: "北京",
    to: "上海",
    departAt: localIso(2026, 12, 30, 8, 30),
    status: "upcoming" as const,
    hasCode: false,
    updatedAt: now,
  }
  store.writeSnapshot({ version: 1, trips: [existingCalendar], updatedAt: now, lastSyncAt: now })
  railway.saveRailCookies([{ name: "RAIL_DEVICEID", value: "abc", domain: ".12306.cn" }])
  setMockFetch(async (url) => {
    if (url.endsWith("/otn/login/conf")) return { status: 200, body: { data: { is_login: "Y" } } }
    if (url.endsWith("/otn/queryOrder/queryMyOrder")) {
      return {
        status: 200,
        body: {
          data: {
            OrderDTODataList: [{
              sequence_no: "WIDGET-1",
              train_code_page: "G101",
              from_station_name_page: "北京南",
              to_station_name_page: "上海虹桥",
              start_train_date_page: "2026-12-30",
              start_time_page: "09:00",
              arrive_time_page: "13:28",
              tickets: [{ passengerDTO: { passenger_name: "张三" }, seat_name: "12A" }],
            }],
          },
        },
      }
    }
    return { status: 404, body: { error: url } }
  })
  const result = await sync.refreshWidget12306(now)
  assert.equal(result.ok, true)
  assert.equal(result.snapshot?.trips.length, 2)
  assert.ok(result.snapshot?.trips.some(trip => trip.source === "umetrip"))
  assert.ok(result.snapshot?.trips.some(trip => trip.source === "12306"))
  assert.equal(store.loadTrips().length, 0, "Widget 不应把私域行程写进 App Storage")
})
