type AccessHandler = (apis: string[]) => unknown | Promise<unknown>

let accessHandler: AccessHandler = async apis => apis

export const Script = {
  requestAccess(apis: string[]) {
    return Promise.resolve(accessHandler(apis))
  },
}

export function setRequestAccessHandler(handler: AccessHandler): void {
  accessHandler = handler
}

export function resetScriptingMock(): void {
  accessHandler = async apis => apis
}
