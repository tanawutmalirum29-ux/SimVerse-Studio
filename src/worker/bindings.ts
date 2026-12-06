export type D1Statement = {
  bind(...values: (string | number | null)[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
};
export type D1Database = { prepare(sql: string): D1Statement };
export type Env = {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  DB?: D1Database;
  STUDIO_ORIGIN?: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUD?: string;
  WORKSPACE_ID?: string;
  ENABLE_YOUTUBE_READ?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  YOUTUBE_TOKEN_KEY_HEX?: string;
};
// Future private temporary storage only, not a binding required by the web preview.
// Its delete operation must be idempotent (deleting an absent object succeeds).
export type TemporaryStorage = { delete(key: string): Promise<void> };
