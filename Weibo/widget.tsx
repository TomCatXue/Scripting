import {
  HStack,
  Image,
  Link,
  Script,
  Spacer,
  Text,
  VStack,
  Widget,
  useCallback,
  useMemo,
} from 'scripting'
import { fetchHotSearchWithFallback } from './apis/weibo'
import { useSettings } from './store/settings'

// 版本标记：桌面上能看到 "v14" 说明加载的是最新代码
const WIDGET_VERSION = 'v14'

function WidgetView({ list, stale }: { list: any[]; stale?: boolean }) {
  const [settings] = useSettings()
  const { height } = Widget.displaySize
  const paddingY = 12

  const standardItemHeight = settings.fontSize + settings.gap
  const count = Math.floor(
    (height - paddingY * 2 + settings.gap) / standardItemHeight
  )
  const itemHeight = standardItemHeight + (height - paddingY * 2 - standardItemHeight * count) / count
  const logoLines = settings.logoSize
    ? Math.ceil(settings.logoSize / (settings.fontSize + settings.gap))
    : 0
  const iconSize = useMemo(() => {
    const size = (settings.fontSize * 12) / 14
    return { width: size, height: size }
  }, [settings.fontSize])
  // 序号列固定宽度：个位数/两位数宽度不同会导致标题起始位置参差
  const rankWidth = settings.fontSize * 1.8
  const now = new Date()

  // 深链方案：点击 → 打开 Scripting 运行本脚本 → index.tsx 主 App 环境 Safari.openURL 跳微博
  // 搜索词用 item.title（不带 #）：实测微博 App 深链 searchall 对带 # 的话题词
  // 不识别（搜出来空白），而用不带 # 的完整标题（如“个人住房贷款期限不超40年”）
  // 能自动匹配到话题并正常显示。设置页走网页版能识别 #，所以保持 word；这里务必去 #。
  const getItemLink = useCallback((item: any) => {
    const word = item.title || item.word || ''
    const url = `https://m.weibo.cn/search?containerid=${encodeURIComponent('100103type=1&t=10&q=' + word)}`
    return Script.createRunURLScheme(Script.name, { action: 'open', url, word })
  }, [])

  // Logo 链接：打开热搜总榜（filter_type=realtimehot 参数会 404，已去掉）
  const hotSearchLink = useMemo(() => {
    const url = `https://m.weibo.cn/p/index?containerid=106003`
    return Script.createRunURLScheme(Script.name, { action: 'open', url })
  }, [])

  // 既没拿到网络数据也没有缓存：给个提示，避免整块空白
  if (list.length === 0) {
    return (
      <VStack
        alignment='center'
        spacing={4}
        padding={{ horizontal: 14, vertical: paddingY }}
        frame={Widget.displaySize}
        widgetBackground={settings.background}
      >
        <Text font={settings.fontSize} foregroundStyle={settings.color}>
          微博热搜暂时不可用
        </Text>
        <Text
          font={Math.max(10, Math.round(settings.fontSize * 0.75))}
          foregroundStyle={settings.timeColor}
        >
          网络异常，稍后自动重试
        </Text>
      </VStack>
    )
  }

  return (
    <VStack padding={{ horizontal: 14, vertical: paddingY }} frame={Widget.displaySize} spacing={0} widgetBackground={settings.background}>
      {list.slice(0, count - logoLines).map((item, i) => (
        <HStack alignment='top' frame={{ height: itemHeight }}>
          <Link key={item.itemid} buttonStyle='plain' url={getItemLink(item)}>
            <HStack
              key={item.itemid}
              frame={{ height: itemHeight }}
              alignment='center'
            >
              <Text
                font={settings.fontSize}
                fontWeight='bold'
                foregroundStyle={item.itemid <= 3 ? '#fe4f67' : '#f5c94c'}
                frame={{ width: rankWidth }}
              >
                {item.itemid}
              </Text>
              <Text
                font={settings.fontSize}
                foregroundStyle={settings.color}
                lineLimit={1}
                truncationMode='tail'
              >
                {item.title}
              </Text>
              <Image
                imageUrl={item.icon || item.pic}
                frame={iconSize}
                widgetAccentedRenderingMode={settings.renderingMode}
                resizable
              />
              <Spacer />
            </HStack>
          </Link>
          {i === 0 ? (
            // 时钟仅作展示 + 版本标记（v14 = 最新代码）
            <HStack spacing={2}>
              <Image
                systemName='clock.arrow.circlepath'
                font={Math.max(10, Math.round(settings.fontSize * 0.7))}
                // 缓存兜底时用橙色提示数据不是最新的
                foregroundStyle={stale ? '#ff9f0a' : settings.timeColor}
              />
              <Text
                font={Math.max(10, Math.round(settings.fontSize * 0.7))}
                foregroundStyle={settings.timeColor}
              >
                {`${now.getHours()}`.padStart(2, '0')}:
                {`${now.getMinutes()}`.padStart(2, '0')}
              </Text>
              <Text
                font={Math.max(10, Math.round(settings.fontSize * 0.75))}
                foregroundStyle={settings.timeColor}
              >
                {WIDGET_VERSION}
              </Text>
            </HStack>
          ) : null}
        </HStack>
      ))}
      <HStack alignment='bottom'>
        <VStack spacing={0} frame={{ height: itemHeight * logoLines }}>
          {list.slice(count - logoLines, count).map((item, i) => (
            <Link key={item.itemid} buttonStyle='plain' url={getItemLink(item)}>
              <HStack
                key={item.itemid}
                frame={{ height: itemHeight }}
                alignment='center'
              >
                <Text
                  font={settings.fontSize}
                  fontWeight='bold'
                  foregroundStyle={item.itemid <= 3 ? '#fe4f67' : '#f5c94c'}
                  frame={{ width: rankWidth }}
                >
                  {item.itemid}
                </Text>
                <Text
                  font={settings.fontSize}
                  foregroundStyle={settings.color}
                  lineLimit={1}
                  truncationMode='tail'
                >
                  {item.title}
                </Text>
                <Image
                  imageUrl={item.icon || item.pic}
                  frame={iconSize}
                  widgetAccentedRenderingMode={settings.renderingMode}
                  resizable
                />
                <Spacer />
              </HStack>
            </Link>
          ))}
        </VStack>
        <Link buttonStyle='plain' url={hotSearchLink}>
          <Image
            imageUrl='https://www.sinaimg.cn/blog/developer/wiki/LOGO_64x64.png'
            frame={{ width: settings.logoSize, height: settings.logoSize }}
            widgetAccentedRenderingMode='fullColor'
            resizable
          />
        </Link>
      </HStack>
    </VStack>
  )
}

; (async () => {
  // 网络请求自带 8 秒超时；超时/失败回退到上次成功的缓存，
  // 保证一定能在小组件运行时超时（约 16 秒）前 present
  const snapshot = await fetchHotSearchWithFallback()
  Widget.present(<WidgetView list={snapshot.list} stale={snapshot.fromCache} />)
})()
