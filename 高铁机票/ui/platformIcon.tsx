import { Image, VStack } from "scripting"
import { Script } from "scripting"
import { PLATFORMS, platformById, sourceToPlatformId, type PlatformId } from "../platforms"
import { C } from "../theme"

const cache = new Map<string, UIImage | null>()

function copyToAppGroup(id: PlatformId, file: string): void {
  try {
    const root = `${FileManager.appGroupDocumentsDirectory}/trippal/platform`
    if (!FileManager.existsSync(root)) FileManager.createDirectorySync(root, true)
    const dst = `${root}/${id}.jpg`
    const src = `${Script.directory}/assets/platforms/${file}`
    if (!FileManager.existsSync(dst) && FileManager.existsSync(src)) FileManager.copyFileSync(src, dst)
  } catch { }
}

export function syncPlatformIcons(): void {
  for (const platform of PLATFORMS) {
    if (platform.icon !== "wallet") copyToAppGroup(platform.id, platform.icon)
  }
}

function imageFor(id: PlatformId): UIImage | null {
  const def = platformById(id)
  if (def.icon === "wallet") return null
  if (cache.has(id)) return cache.get(id) ?? null
  let image: UIImage | null = null
  try {
    const shared = `${FileManager.appGroupDocumentsDirectory}/trippal/platform/${id}.jpg`
    if (FileManager.existsSync(shared)) image = UIImage.fromFile(shared)
  } catch { }
  if (!image) {
    try { image = UIImage.fromFile(`${Script.directory}/assets/platforms/${def.icon}`) } catch { image = null }
  }
  cache.set(id, image)
  return image
}

export function PlatformIcon(props: { key?: any; id?: PlatformId | string | null; size?: number }) {
  const id = props.id && (PLATFORMS.some(item => item.id === props.id) ? props.id as PlatformId : sourceToPlatformId(props.id))
  const size = props.size ?? 40
  const radius = Math.round(size * 0.28)
  if (id) {
    const image = imageFor(id)
    if (image) {
      return (
        <VStack frame={{ width: size, height: size }} clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}>
          <Image image={image} resizable antialiased interpolation="high" frame={{ width: size, height: size }} />
        </VStack>
      )
    }
    if (id === "wallet") {
      return (
        <VStack frame={{ width: size, height: size }} background={{ style: "#111111", shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}>
          <Image systemName="wallet.pass.fill" font={Math.round(size * 0.48)} fontWeight="semibold" foregroundStyle="white" />
        </VStack>
      )
    }
    const def = platformById(id)
    return (
      <VStack frame={{ width: size, height: size }} background={{ style: def.color, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}>
        <Image systemName={def.mode === "direct" ? "tram.fill" : "airplane"} font={Math.round(size * 0.46)} fontWeight="semibold" foregroundStyle="white" />
      </VStack>
    )
  }
  return (
    <VStack frame={{ width: size, height: size }} background={{ style: C.fill, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}>
      <Image systemName="calendar" font={Math.round(size * 0.48)} fontWeight="semibold" foregroundStyle={C.secondary} />
    </VStack>
  )
}
