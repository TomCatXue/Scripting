import { NavigationStack } from "scripting"
import { SettingsPage } from "./settings"

export default function Preview() {
  return (
    <NavigationStack>
      <SettingsPage />
    </NavigationStack>
  )
}
