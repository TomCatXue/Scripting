import { Navigation, Script } from "scripting"
import { App } from "./ui/App"
import { syncPlatformIcons } from "./ui/platformIcon"

async function run() {
  syncPlatformIcons()
  const tab = Script.queryParameters?.tab ? String(Script.queryParameters.tab) : undefined
  await Navigation.present({
    element: <App initialTab={tab} />,
    modalPresentationStyle: "fullScreen",
  })
  Script.exit()
}

void run()
