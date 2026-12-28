import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { getWidgetIndex, loadSnapshot, markWidgetForceRefresh, setWidgetIndex } from "./store"

export const RefreshTripsIntent = AppIntentManager.register({
  name: "RailFlightRefresh",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    markWidgetForceRefresh()
    Widget.reloadAll()
  },
})

export const NextTripIntent = AppIntentManager.register({
  name: "RailFlightNextTrip",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    const snapshot = loadSnapshot()
    const count = Math.max(1, snapshot?.trips.length ?? 1)
    setWidgetIndex((getWidgetIndex() + 1) % count)
    Widget.reloadAll()
  },
})
