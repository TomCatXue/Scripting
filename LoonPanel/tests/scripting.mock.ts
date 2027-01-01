type FetchMock = (url: string, init?: any) => Promise<any>;

let fetchImpl: FetchMock = async () => ({
  status: 599,
  ok: false,
  text: async () => "",
});

export function setMockFetch(impl: FetchMock): void {
  fetchImpl = impl;
}

export async function fetch(url: string, init?: any): Promise<any> {
  const response = await fetchImpl(url, init);
  if (response && typeof response.json !== "function") {
    response.json = async () => JSON.parse(await response.text());
  }
  return response;
}

export class Response {
  body: any;
  status: number;
  ok: boolean;
  headers: any;

  constructor(body: any, init: any = {}) {
    this.body = body;
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.headers = init.headers ?? {};
  }

  async text(): Promise<string> {
    return typeof this.body === "string" ? this.body : JSON.stringify(this.body);
  }

  async json(): Promise<any> {
    return JSON.parse(await this.text());
  }
}

export const Script = {
  exit: () => {},
};

export const Widget = {};

export const Device = {
  networkInterfaces: () => ({}),
};
