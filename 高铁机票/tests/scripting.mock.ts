export const Script: any = {
  get env() {
    return (globalThis as any).Script?.env ?? "index"
  },
  hasFullAccess() {
    const check = (globalThis as any).Script?.hasFullAccess
    return typeof check === "function" ? check() : false
  },
}
