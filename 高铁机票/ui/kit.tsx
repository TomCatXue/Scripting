import {
  Button,
  Capsule,
  HStack,
  Image,
  NavigationLink,
  Picker,
  Rectangle,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  Toggle,
  VStack,
  ZStack,
  gradient,
} from "scripting"
import type { Color } from "scripting"
import { ACCENT, C, FONT, GAP, PAD, RADIUS, SIDE } from "../theme"

export function Backdrop(props: { hue?: string }) {
  return (
    <ZStack ignoresSafeArea allowsHitTesting={false}>
      <Rectangle fill={C.bg} />
      <VStack spacing={0}>
        <Rectangle
          fill={gradient("linear", {
            colors: [(props.hue ?? "#0A84FF") as Color, "rgba(0,0,0,0)"],
            startPoint: "top",
            endPoint: "bottom",
          })}
          opacity={0.16}
          frame={{ height: 320 }}
        />
        <Spacer minLength={0} />
      </VStack>
    </ZStack>
  )
}

export const Fit = (props: { children?: any }) => (
  <VStack frame={{ maxWidth: "infinity" }}>
    <VStack frame={{ maxWidth: 440 }}>{props.children}</VStack>
  </VStack>
)

export function Page(props: {
  title: string
  hue?: string
  onClose?: () => void
  trailing?: any
  refreshable?: () => Promise<void>
  children?: any
}) {
  const toolbar = props.onClose
    ? {
        topBarLeading: <Button title="关闭" systemImage="xmark" action={props.onClose} />,
        topBarTrailing: props.trailing,
      }
    : props.trailing
      ? { topBarTrailing: props.trailing }
      : undefined
  return (
    <ZStack navigationTitle={props.title} navigationBarTitleDisplayMode="inline" toolbar={toolbar}>
      <Backdrop hue={props.hue} />
      <ScrollView scrollIndicator="hidden" refreshable={props.refreshable}>
        <Fit>
          <VStack alignment="leading" spacing={GAP} padding={{ horizontal: SIDE, top: 10, bottom: 32 }}>
            {props.children}
          </VStack>
        </Fit>
      </ScrollView>
    </ZStack>
  )
}

export function Card(props: { children?: any; inner?: number; background?: any; onTap?: () => void }) {
  return (
    <VStack
      alignment="leading"
      spacing={0}
      padding={props.inner ?? PAD}
      frame={{ maxWidth: "infinity", alignment: "topLeading" }}
      background={props.background ?? <RoundedRectangle cornerRadius={RADIUS} style="continuous" fill={C.card} />}
      contentShape="rect"
      onTapGesture={props.onTap}
    >
      {props.children}
    </VStack>
  )
}

export function Title(props: { text: string; more?: string }) {
  return (
    <HStack padding={{ horizontal: 4, top: 8 }}>
      <Text font={FONT.big} fontWeight="bold">{props.text}</Text>
      <Spacer />
      {props.more ? <Text font={FONT.label} foregroundStyle={C.secondary}>{props.more}</Text> : null}
    </HStack>
  )
}

export function Note(props: { text: string; color?: Color }) {
  return (
    <Text
      font={FONT.note}
      foregroundStyle={props.color ?? C.secondary}
      padding={{ horizontal: 4 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      fixedSize={{ horizontal: false, vertical: true }}
    >
      {props.text}
    </Text>
  )
}

export function Tag(props: { text: string; color?: Color; filled?: boolean }) {
  const color = props.color ?? ACCENT
  return (
    <Text
      font={FONT.label}
      fontWeight="semibold"
      foregroundStyle={props.filled ? "white" : color}
      padding={{ horizontal: 10, vertical: 5 }}
      background={<Capsule fill={props.filled ? color : "tertiarySystemFill"} />}
      lineLimit={1}
    >
      {props.text}
    </Text>
  )
}

export function IconTile(props: { name: string; color?: Color; size?: number; background?: Color }) {
  const size = props.size ?? 38
  return (
    <VStack
      frame={{ width: size, height: size }}
      background={<RoundedRectangle cornerRadius={Math.round(size * 0.3)} style="continuous" fill={props.background ?? "tertiarySystemFill"} />}
    >
      <Image systemName={props.name} font={Math.round(size * 0.48)} fontWeight="semibold" foregroundStyle={props.color ?? ACCENT} />
    </VStack>
  )
}

type RowLabel = {
  icon?: string
  iconColor?: Color
  title: string
  sub?: string
  value?: string
}

function RowContent(props: RowLabel & { chevron?: boolean; trailing?: any }) {
  return (
    <HStack spacing={12} padding={{ horizontal: 14, vertical: 11 }} frame={{ maxWidth: "infinity", minHeight: 54 }} contentShape="rect">
      {props.icon ? <IconTile name={props.icon} color={props.iconColor} size={36} /> : null}
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={FONT.text} fontWeight="medium" lineLimit={1}>{props.title}</Text>
        {props.sub ? <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={2} multilineTextAlignment="leading">{props.sub}</Text> : null}
      </VStack>
      <Spacer minLength={4} />
      {props.value ? <Text font={FONT.text} foregroundStyle={C.secondary} lineLimit={1}>{props.value}</Text> : null}
      {props.trailing}
      {props.chevron ? <Image systemName="chevron.right" font={12} fontWeight="semibold" foregroundStyle={C.tertiary} /> : null}
    </HStack>
  )
}

export function InfoRow(props: RowLabel) {
  return <RowContent {...props} />
}

export function ActionRow(props: RowLabel & { action: () => void; disabled?: boolean; trailing?: any }) {
  return (
    <Button action={props.action} buttonStyle="plain" disabled={props.disabled}>
      <RowContent {...props} trailing={props.trailing} />
    </Button>
  )
}

export function NavRow(props: RowLabel & { destination: any }) {
  return (
    <NavigationLink destination={props.destination} buttonStyle="plain">
      <RowContent {...props} chevron />
    </NavigationLink>
  )
}

export function ToggleRow(props: Omit<RowLabel, "value"> & { value: boolean; onChanged: (value: boolean) => void }) {
  return (
    <HStack spacing={12} padding={{ horizontal: 14, vertical: 9 }} frame={{ maxWidth: "infinity", minHeight: 54 }}>
      {props.icon ? <IconTile name={props.icon} color={props.iconColor} size={36} /> : null}
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={FONT.text} fontWeight="medium">{props.title}</Text>
        {props.sub ? <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={2}>{props.sub}</Text> : null}
      </VStack>
      <Toggle title={props.title} labelsHidden value={props.value} onChanged={props.onChanged} />
    </HStack>
  )
}

export function PickerRow<T extends string | number>(props: Omit<RowLabel, "value"> & { value: T; options: Array<[T, string]>; onChanged: (value: T) => void }) {
  return (
    <HStack spacing={12} padding={{ horizontal: 14, vertical: 9 }} frame={{ maxWidth: "infinity", minHeight: 54 }}>
      {props.icon ? <IconTile name={props.icon} color={props.iconColor} size={36} /> : null}
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font={FONT.text} fontWeight="medium">{props.title}</Text>
        {props.sub ? <Text font={FONT.note} foregroundStyle={C.secondary} lineLimit={2}>{props.sub}</Text> : null}
      </VStack>
      <Picker title={props.title} labelsHidden pickerStyle="menu" value={props.value as any} onChanged={(value: any) => props.onChanged(value as T)} tint={C.secondary}>
        {props.options.map(([value, text]) => <Text key={String(value)} tag={value}>{text}</Text>)}
      </Picker>
    </HStack>
  )
}

export function Rows(props: { children?: any }) {
  const list = (Array.isArray(props.children) ? props.children : [props.children]).flat().filter(Boolean)
  return (
    <Card inner={0}>
      {list.flatMap((row: any, index: number) => index ? [
        <Rectangle key={`rule-${index}`} fill={C.separator} frame={{ height: 0.5 }} padding={{ leading: 62 }} />,
        row,
      ] : [row])}
    </Card>
  )
}

export function WideButton(props: { title: string; action: () => void; disabled?: boolean; icon?: string }) {
  return (
    <Button buttonStyle="borderedProminent" controlSize="large" tint={ACCENT} action={props.action} disabled={props.disabled}>
      <HStack spacing={7} frame={{ maxWidth: "infinity" }}>
        {props.icon ? <Image systemName={props.icon} font={16} fontWeight="semibold" /> : null}
        <Text font={FONT.title} fontWeight="semibold">{props.title}</Text>
      </HStack>
    </Button>
  )
}

export function SoftButton(props: { icon: string; title: string; action: () => void; disabled?: boolean; tint?: Color }) {
  return (
    <Button buttonStyle="plain" action={props.action} disabled={props.disabled} accessibilityLabel={props.title}>
      <HStack spacing={5} foregroundStyle={props.tint ?? ACCENT} frame={{ minHeight: 40 }} padding={{ horizontal: 10 }} contentShape="capsule" background={<Capsule fill="tertiarySystemFill" />}>
        <Image systemName={props.icon} font={14} fontWeight="semibold" />
        <Text font={FONT.label} fontWeight="semibold" lineLimit={1}>{props.title}</Text>
      </HStack>
    </Button>
  )
}

export function EmptyState(props: { icon: string; title: string; text: string; children?: any }) {
  return (
    <Card inner={24}>
      <VStack spacing={10} frame={{ maxWidth: "infinity" }}>
        <Image systemName={props.icon} font={44} foregroundStyle={C.tertiary} padding={{ top: 6 }} />
        <Text font={FONT.big} fontWeight="bold">{props.title}</Text>
        <Text font={FONT.text} foregroundStyle={C.secondary} multilineTextAlignment="center" fixedSize={{ horizontal: false, vertical: true }}>{props.text}</Text>
        {props.children}
      </VStack>
    </Card>
  )
}

export function Divider() {
  return <Rectangle fill={C.separator} frame={{ height: 0.5 }} />
}
