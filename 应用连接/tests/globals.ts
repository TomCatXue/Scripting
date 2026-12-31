import {
  resetScriptingMock,
  setRequestAccessHandler,
} from "./scripting.mock.ts"

const kvStorage = new Map<string, unknown>()

export function installGlobals(): void {
  const globalScope = globalThis as any
  globalScope.Storage = {
    get<T = any>(key: string): T | null {
      return kvStorage.has(key) ? (kvStorage.get(key) as T) : null
    },
    set(key: string, value: unknown): void {
      if (value === undefined) kvStorage.delete(key)
      else kvStorage.set(key, value)
    },
    remove(key: string): void {
      kvStorage.delete(key)
    },
  }
}

export function resetTestState(): void {
  kvStorage.clear()
  resetScriptingMock()
}

export { setRequestAccessHandler }
