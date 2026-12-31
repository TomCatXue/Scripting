import { Navigation, NavigationStack, Script } from "scripting"
import { ConnectorPage } from "./ui"

async function run() {
  await Navigation.present(
    <NavigationStack>
      <ConnectorPage />
    </NavigationStack>
  )
  Script.exit()
}

run()
