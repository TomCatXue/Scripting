import { VStack } from "scripting"
import { BundleView } from "./ui"
import type { Bundle } from "./shared"
import { defaultSettings } from "./shared"

const mock: Bundle = {
  phone: "447700900123",
  bundleName: "中英通套餐",
  expireDate: "2026-11-27",
  expireRaw: "2026-11-27 00:00:00",
  daysLeft: 21,
  dataRemainMB: 16140,
  dataTotalMB: 22528,
  voiceRemain: 500,
  smsText: "无限",
  euRemainMB: 5120,
  euTotalMB: 5120,
  balance: "0.00",
  price: "9.9",
  validity: "30",
  autoRenew: true,
  updatedAt: Date.now(),
}

const settings = { ...defaultSettings, accentColor: "#FF9F0A" as const, maskPhone: true }

export default function Preview() {
  return (
    <VStack spacing={14} padding={14} background="#101010">
      <VStack frame={{ width: 158, height: 158 }} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        <BundleView data={mock} settings={settings} family="systemSmall" styleOverride="dashboard" />
      </VStack>
      <VStack frame={{ width: 338, height: 158 }} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        <BundleView data={mock} settings={settings} family="systemMedium" styleOverride="dashboard" />
      </VStack>
      <VStack frame={{ width: 338, height: 158 }} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        <BundleView data={mock} settings={settings} family="systemMedium" styleOverride="rings" />
      </VStack>
      <VStack frame={{ width: 338, height: 158 }} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        <BundleView data={mock} settings={settings} family="systemMedium" styleOverride="minimal" />
      </VStack>
      <VStack frame={{ width: 338, height: 354 }} clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}>
        <BundleView data={mock} settings={settings} family="systemLarge" styleOverride="dashboard" />
      </VStack>
    </VStack>
  )
}
