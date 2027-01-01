// Scripting App 全局运行时类型补全

declare const Storage: {
  get<T = any>(key: string, options?: { shared?: boolean }): T | null;
  set(key: string, value: any, options?: { shared?: boolean }): void;
  remove(key: string, options?: { shared?: boolean }): void;
};

declare const Keychain: {
  contains(key: string): boolean;
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): boolean;
};

declare global {
  function alert(message: string): Promise<void>;
  function confirm(message: string): Promise<boolean>;
}

export {};
