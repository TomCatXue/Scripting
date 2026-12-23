export const scheduledNotifications: any[] = [];
export const widgetReloads = { count: 0 };

export function resetScriptingMock(): void {
  scheduledNotifications.length = 0;
  widgetReloads.count = 0;
}

export const Notification = {
  async schedule(opts: any) {
    scheduledNotifications.push(opts);
  },
  async getAllDelivereds() {
    return [];
  },
  async getAllPendings() {
    return [];
  },
  async getAllPendingsOfCurrentScript() {
    return [];
  },
  async removeDelivereds(_ids: string[]) {},
  async removePendings(_ids: string[]) {},
};

export const Widget = {
  reloadAll() {
    widgetReloads.count += 1;
  },
  reloadTimeline() {},
  preview() {},
};

export const Script = {
  directory: "/mock/ParcelPal",
  env: "app",
  exit() {},
  createRunIntent(_args?: any) {
    return {};
  },
  onResume(_cb: () => void) {},
};

export const Device = {
  systemVersion: "18.0",
  isPhone: true,
};

export const LiveActivity = {
  async from() {
    return null;
  },
  async start() {
    return null;
  },
};

export async function courierIconData() {
  return undefined;
}
export async function warningIconData() {
  return undefined;
}
export async function warmCourierIcons() {}
export const PickupLiveActivity = () => null;

