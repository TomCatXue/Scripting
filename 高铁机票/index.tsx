import { Navigation, Script } from "scripting"
import { App } from "./ui/App"

async function run() {
  const tab = Script.queryParameters?.tab ? String(Script.queryParameters.tab) : undefined
  await Navigation.present({
    element: <App initialTab={tab} />,
    modalPresentationStyle: "fullScreen",
  })
  Script.exit()
}

void run()
