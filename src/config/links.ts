/**
 * Centralized external funnel/support links.
 * Compile-time gated by __NE_ALLOW_EXTERNAL_LINKS__ so CrazyGames & Poki
 * portal bundles completely tree-shake out ALL external domains and URLs.
 */
export interface PortalLinks {
  readonly supportUrl: string;
  readonly itchUrl: string;
  readonly githubUrl: string;
}

const ENABLE_EXTERNAL: boolean =
  typeof __NE_ALLOW_EXTERNAL_LINKS__ !== 'undefined'
    ? __NE_ALLOW_EXTERNAL_LINKS__
    : true;

export const PORTAL_LINKS: PortalLinks = ENABLE_EXTERNAL
  ? {
      supportUrl: 'https://github.com/LeeByoungmoo/neon-entropy',
      itchUrl: '',
      githubUrl: 'https://github.com/LeeByoungmoo/neon-entropy',
    }
  : {
      supportUrl: '',
      itchUrl: '',
      githubUrl: '',
    };
