import { defineConfig, loadEnv, Plugin } from 'vite';

type BuildTarget = 'standalone' | 'itch' | 'crazygames' | 'poki';

const VALID_TARGETS: readonly BuildTarget[] = [
  'standalone',
  'itch',
  'crazygames',
  'poki',
];

function resolveBuildTarget(rawTarget?: string): BuildTarget {
  const raw = (rawTarget || 'standalone').toLowerCase().trim();
  if ((VALID_TARGETS as readonly string[]).includes(raw)) {
    return raw as BuildTarget;
  }
  return 'standalone';
}

function portalSdkInjectPlugin(target: BuildTarget): Plugin {
  return {
    name: 'neon-entropy-portal-sdk-inject',
    transformIndexHtml(html) {
      if (target === 'crazygames') {
        return {
          html,
          tags: [
            {
              tag: 'script',
              attrs: {
                src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
              },
              injectTo: 'head-prepend',
            },
          ],
        };
      }
      if (target === 'poki') {
        return {
          html,
          tags: [
            {
              tag: 'script',
              attrs: {
                src: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
              },
              injectTo: 'head-prepend',
            },
          ],
        };
      }
      return html;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const target = resolveBuildTarget(env.VITE_TARGET);
  const allowExternalLinks = target === 'standalone' || target === 'itch';

  return {
    base: './',
    define: {
      __NE_BUILD_TARGET__: JSON.stringify(target),
      __NE_ALLOW_EXTERNAL_LINKS__: JSON.stringify(allowExternalLinks),
    },
    plugins: [portalSdkInjectPlugin(target)],
    build: {
      outDir: 'dist',
      assetsDir: target === 'crazygames' ? '' : 'assets',
      sourcemap: false,
    },
  };
});
