/// <reference types="@cloudflare/workers-types" />

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    SESSION_SECRET: string;
    RESEND_API_KEY: string;
    EMAIL_FROM: string;
    APP_URL: string;
  }
}

export {};
