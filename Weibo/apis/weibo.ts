import { fetch } from 'scripting'

export namespace Weibo {
  export interface HotSearchItem {
    /** 排名（从 1 开始） */
    itemid: number
    /** 热搜标题 */
    title: string
    /** 搜索词（通常包含 # 话题符） */
    word: string
    /** 热度值 */
    number: number
    /** 类型：topic 等 */
    type: string
    /** 角标图片（如 热/新/沸），可能为空字符串 */
    icon: string
    /** 通用热点图标（所有条目相同） */
    pic: string
    /** 旧版角标 id，现已废弃（为空字符串） */
    pic_id: string
    /** 跳转 scheme，如 weibointernational://search?keyword=... */
    scheme: string
    /** 分类标签，如 综艺/剧集，可能为空 */
    subject_label: string
  }
}

const HOT_SEARCH_URL = 'https://weibointl.api.weibo.cn/portal.php?ct=feed&a=search_hot'
const HOT_SEARCH_CACHE_KEY = 'hotsearch_cache'

/**
 * 请求超时（秒）。
 * 小组件运行时大约 16 秒拿不到视图就会判超时（The widget script timed out waiting for a view），
 * 所以请求必须自带超时，给渲染留出余量。
 */
export const HOT_SEARCH_TIMEOUT_SECONDS = 8

export interface HotSearchCache {
  list: Weibo.HotSearchItem[]
  /** 数据写入时间（毫秒） */
  updatedAt: number
}

export interface HotSearchSnapshot {
  list: Weibo.HotSearchItem[]
  /** true 表示这次没拿到网络数据，展示的是上次成功的缓存 */
  fromCache: boolean
  /** 数据时间（毫秒），无数据时为 0 */
  updatedAt: number
}

/** 读取上次成功的热搜缓存（没有则返回 null） */
export function readHotSearchCache(): HotSearchCache | null {
  try {
    const cache = Storage.get<HotSearchCache>(HOT_SEARCH_CACHE_KEY)
    if (cache && Array.isArray(cache.list) && cache.list.length > 0) {
      return cache
    }
  } catch (error) {
    console.error('readHotSearchCache failed:', error)
  }
  return null
}

/** 给任意 Promise 加一个硬截止时间，避免 fetch 或 json() 卡死 */
function withTimeout<T>(promise: Promise<T>, ms: number, tag: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${tag} timeout after ${ms}ms`)), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

/**
 * 获取微博热搜列表（带超时）。
 * 注意：旧接口 ct=feed&a=search_topic 现已返回空 data，
 * 实时数据已迁移至 a=search_hot。
 */
export async function fetchHotSearch(
  timeoutSeconds: number = HOT_SEARCH_TIMEOUT_SECONDS
): Promise<Weibo.HotSearchItem[]> {
  try {
    const json: any = await withTimeout(
      fetch(HOT_SEARCH_URL, {
        timeout: timeoutSeconds,
        debugLabel: 'weibo-hotsearch',
      }).then((resp) => {
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`)
        }
        return resp.json()
      }),
      timeoutSeconds * 1000,
      'fetchHotSearch'
    )
    const data = json?.data
    if (Array.isArray(data)) {
      return data as Weibo.HotSearchItem[]
    }
    return []
  } catch (error) {
    console.error('fetchHotSearch failed:', error)
    return []
  }
}

/**
 * 小组件专用：网络优先，超时/失败时回退到上次成功的缓存。
 * 无论成功失败都会 resolve，保证调用方一定能走到 Widget.present。
 */
export async function fetchHotSearchWithFallback(
  timeoutSeconds: number = HOT_SEARCH_TIMEOUT_SECONDS
): Promise<HotSearchSnapshot> {
  const list = await fetchHotSearch(timeoutSeconds)
  if (list.length > 0) {
    const updatedAt = Date.now()
    try {
      Storage.set(HOT_SEARCH_CACHE_KEY, { list, updatedAt } as HotSearchCache)
    } catch (error) {
      console.error('writeHotSearchCache failed:', error)
    }
    return { list, fromCache: false, updatedAt }
  }
  const cache = readHotSearchCache()
  return {
    list: cache?.list ?? [],
    fromCache: !!cache,
    updatedAt: cache?.updatedAt ?? 0,
  }
}
