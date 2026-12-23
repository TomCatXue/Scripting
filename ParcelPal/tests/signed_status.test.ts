import test from "node:test";
import assert from "node:assert/strict";
import { installGlobals, resetTestState, setMockFetch } from "./globals.ts";
import { scheduledNotifications } from "./scripting.mock.ts";

installGlobals();

const model = await import("../utils/model.ts");
const store = await import("../store.ts");
const platformSync = await import("../utils/platformSync.ts");
const kdniao = await import("../kdniao.ts");
const widgetRefresh = await import("../utils/widgetRefresh.ts");
const widgetTasks = await import("../utils/widgetTasks.ts");
const cainiao = await import("../utils/cainiao.ts");
const net = await import("../utils/net.ts");
const pddExpress = await import("../utils/pddExpress.ts");
const jd = await import("../utils/jd.ts");

function resetAll() {
  resetTestState();
  setMockFetch(async (url) => ({
    status: 404,
    text: JSON.stringify({ error: `unexpected fetch: ${url}` }),
  }));
}

function seedTbCookies() {
  Keychain.set(
    model.COOKIE_KEY,
    JSON.stringify([
      { name: "_m_h5_tk", value: "tok123_1700000000000", domain: ".taobao.com", path: "/" },
      { name: "cookie2", value: "mockcookie2", domain: ".taobao.com", path: "/" },
      { name: "unb", value: "987654321", domain: ".taobao.com", path: "/" },
      { name: "tracknick", value: "mockuser", domain: ".taobao.com", path: "/" },
    ]),
  );
}

function mtopParam(url: string, name: string): string {
  const u = new URL(url);
  return u.searchParams.get(name) || "";
}

test("model.arrivalState: distinguishes doorstep sign-off vs station proxy sign-off vs transit", () => {
  const pickedCases = [
    "快件已签收，签收人：本人",
    "已从菜鸟驿站签收",
    "凭取件码签收",
    "【菜鸟驿站】您的快件已签收",
    "客户已签收，感谢使用顺丰速运",
    "包裹已领取",
    "已取出",
    "已取件",
    "用户已取",
    "已完成",
    "交易完成",
    "交易成功",
    "买家已收货",
    "快件已送达，签收人：张三",
  ];
  for (const s of pickedCases) {
    assert.equal(model.arrivalState(s), "picked", `expected picked for: ${s}`);
  }

  const arrivedCases = [
    "快件已放入丰巢快递柜，请凭取件码123456取件",
    "快件已暂存菜鸟驿站",
    "已签收，签收人：菜鸟驿站",
    "快件已由驿站代收，签收人：前台代收",
    "快件已被丰巢柜签收，请及时取件",
    "妈妈驿站已代收",
    "快件已送达【xx小区菜鸟驿站】",
    "包裹已到达兔喜生活超市",
    "【中通快递】您的快件已存放至兔喜超市",
  ];
  for (const s of arrivedCases) {
    assert.equal(model.arrivalState(s), "arrived", `expected arrived for: ${s}`);
  }

  const transitCases = [
    "快件已到达 沈阳转运中心",
    "快件已完成分拣，准备发往下一站",
    "正在派送中，快递员电话 13800000000",
    "商家已发货",
  ];
  for (const s of transitCases) {
    assert.equal(model.arrivalState(s), "transit", `expected transit for: ${s}`);
  }
});

test("model.classify & resolvePickupStatus: order completion vs in-transit sorting", () => {
  assert.equal(model.classify("已完成"), "delivered");
  assert.equal(model.classify("交易完成"), "delivered");
  assert.equal(model.classify("交易成功"), "delivered");
  assert.equal(model.classify("已收货"), "delivered");
  assert.equal(model.classify("已完成分拣，发往北京"), "transit");

  // Doorstep sign-off MUST resolve to status=2 even if station/code fields remain on the parcel
  assert.equal(model.resolvePickupStatus("【菜鸟驿站】您的快件已签收", "station"), 2);
  assert.equal(model.resolvePickupStatus("已从菜鸟驿站签收", "delivering"), 2);
  // Order status delivered wins even if latest trace text is generic
  assert.equal(model.resolvePickupStatus("派送中", "delivered"), 2);
  // Station proxy sign-off stays pending pickup (status=1)
  assert.equal(model.resolvePickupStatus("快件已由菜鸟驿站代收", "delivered"), 1);
  assert.equal(model.resolvePickupStatus("快件已放入丰巢快递柜", "station"), 1);
  // In-transit parcel stays pending (1) unless previously marked picked (2)
  assert.equal(model.resolvePickupStatus("已完成分拣", "transit"), 1);
  assert.equal(model.resolvePickupStatus("运输中", "transit", 2), 2);
});

test("net.classify & closedOrderStatus: handles closed/completed Taobao order statuses", () => {
  assert.equal(model.classifyAny("已暂存菜鸟驿站", "交易成功"), "delivered");
  assert.equal(model.closedOrderStatus("交易关闭"), "cancelled");
  assert.equal(model.closedOrderStatus("退款成功"), "cancelled");
  assert.equal(typeof net.parseLogistics, "function");
});

test("store.reconcileSignedPickups: heals legacy status=1 signed parcels without un-picking station-marked ones", () => {
  resetAll();
  const a = store.addPickup({
    mailNo: "SF1001",
    station: "菜鸟驿站",
    codes: ["12-3-45"],
    status: 1,
    eta: "今天预计送达",
    etaAt: Date.now(),
    fcBox: "A-01",
    trackLatest: "【菜鸟驿站】您的快件已签收",
  } as any);
  const b = store.addPickup({
    mailNo: "YT1002",
    station: "菜鸟驿站",
    codes: ["88-1-02"],
    status: 1,
    trackLatest: "快件已由菜鸟驿站代收，请凭取件码取件",
  } as any);
  const c = store.addPickup({
    mailNo: "JD1003",
    station: "京东快递",
    codes: [],
    status: 1,
    source: "jd",
    trackLatest: "已完成",
  } as any);

  const fixed = store.reconcileSignedPickups();
  assert.equal(fixed, 2);

  const list = store.getPickups();
  const pa = list.find(x => x.uuid === a.uuid)!;
  const pb = list.find(x => x.uuid === b.uuid)!;
  const pc = list.find(x => x.uuid === c.uuid)!;

  assert.equal(pa.status, 2);
  assert.ok(typeof pa.pickedAt === "number" && pa.pickedAt > 0);
  assert.equal(pa.eta, undefined);
  assert.equal(pa.etaAt, undefined);
  assert.equal(pa.fcBox, undefined);

  assert.equal(pb.status, 1);
  assert.equal(pc.status, 2);
});

test("store.applyWidgetTrackUpdates: applies widget ops/track status=2, pickedAt, closed, and preserves pickedByUser", () => {
  resetAll();
  const p1 = store.addPickup({
    mailNo: "ZTO2001",
    station: "兔喜超市",
    codes: ["1-2-3"],
    status: 1,
    eta: "明日",
    trackLatest: "快件已暂存兔喜超市",
  } as any);

  const opsDir = `${FileManager.appGroupDocumentsDirectory}/cc/ops/track`;
  FileManager.createDirectorySync(opsDir, true);
  FileManager.writeAsStringSync(
    `${opsDir}/op1.json`,
    JSON.stringify({
      uuid: p1.uuid,
      update: {
        trackLatest: "已签收，签收人：本人",
        trackUpdatedAt: Date.now(),
        status: 2,
        pickedAt: 1700000001000,
        closed: "已完成",
      },
    }),
  );

  const applied = store.applyWidgetTrackUpdates();
  assert.equal(applied, 1);
  const updated = store.getPickups().find(x => x.uuid === p1.uuid)!;
  assert.equal(updated.status, 2);
  assert.equal(updated.pickedAt, 1700000001000);
  assert.equal((updated as any).closed, "已完成");
});

test("widgetRefresh.refreshMailNos + widgetTasks.runWidgetTasks: signed trace sets status=2, pickedAt, preserves codes, and suppresses arrival notification", async () => {
  resetAll();
  seedTbCookies();

  const pSigned = store.addPickup({
    mailNo: "JT3001",
    station: "妈妈驿站",
    code: "99-1",
    codes: ["99-1"],
    status: 1,
    source: "cainiao",
    trackLatest: "快件已到妈妈驿站",
    createdAt: Date.now() - 3600_000,
  } as any);

  setMockFetch(async (url) => {
    assert.ok(url.includes("h5api.m.taobao.com"));
    return {
      status: 200,
      text: JSON.stringify({
        ret: ["SUCCESS::调用成功"],
        data: {
          cpName: "极兔速递",
          cpCode: "JTSD",
          detailList: [
            {
              standerdDesc: "快件已签收，签收人：本人",
              desc: "快件已签收，签收人：本人",
              time: "2026-12-23 10:00:00",
            },
            {
              standerdDesc: "快件已到妈妈驿站，取件码99-1",
              desc: "快件已到妈妈驿站，取件码99-1",
              time: "2026-12-22 15:00:00",
            },
          ],
        },
      }),
    };
  });

  const updates = await widgetRefresh.refreshMailNos(
    [{ no: "JT3001", source: "cainiao", pkg: pSigned }],
    { deadline: Date.now() + 8000 },
  );

  assert.equal(updates.size, 1);
  const u = updates.get("JT3001")!;
  assert.equal(u.status, 2);
  assert.ok(typeof u.pickedAt === "number" && u.pickedAt > 0);
  assert.deepEqual(u.codes, ["99-1"]);
  assert.equal(u.arrivedAt, undefined);

  // Prepare widget snapshot & scheduling state so runWidgetTasks executes runLightRefresh
  const ccDir = `${FileManager.appGroupDocumentsDirectory}/cc`;
  FileManager.createDirectorySync(ccDir, true);
  const snap: any = {
    pickups: [{
      uuid: pSigned.uuid,
      mailNo: "JT3001",
      station: "妈妈驿站",
      code: "99-1",
      codes: ["99-1"],
      status: 1,
      source: "cainiao",
      trackLatest: "快件已到妈妈驿站",
      createdAt: pSigned.createdAt,
    }],
    settings: { trackNotify: true },
  };
  FileManager.writeAsStringSync(`${ccDir}/widget.json`, JSON.stringify(snap));
  FileManager.writeAsStringSync(`${ccDir}/widgetTasks.json`, JSON.stringify({ fullAt: Date.now(), lightAt: 0 }));
  FileManager.writeAsStringSync(
    `${ccDir}/syncErr.json`,
    JSON.stringify({ taobao: { at: Date.now() }, cainiao: { at: Date.now() } }),
  );

  await widgetTasks.runWidgetTasks(snap, {
    rebuildMin: 5,
    lightMin: 10,
    fullMin: 60,
    budgetMs: 5000,
  });

  assert.equal(snap.pickups[0].status, 2);
  assert.equal(scheduledNotifications.length, 0);
});

test("kdniao.refreshTrackedPackages: transitions status=1 to status=2 even when trackLatest was already signed by widget", async () => {
  resetAll();
  seedTbCookies();

  // Suppose widget already updated trackLatest to "已签收", while store status stayed 1
  const p = store.addPickup({
    mailNo: "YD4001",
    station: "菜鸟驿站",
    codes: ["11-2-33"],
    companyName: 7,
    trackCompany: "韵达快递",
    status: 1,
    eta: "今天送达",
    trackLatest: "【菜鸟驿站】您的快件已签收",
  } as any);

  setMockFetch(async (url) => {
    assert.ok(url.includes("h5api.m.taobao.com"));
    return {
      status: 200,
      text: JSON.stringify({
        ret: ["SUCCESS::调用成功"],
        data: {
          cpName: "韵达快递",
          cpCode: "YD",
          detailList: [
            {
              standerdDesc: "【菜鸟驿站】您的快件已签收",
              desc: "【菜鸟驿站】您的快件已签收",
              time: "2026-12-23 11:00:00",
            },
          ],
        },
      }),
    };
  });

  const changed = await kdniao.refreshTrackedPackages({ platforms: false, force: true });
  assert.equal(changed, 1);

  const after = store.getPickups().find(x => x.uuid === p.uuid)!;
  assert.equal(after.status, 2);
  assert.ok(typeof after.pickedAt === "number" && after.pickedAt > 0);
  assert.equal(after.eta, undefined);
  assert.equal(scheduledNotifications.length, 0);
});

test("cainiao.fetchMyPackages & pickupCodeMap: maps done/SIGN statuses and skips done codes", async () => {
  resetAll();
  seedTbCookies();

  setMockFetch(async () => ({
    status: 200,
    text: JSON.stringify({
      ret: ["SUCCESS::调用成功"],
      data: {
        totalPage: 1,
        packages: [
          {
            mailNo: "CN5001",
            cpName: "中通快递",
            status: "SIGN",
            statusDesc: "已签收",
            packageStation: {
              pointName: "小区菜鸟驿站",
              authCode: "01-2-03",
            },
          },
          {
            mailNo: "CN5002",
            cpName: "圆通速递",
            status: "WAIT_PICK_UP",
            statusDesc: "已到站待取",
            packageStation: {
              pointName: "小区菜鸟驿站",
              authCode: "05-1-09",
            },
          },
        ],
      },
    }),
  }));

  const pkgs = (await cainiao.fetchMyPackages())!;
  assert.equal(pkgs.length, 2);
  const donePkg = pkgs.find(x => x.mailNo === "CN5001")!;
  const waitPkg = pkgs.find(x => x.mailNo === "CN5002")!;
  assert.equal(donePkg.done, true);
  assert.equal(donePkg.atStation, false);
  assert.equal(waitPkg.done, false);
  assert.equal(waitPkg.atStation, true);

  const codeMap = (await cainiao.pickupCodeMap())!;
  assert.equal(codeMap["CN5001"], undefined);
  assert.equal(codeMap["CN5002"], "05-1-09");
});

test("jd.jdFetchPackage: terminal order status overrides stale delivery hint", async () => {
  resetAll();
  const res = await jd.jdFetchPackage({
    orderId: "JD9001",
    shop: "京东自营",
    title: "测试商品",
    statusHint: "已完成",
    delivery: "您的快件已送达【xx小区自提柜】",
    trackUrl: "",
  } as any);

  assert.equal(res.status, "delivered");
  assert.equal(model.arrivalState(res.latest), "picked");
});

test("pddExpress: export sanity check", () => {
  assert.equal(typeof pddExpress.importPddStationPackages, "function");
});

test("platformSync: refreshOnePickup + syncPlatformParcels close signed Cainiao/Fengchao/PDD parcels without false imports", async () => {
  resetAll();
  seedTbCookies();
  Keychain.set("fengchao.token", "fc_tok");
  Keychain.set("pdd.uid", "12345");
  Keychain.set("pdd.access_token", "pdd_tok");

  const pCainiao = store.addPickup({
    mailNo: "CN6001",
    orderId: "cn:CN6001",
    source: "cainiao",
    station: "菜鸟驿站",
    codes: ["10-1-1"],
    status: 1,
    trackLatest: "快件已暂存菜鸟驿站",
  } as any);

  const pFengchao = store.addPickup({
    mailNo: "FC6002",
    source: "fengchao",
    station: "丰巢快递柜",
    codes: ["88886666"],
    fcBox: { cabinetCode: "C01", location: "A-12", boxId: "B1" } as any,
    status: 1,
    trackLatest: "快件已存入丰巢柜",
  } as any);

  const pFengchaoSync = store.addPickup({
    mailNo: "FC6005",
    source: "fengchao",
    station: "丰巢快递柜",
    codes: ["11223344"],
    fcBox: { cabinetCode: "C02", location: "B-03", boxId: "B2" } as any,
    status: 1,
    trackLatest: "快件已存入丰巢柜",
  } as any);

  // Station-imported PDD parcel often has no orderSn/orderId; must fall back to trace
  const pPdd = store.addPickup({
    mailNo: "PDD6003",
    source: "pdd",
    station: "多多买菜自提点",
    codes: ["2233"],
    status: 1,
    trackLatest: "已到站，请凭取件码取件",
  } as any);

  // Another parcel already stored in Taobao-synced station list, updated by cainiao sync SIGN with station+pickupCode intact
  const pCainiaoList = store.addPickup({
    mailNo: "CN6004",
    source: "cainiao",
    station: "菜鸟驿站",
    codes: ["77-2-8"],
    status: 1,
    trackLatest: "已到站，取件码 77-2-8",
  } as any);

  setMockFetch(async (url) => {
    if (url.includes("consumer.fcbox.com")) {
      return {
        status: 200,
        text: JSON.stringify({ code: 0, data: { cabinets: [] } }),
      };
    }
    if (url.includes("h5api.m.taobao.com")) {
      const api = mtopParam(url, "api");
      if (api.includes("queryPdsPackageDataList")) {
        return {
          status: 200,
          text: JSON.stringify({
            ret: ["SUCCESS::调用成功"],
            data: {
              totalPage: 1,
              packages: [
                {
                  mailNo: "CN6004",
                  cpName: "圆通速递",
                  status: "SIGN",
                  statusDesc: "已签收",
                  packageStation: {
                    pointName: "菜鸟驿站",
                    authCode: "77-2-8",
                  },
                },
                {
                  mailNo: "CN_BRAND_NEW_SIGNED",
                  cpName: "中通快递",
                  status: "SIGN",
                  statusDesc: "已签收",
                  packageStation: {
                    pointName: "菜鸟驿站",
                    authCode: "99-9-9",
                  },
                },
              ],
            },
          }),
        };
      }
      return {
        status: 200,
        text: JSON.stringify({
          ret: ["SUCCESS::调用成功"],
          data: {
            cpName: "申通快递",
            cpCode: "STO",
            detailList: [
              {
                standerdDesc: "快件已签收，签收人：本人",
                desc: "快件已签收，签收人：本人",
                time: "2026-12-23 12:00:00",
              },
            ],
          },
        }),
      };
    }
    return { status: 404, text: "{}" };
  });

  const r1 = await platformSync.refreshOnePickup(pCainiao.uuid);
  const r2 = await platformSync.refreshOnePickup(pFengchao.uuid);
  const r3 = await platformSync.refreshOnePickup(pPdd.uuid);
  assert.equal(r1, true);
  assert.equal(r2, true);
  assert.equal(r3, true);

  // Also run cainiao & fengchao full sync:
  // - must flip CN6004 -> status=2 even though station+code still exist,
  // - must NOT import CN_BRAND_NEW_SIGNED as pending pickup,
  // - must close out-of-cabinet FC6005 via trace fallback.
  const report = await platformSync.syncPlatformParcels(undefined, { only: ["cainiao", "fengchao"], force: true, silent: true });
  assert.ok(report.ran?.includes("cainiao"));
  assert.ok(report.ran?.includes("fengchao"));

  const list = store.getPickups();
  for (const id of [pCainiao.uuid, pFengchao.uuid, pFengchaoSync.uuid, pPdd.uuid, pCainiaoList.uuid]) {
    const item = list.find(x => x.uuid === id)!;
    assert.equal(item.status, 2, `expected ${item.mailNo} status=2`);
    assert.ok(typeof item.pickedAt === "number" && item.pickedAt > 0);
  }
  const fcAfter = list.find(x => x.uuid === pFengchao.uuid)!;
  assert.equal(fcAfter.fcBox, undefined);
  const fcSyncAfter = list.find(x => x.uuid === pFengchaoSync.uuid)!;
  assert.equal(fcSyncAfter.fcBox, undefined);
  assert.equal(list.find(x => x.mailNo === "CN_BRAND_NEW_SIGNED"), undefined);
});
