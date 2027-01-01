type Dict = Record<string, any>;

let keychainStore: Dict = {};
let sharedStore: Dict = {};
let localStore: Dict = {};

export function resetGlobals(): void {
  keychainStore = {};
  sharedStore = {};
  localStore = {};
}

export function keychainRaw(): Dict {
  return keychainStore;
}

export function storageRaw(): Dict {
  return sharedStore;
}

export function installGlobals(): void {
  const g = globalThis as any;
  g.Keychain = {
    contains: (key: string) => Object.prototype.hasOwnProperty.call(keychainStore, key),
    get: (key: string) =>
      Object.prototype.hasOwnProperty.call(keychainStore, key) ? keychainStore[key] : null,
    set: (key: string, value: string) => {
      keychainStore[key] = value;
      return true;
    },
    remove: (key: string) => {
      const had = Object.prototype.hasOwnProperty.call(keychainStore, key);
      delete keychainStore[key];
      return had;
    },
  };

  g.Storage = {
    get: (key: string, options?: { shared?: boolean }) => {
      const bag = options?.shared ? sharedStore : localStore;
      return Object.prototype.hasOwnProperty.call(bag, key) ? bag[key] : null;
    },
    set: (key: string, value: any, options?: { shared?: boolean }) => {
      const bag = options?.shared ? sharedStore : localStore;
      bag[key] = value;
    },
    remove: (key: string, options?: { shared?: boolean }) => {
      const bag = options?.shared ? sharedStore : localStore;
      delete bag[key];
    },
  };
}
