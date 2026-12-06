export type D1Statement = {
  bind(...values: (string | number | null)[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
};
export type D1Database = { prepare(sql: string): D1Statement };
export type MediaBucket = {
  put(key: string, value: ArrayBuffer, options: { sha256: string; httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null>;
  head(key: string): Promise<{ size: number } | null>;
};
export type Env = {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  DB?: D1Database;
  MEDIA?: MediaBucket;
  STUDIO_ORIGIN?: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUD?: string;
  WORKSPACE_ID?: string;
  // Explicit preview-only media feature; production requires further release gates.
  ENABLE_PREVIEW_UPLOAD?: string;
};
