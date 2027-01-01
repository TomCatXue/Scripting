// @ts-nocheck
/// <reference path="./global.d.ts" />
import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { refreshLoonSnapshot, withTimeout } from "./loon_data"

const REFRESH_TIMEOUT_MS = 10000

export const RefreshLoonPanelIntent = AppIntentManager.register({
  name: "RefreshLoonPanelWidget",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    try {
      const data = await withTimeout(refreshLoonSnapshot(), REFRESH_TIMEOUT_MS)
      return Boolean(data && !data.errorText)
    } catch (error) {
      console.log("[LoonPanel] refresh failed:", String(error))
      return false
    } finally {
      Widget.reloadAll()
    }
  },
})
