import crypto from "node:crypto";
import { createRequire } from "node:module";
import { Notification, Script, Widget, resetScriptingMock } from "./scripting.mock.ts";

export type FetchHandler = (url: string, init?: any) => Promise<{
  status?: number;
  headers?: Record<string, string>;
  body?: any;
  text?: string;
}> | {
  status?: number;
  headers?: Record<string, string>;
  body?: any;
  text?: string;
};

const kvStorage = new Map<string, any>();
const keychainStore = new Map<string, string>();
const fsFiles = new Map<string, string | Buffer>();
const fsDirs = new Set<string>(["/mock", "/mock/appgroup", "/mock/ParcelPal"]);

let fetchHandler: FetchHandler = async (url) => ({
  status: 404,
  text: JSON.stringify({ error: `unmocked fetch: ${url}` }),
});

export function setMockFetch(handler: FetchHandler): void {
  fetchHandler = handler;
}

export function resetTestState(): void {
  kvStorage.clear();
  keychainStore.clear();
  fsFiles.clear();
  fsDirs.clear();
  fsDirs.add("/mock");
  fsDirs.add("/mock/appgroup");
  fsDirs.add("/mock/ParcelPal");
  resetScriptingMock();
}

function normPath(p: string): string {
  return String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\/$/, "") || "/";
}

function ensureParentDir(p: string): void {
  const parts = normPath(p).split("/").filter(Boolean);
  let cur = "";
  for (let i = 0; i < parts.length - 1; i++) {
    cur += "/" + parts[i];
    fsDirs.add(cur);
  }
}

class MockData {
  private buf: Buffer;
  constructor(buf: Buffer) {
    this.buf = buf;
  }
  static fromRawString(s: string): MockData {
    return new MockData(Buffer.from(String(s ?? ""), "utf8"));
  }
  static fromString(s: string): MockData {
    return new MockData(Buffer.from(String(s ?? ""), "utf8"));
  }
  static fromBase64String(s: string): MockData {
    return new MockData(Buffer.from(String(s ?? ""), "base64"));
  }
  toHexString(): string {
    return this.buf.toString("hex");
  }
  toBase64String(): string {
    return this.buf.toString("base64");
  }
  toRawString(): string {
    return this.buf.toString("utf8");
  }
  toBuffer(): Buffer {
    return this.buf;
  }
}

export function installGlobals(): void {
  const g = globalThis as any;

  if (!g.require) {
    g.require = createRequire(import.meta.url);
  }

  g.Storage = {
    get<T = any>(key: string): T | null {
      return kvStorage.has(key) ? (kvStorage.get(key) as T) : null;
    },
    set(key: string, value: any): void {
      if (value === undefined) kvStorage.delete(key);
      else kvStorage.set(key, value);
    },
    remove(key: string): void {
      kvStorage.delete(key);
    },
  };

  g.Keychain = {
    get(key: string): string | null {
      return keychainStore.has(key) ? keychainStore.get(key)! : null;
    },
    set(key: string, value: string): void {
      keychainStore.set(key, String(value));
    },
    remove(key: string): void {
      keychainStore.delete(key);
    },
  };

  g.FileManager = {
    appGroupDocumentsDirectory: "/mock/appgroup",
    existsSync(p: string): boolean {
      const n = normPath(p);
      return fsFiles.has(n) || fsDirs.has(n);
    },
    isDirectorySync(p: string): boolean {
      return fsDirs.has(normPath(p));
    },
    createDirectorySync(p: string, recursive = false): void {
      const n = normPath(p);
      if (recursive) {
        const parts = n.split("/").filter(Boolean);
        let cur = "";
        for (const part of parts) {
          cur += "/" + part;
          fsDirs.add(cur);
        }
      } else {
        fsDirs.add(n);
      }
    },
    readAsStringSync(p: string): string {
      const n = normPath(p);
      const val = fsFiles.get(n);
      if (val === undefined) throw new Error(`ENOENT: ${n}`);
      return typeof val === "string" ? val : val.toString("utf8");
    },
    writeAsStringSync(p: string, content: string): void {
      const n = normPath(p);
      ensureParentDir(n);
      fsFiles.set(n, String(content ?? ""));
    },
    writeAsDataSync(p: string, data: MockData): void {
      const n = normPath(p);
      ensureParentDir(n);
      fsFiles.set(n, data instanceof MockData ? data.toBuffer() : Buffer.from(String(data)));
    },
    copyFileSync(src: string, dst: string): void {
      const val = fsFiles.get(normPath(src));
      if (val === undefined) throw new Error(`ENOENT: ${src}`);
      ensureParentDir(dst);
      fsFiles.set(normPath(dst), val);
    },
    readDirectorySync(p: string): string[] {
      const prefix = normPath(p) + "/";
      const items = new Set<string>();
      for (const k of [...fsFiles.keys(), ...fsDirs]) {
        if (k.startsWith(prefix)) {
          const rest = k.slice(prefix.length).split("/")[0];
          if (rest) items.add(rest);
        }
      }
      return [...items];
    },
    removeSync(p: string): void {
      const n = normPath(p);
      fsFiles.delete(n);
      fsDirs.delete(n);
    },
    statSync(p: string) {
      const n = normPath(p);
      const val = fsFiles.get(n);
      const size = val ? (typeof val === "string" ? Buffer.byteLength(val) : val.length) : 0;
      return { size, modificationDate: new Date(), creationDate: new Date() };
    },
  };

  g.Data = MockData;
  g.Crypto = {
    md5(data: MockData): MockData {
      const buf = data instanceof MockData ? data.toBuffer() : Buffer.from(String(data ?? ""));
      return new MockData(crypto.createHash("md5").update(buf).digest());
    },
  };

  g.UIImage = {
    fromFile: () => null,
    fromData: () => null,
  };

  g.WebViewController = class MockWebViewController {
    async setCustomUserAgent() {}
    async setCookie() {}
    async addUserScript() {}
    async loadURL() {}
    async waitForLoad() {}
    async evaluateJavaScript() { return null; }
    async getAllCookies() { return []; }
    dispose() {}
  };

  g.Safari = {
    openURL: async () => {},
  };

  g.Notification = Notification;
  g.Widget = Widget;
  g.Script = Script;

  g.fetch = async (url: string, init?: any) => {
    const res = await fetchHandler(String(url), init);
    const status = res?.status ?? 200;
    const text = res?.text !== undefined
      ? String(res.text)
      : res?.body !== undefined
        ? (typeof res.body === "string" ? res.body : JSON.stringify(res.body))
        : "";
    const headers = new Headers(res?.headers ?? {});
    return {
      status,
      ok: status >= 200 && status < 300,
      headers,
      async text() {
        return text;
      },
      async json() {
        return JSON.parse(text);
      },
    };
  };
}
