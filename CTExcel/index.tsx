import { Navigation, NavigationStack, Script } from "scripting"
import { SettingsPage } from "./settings"

async function run() {
  await Navigation.present(
    <NavigationStack>
      <SettingsPage />
    </NavigationStack>
  )
  Script.exit()
}

run()
