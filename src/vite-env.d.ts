/// <reference types="vite/client" />

declare const __NE_BUILD_TARGET__: 'standalone' | 'itch' | 'crazygames' | 'poki';
declare const __NE_ALLOW_EXTERNAL_LINKS__: boolean;

interface ImportMetaEnv {
  readonly VITE_TARGET?: 'standalone' | 'itch' | 'crazygames' | 'poki';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
