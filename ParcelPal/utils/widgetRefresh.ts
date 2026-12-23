/**
 * 小组件轻量刷新（v24）：
 * - 淘宝 / 拼多多 / 京东 / 唯品会 走各自平台接口；
 *   实测组件扩展里 WebView 可用（ctor/load/title/8 秒后仍可求值），
 *   而这些接口只 loadURL 不开模态，所以组件里能跑。
 * - 其余（得物 / 丰巢 / 手动添加）走「菜鸟免登录查单 → 快递鸟兑底」，
 *   得物的订单页 hook 需要页面停留，留给 App。
 * - 分批并发：每批 15 个，批间隔 300ms，最多 3 批（45 单），总预算默认 8 秒
 */
import { extractPickupCode, pickupCodeInText } from "./pickupCode"
import { mergeCodes } from "./codes"
import { arrivedAtOf } from "./arrive"
import { arrivalState, resolvePickupStatus } from "./model"
import { queryTracking } from "../kdniao"
import { trackMailNo as cnTrackMailNo } from "./cainiao"
import { vipFetchOrders } from "./vip"
import { platformLastSyncedAt } from "./platformSync"
import { fetchPackage as taobaoFetchPackage } from "./net"
import { jdFetchPackage } from "./jd"
import { pddFetchPackageFast } from "./pdd"

/** 快递鸟线路：单号查轨迹，返回变化字段 */
async function refreshViaKdniao(no: string, shipperCode?: string, pkg?: any): Promise<Partial<any> | null> {
  try {
    const r = await queryTracking(no, { shipperCode })
    return partialOfTrack(String(r.latest || ""), r.nodes || [], pkg, r.status)
  } catch {
    return null
  }
}

/** 把一份轨迹结果拼成卡片可合并的字段 */
function partialOfTrack(latest: string, nodes: any[], pkg?: any, pkgStatus?: string): Partial<any> {
  const latestStr = String(latest || "").replace(/\s+/g, " ").trim()
  const curStatus: 1 | 2 = (pkg?.status ?? 1) >= 2 ? 2 : 1
  const nextStatus = resolvePickupStatus(latestStr, pkgStatus, curStatus)
  const arrival = arrivalState(latestStr)
  const u: any = {
    trackLatest: latestStr,
    trackUpdatedAt: Date.now(),
    status: nextStatus,
  }
  if (nodes && nodes.length > 0) u.trackNodes = nodes.slice(0, 60)
  const newCode = extractPickupCode((nodes || []).map((n: any) => ({ text: String(n?.text ?? n) })))
    || pickupCodeInText(latestStr)
  if (nextStatus === 2) {
    if (curStatus !== 2 && !pkg?.pickedAt) u.pickedAt = arrivedAtOf(nodes) ?? Date.now()
  } else if (arrival === "arrived" && !pkg?.arrivedAt) {
    u.arrivedAt = arrivedAtOf(nodes) ?? Date.now()
  }
  if (newCode) {
    const baseCodes = Array.isArray(pkg?.codes) ? pkg.codes : (pkg?.code ? [pkg.code] : [])
    const merged = mergeCodes(baseCodes, newCode)
    if (merged.length > 0) {
      u.codes = merged
      u.code = pkg?.code || merged[0]
    }
  }
  return u
}

/** 把平台拉取的 Pkg 转成小组件增量更新字段 */
function partialOfPkg(fresh: any, pkg: any): Partial<any> | null {
  if (!fresh) return null
  const latestStr = String(fresh.latest || "").replace(/\s+/g, " ").trim()
  const curStatus: 1 | 2 = (pkg?.status ?? 1) >= 2 ? 2 : 1
  if (fresh.status === "cancelled") {
    const t = latestStr.replace(/\s+/g, "")
    const closed = /丢失|遗失/.test(t) ? "已丢失" : /退货/.test(t) ? "已退货" : /退款/.test(t) ? "已退款" : /取消/.test(t) ? "已取消" : "已关闭"
    return {
      trackLatest: latestStr || pkg?.trackLatest,
      trackUpdatedAt: Date.now(),
      status: 2,
      closed,
      ...(Array.isArray(fresh.tracks) && fresh.tracks.length > 0 ? { trackNodes: fresh.tracks.slice(0, 60) } : {}),
    }
  }
  const nextStatus = resolvePickupStatus(latestStr, fresh.status, curStatus)
  const arrival = arrivalState(latestStr)
  const u: any = {
    trackLatest: latestStr,
    trackUpdatedAt: Date.now(),
    status: nextStatus,
    mailNo: fresh.mailNo || pkg?.mailNo,
    itemTitle: fresh.itemTitle || pkg?.itemTitle,
  }
  if (Array.isArray(fresh.tracks) && fresh.tracks.length > 0) u.trackNodes = fresh.tracks.slice(0, 60)
  if (nextStatus === 2) {
    if (curStatus !== 2 && !pkg?.pickedAt) u.pickedAt = arrivedAtOf(u.trackNodes) ?? Date.now()
  } else if (arrival === "arrived" && !pkg?.arrivedAt) {
    u.arrivedAt = arrivedAtOf(u.trackNodes) ?? Date.now()
  }
  return u
}

/** 菜鸟免登录查轨迹（与主脚本一致）；菜鸟没节点、或时间不够了才走快递鸟 */
async function refreshViaFreeTrack(no: string, shipperCode?: string, timeUp?: () => boolean, pkg?: any): Promise<Partial<any> | null> {
  if (!timeUp || !timeUp()) {
    try {
      const cn = await cnTrackMailNo(no)
      const nodes = cn?.nodes ?? []
      if (nodes.length > 0) return partialOfTrack(String(nodes[0]?.text ?? ""), nodes, pkg)
    } catch { }
  }
  return refreshViaKdniao(no, shipperCode, pkg)
}

async function refreshViaPlatform(src: string, orderId: string, pkg: any, vipOrders?: any[] | null, deadline = Number.POSITIVE_INFINITY): Promise<Partial<any> | null> {
  try {
    // 唯品会：一次订单列表就能对所有单，命中就拿到平台自己的状态文案
    if (src === "vip") {
      const sn = orderId.replace(/^vip:/, "")
      const mailNo = String(pkg.mailNo || "")
      const hit = (vipOrders || []).find((o: any) =>
        (sn && String(o?.orderSn || "") === sn) || (mailNo && String(o?.mailNo || "") === mailNo))
      const hint = String(hit?.statusHint || "").trim()
      if (!hint) return null
      const curStatus: 1 | 2 = (pkg?.status ?? 1) >= 2 ? 2 : 1
      const nextStatus = resolvePickupStatus(hint, undefined, curStatus)
      return {
        trackLatest: hint,
        trackUpdatedAt: Date.now(),
        status: nextStatus,
        ...(nextStatus === 2 && curStatus !== 2 && !pkg?.pickedAt ? { pickedAt: Date.now() } : {}),
      }
    }
    if (src === "jd") {
      // 京东没有免页接口，但运单号能走菜鸟（纯 HTTP）；菜鸟有节点就先不 RIP 开跟踪页，
      // 拿不到（新单/菜鸟没收录）才回落平台跟踪页。
      const no = String(pkg.mailNo || "")
      if (no) {
        const quick = await refreshViaFreeTrack(no, undefined, () => deadline - Date.now() > 3000, pkg)
        if (quick && quick.trackLatest) return quick
      }
      const fresh = await jdFetchPackage({
        orderId: orderId.replace(/^jd:/, ""),
        itemTitle: pkg.itemTitle || "",
        shopName: pkg.shopName || "",
        statusHint: pkg.trackLatest || pkg.latest || "",
      }, { forceTrack: true })
      return partialOfPkg(fresh, pkg)
    }
    if (src === "pdd") {
      // 拼多多有直连（mtop，按 order_sn），直连拿不到节点才开物流页；
      // 之前这里用的是必定开页的 pddFetchPackage，每单一个 WebView。
      const fresh = await pddFetchPackageFast({
        orderSn: orderId.replace(/^pdd:/, ""),
        itemTitle: pkg.itemTitle,
        shopName: pkg.shopName,
        statusHint: pkg.trackLatest || pkg.latest,
        trackingNumber: String(pkg.mailNo || "") || undefined,
      })
      return partialOfPkg(fresh, pkg)
    }
    const fresh = await taobaoFetchPackage(orderId, pkg)
    return partialOfPkg(fresh, pkg)
  } catch {
    return null
  }
}

export async function refreshMailNos(
  items: Array<{ no?: string; orderId?: string; source?: string; shipperCode?: string; pkg?: any }>,
  opts?: { deadline?: number; onBatch?: (got: Map<string, Partial<any>>) => void },
): Promise<Map<string, Partial<any>>> {
  const out = new Map<string, Partial<any>>()
  const deadline = opts?.deadline ?? Date.now() + 8000
  const timeUp = () => Date.now() > deadline
  const BATCH = 15
  // 开网页的源（京东/拼多多）要单独限并发：组件扩展里同时开十几个 WebView
  // 很容易被系统回收，而且单个就要 4～15 秒，一拥而上会吃光预算再被一起掐掉。
  const SLOW_SRC = new Set(["jd", "pdd"])
  const SLOW_LIMIT = 3
  // 唯品会的订单列表一次拿回全部：有唯品会单时先取一份，循环里直接命中，不按单重复请求
  let vipOrders: any[] | null = null
  if (items.some(it => String(it.source || "") === "vip")) {
    try { vipOrders = await vipFetchOrders() } catch { vipOrders = [] }
  }

  const one = async (it: any): Promise<void> => {
    let u: Partial<any> | null = null
    const src = String(it.source || "")
    // 刚全量同步过的平台不再逐条刷：那次列表已经把所有单都刷过了，再查一遍是纯重复。
    // 所有平台统一 10 分钟（唯品会订单列表一次覆盖全部，也一样适用）
    const graceMs = 10 * 60_000
    if ((src === "taobao" || src === "jd" || src === "pdd" || src === "vip")
      && Date.now() - platformLastSyncedAt(src) < graceMs) {
      return
    }
    // 慢源到点就不再开新页（已开的让它们自己返回）；剩余不到 6 秒就干脆不排，
    // 否则一个京东页就能拖过外层 20 秒，本轮已拿到的结果也会跟着丢掉
    if (SLOW_SRC.has(src) && deadline - Date.now() < 6000) return
    if (src === "taobao" || src === "jd" || src === "pdd" || src === "vip") {
      u = await refreshViaPlatform(src, String(it.orderId || ""), it.pkg || {}, vipOrders, deadline)
      // 唯品会只给订单状态，不给完整轨迹：轨迹还是先菜鸟、再快递鸟
      if (src === "vip" && it.no) {
        const tr = await refreshViaFreeTrack(it.no, it.shipperCode, timeUp, it.pkg)
        if (tr) u = { ...(u || {}), ...tr, status: u?.status === 2 || tr.status === 2 ? 2 : (tr.status ?? u?.status) }
      }
    } else if (it.no) {
      // 手动添加 / 得物 / 丰巢 / 其他：与主脚本同一条链路（菜鸟免登录 → 快递鸟兑底）
      u = await refreshViaFreeTrack(it.no, it.shipperCode, timeUp, it.pkg)
    }
    if (u) out.set(String(it.no || it.orderId || ""), u)
  }

  /** 按并发上限跑一批；慢源用 3，其余直接全上 */
  const runLimited = async (list: any[], limit: number): Promise<void> => {
    for (let k = 0; k < list.length; k += limit) {
      if (timeUp()) return
      await Promise.all(list.slice(k, k + limit).map(one))
    }
  }

  for (let i = 0; i < items.length && i < 45; i += BATCH) {
    if (timeUp()) break
    const batch = items.slice(i, i + BATCH)
    const fast = batch.filter(it => !SLOW_SRC.has(String(it.source || "")))
    const slow = batch.filter(it => SLOW_SRC.has(String(it.source || "")))
    await Promise.all([runLimited(fast, fast.length || 1), runLimited(slow, SLOW_LIMIT)])
    // 每批跑完先把结果交出去：调用方据此立即落盘，外层 20 秒兑底收走进程也不丢已拿到的
    if (out.size > 0) { try { opts?.onBatch?.(out) } catch { } }
    if (i + BATCH < items.length && !timeUp()) {
      await new Promise<void>(res => setTimeout(() => res(), 300))
    }
  }
  return out
}
