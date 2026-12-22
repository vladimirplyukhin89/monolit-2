/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SMARTCAPTCHA_SITE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
